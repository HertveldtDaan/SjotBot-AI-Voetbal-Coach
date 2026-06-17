from pathlib import Path

from docx import Document as DocxDocument
from docx.oxml.ns import qn
from langchain_community.document_loaders import Docx2txtLoader, PyPDFLoader, UnstructuredPowerPointLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter

from models.entities import ExtractedImage

SUPPORTED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}


def load_and_split_single_file(file_path: str) -> list:
    path = Path(file_path)
    docs = []
    ext = path.suffix.lower()
    if ext == ".pdf":
        docs = PyPDFLoader(file_path).load()
    elif ext == ".docx":
        docs = Docx2txtLoader(file_path).load()
    elif ext in {".ppt", ".pptx"}:
        docs = UnstructuredPowerPointLoader(file_path).load()
    
    if not docs:
        return []
    return RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200).split_documents(docs)


def load_and_split_documents(path: str) -> list:
    material_path = Path(path)
    if not material_path.exists():
        print(f"Map niet gevonden: {path}")
        return []

    docs = []
    for pdf in material_path.rglob("*.pdf"):
        docs.extend(PyPDFLoader(str(pdf)).load())
    for docx in material_path.rglob("*.docx"):
        docs.extend(Docx2txtLoader(str(docx)).load())
    for ppt in material_path.rglob("*.ppt"):
        docs.extend(UnstructuredPowerPointLoader(str(ppt)).load())
    for pptx in material_path.rglob("*.pptx"):
        docs.extend(UnstructuredPowerPointLoader(str(pptx)).load())

    if not docs:
        print(f"Geen PDF of DOCX bestanden gevonden in: {path}")
        return []

    chunks = RecursiveCharacterTextSplitter(
        chunk_size=1000,
        chunk_overlap=200,
    ).split_documents(docs)

    print(f"{len(docs)} documenten geladen → {len(chunks)} chunks")
    return chunks


def extract_images_from_docx(docx_path: str) -> list[ExtractedImage]:
    """
    Extracts all embedded images from a .docx file along with their alt-text.

    Only returns images in formats supported by the vision API
    (JPEG, PNG, WebP, GIF). Duplicate images (same relationship ID) are skipped.
    """
    doc = DocxDocument(docx_path)
    results: list[ExtractedImage] = []
    seen_rids: set[str] = set()

    for element in doc.element.body.iter():
        if element.tag != qn("w:drawing"):
            continue

        # Inline images (within text flow) or anchored images (floating)
        shape = element.find(".//" + qn("wp:inline")) or element.find(".//" + qn("wp:anchor"))
        if shape is None:
            continue

        # Alt-text: prefer "descr" (long description), fall back to "title"
        docPr = shape.find(qn("wp:docPr"))
        alt_text = ""
        if docPr is not None:
            alt_text = (docPr.get("descr") or docPr.get("title") or "").strip()

        # Resolve the image through its relationship ID
        blip = shape.find(".//" + qn("a:blip"))
        if blip is None:
            continue

        rId = blip.get(qn("r:embed"))
        if not rId or rId in seen_rids or rId not in doc.part.rels:
            continue
        seen_rids.add(rId)

        rel = doc.part.rels[rId]
        content_type = rel.target_part.content_type
        if content_type not in SUPPORTED_IMAGE_TYPES:
            continue

        results.append(ExtractedImage(
            image_bytes=rel.target_part.blob,
            content_type=content_type,
            alt_text=alt_text,
        ))

    return results
