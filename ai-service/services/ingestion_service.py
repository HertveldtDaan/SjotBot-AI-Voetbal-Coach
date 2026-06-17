import asyncio
import logging
from pathlib import Path

from langchain_core.documents import Document

from data.guidelines import ingest_guidelines, load_template_descriptions
from models.entities import ExtractedImage
from repos.document_loader_repo import extract_images_from_docx, load_and_split_documents, load_and_split_single_file
from repos.vector_store_repo import count_embeddings, delete_documents_by_source, ingest_documents
from services.vision_service import VisionService

logger = logging.getLogger("uvicorn.error")

_VISION_PROMPT = (
    "Beschrijf deze voetbaltrainingsafbeelding of tactische tekening in detail. "
    "Focus op: spelersposities, bewegingspijlen, veldindeling, oefenstructuur "
    "en eventuele instructies. Schrijf in het Nederlands."
)


class IngestionService:
    def __init__(self, course_material_path: str, vision_service: VisionService) -> None:
        self._path = course_material_path
        self._vision = vision_service

    async def run(self) -> None:
        if count_embeddings() > 0:
            logger.info(f"pgvector already has {count_embeddings()} embeddings — skipping ingestion.")
            return

        logger.info("Starting ingestion of course material and guidelines...")

        # ── Text chunks from PDF and DOCX ──────────────────────────────────
        chunks = await asyncio.to_thread(load_and_split_documents, self._path)
        if chunks:
            await asyncio.to_thread(ingest_documents, chunks)
            logger.info(f"Ingested {len(chunks)} text chunks.")
        else:
            logger.warning(f"No PDFs or DOCX files found at {self._path} — RAG context will be limited.")

        # ── Image descriptions extracted from DOCX files ────────────────────
        image_docs = await self._ingest_docx_images()
        if image_docs:
            await asyncio.to_thread(ingest_documents, image_docs)
            logger.info(f"Ingested {len(image_docs)} image descriptions.")

        # ── VTS templates (trainingsvoorbereiding & reflectie) ─────────────
        template_docs = await asyncio.to_thread(load_template_descriptions, self._path)
        if template_docs:
            await asyncio.to_thread(ingest_documents, template_docs)
            logger.info(f"Ingested {len(template_docs)} template chunks.")
        else:
            logger.warning("templates_beschrijving.md niet gevonden — templates overgeslagen.")

        # ── VTS guidelines ──────────────────────────────────────────────────
        await asyncio.to_thread(ingest_guidelines)
        logger.info("Guidelines ingested.")

    async def ingest_single_file(self, filename: str) -> dict:
        file_path = Path(self._path) / filename
        if not file_path.exists():
            raise FileNotFoundError(f"Bestand niet gevonden: {filename}")

        ext = file_path.suffix.lower()
        if ext not in {".pdf", ".docx", ".ppt", ".pptx"}:
            raise ValueError(f"Bestandstype niet ondersteund: {ext}")

        chunks = await asyncio.to_thread(load_and_split_single_file, str(file_path))
        chunks_count = 0
        image_count = 0

        if chunks:
            # Ensure each chunk has the correct doc_type for the retriever
            for chunk in chunks:
                chunk.metadata["doc_type"] = "cursus"
            
            await asyncio.to_thread(ingest_documents, chunks)
            chunks_count = len(chunks)
            logger.info(f"Ingested {chunks_count} chunks from {filename}.")

        if ext == ".docx":
            image_docs = await self._ingest_single_docx_images(file_path)
            if image_docs:
                await asyncio.to_thread(ingest_documents, image_docs)
                image_count = len(image_docs)

        return {"chunks": chunks_count, "image_descriptions": image_count}

    async def delete_single_file(self, filename: str) -> dict:
        file_path = Path(self._path) / filename
        deleted_embeddings = await asyncio.to_thread(delete_documents_by_source, filename)

        if file_path.exists():
            file_path.unlink()

        return {
            "filename": filename,
            "deleted_embeddings": deleted_embeddings,
            "file_removed": True,
        }

    async def _ingest_single_docx_images(self, docx_path: Path) -> list[Document]:
        image_docs: list[Document] = []
        try:
            images = await asyncio.to_thread(extract_images_from_docx, str(docx_path))
        except Exception as exc:
            logger.warning(f"Could not extract images from {docx_path.name}: {exc}")
            return []

        for img in images:
            description = await self._describe_image(img, docx_path.name)
            if description:
                image_docs.append(Document(
                    page_content=description,
                    metadata={
                        "source":             docx_path.name,
                        "doc_type":           "afbeelding_beschrijving",
                        "image_had_alt_text": bool(img.alt_text),
                    },
                ))

        return image_docs

    async def _ingest_docx_images(self) -> list[Document]:
        material_path = Path(self._path)
        image_docs: list[Document] = []

        for docx_file in material_path.rglob("*.docx"):
            try:
                images = await asyncio.to_thread(extract_images_from_docx, str(docx_file))
            except Exception as exc:
                logger.warning(f"Could not extract images from {docx_file.name}: {exc}")
                continue

            for img in images:
                description = await self._describe_image(img, docx_file.name)
                if description:
                    image_docs.append(Document(
                        page_content=description,
                        metadata={
                            "source":             docx_file.name,
                            "doc_type":           "afbeelding_beschrijving",
                            "image_had_alt_text": bool(img.alt_text),
                        },
                    ))

        return image_docs

    async def _describe_image(self, img: ExtractedImage, filename: str) -> str:
        """
        Option B (default): describe via vision model.
        Option A (fallback): use the alt-text embedded in the docx.
        """
        # Option B — Azure vision
        try:
            description = await self._vision.analyze(_VISION_PROMPT, img.image_bytes, img.content_type)
            if description:
                logger.info(f"Vision description generated for image in {filename}.")
                return f"[Afbeeldingsbeschrijving]: {description}"
        except Exception as exc:
            logger.warning(f"Vision service failed for image in {filename}: {exc}")

        # Option A — alt-text fallback
        if img.alt_text:
            logger.info(f"Using alt-text as fallback for image in {filename}.")
            return f"[Afbeelding alt-tekst]: {img.alt_text}"

        logger.warning(f"No description available for image in {filename} — skipping.")
        return ""
