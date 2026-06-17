import json
import logging

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from api.dependencies import get_chat_service, get_transcription_service
from models.schemas import GenerateRequest, GenerateResponse, IngestDocumentRequest

logger = logging.getLogger("uvicorn.error")

router = APIRouter(tags=["AI"])

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}


@router.post("/generate", response_model=GenerateResponse)
async def generate_response(request: GenerateRequest):
    """
    RAG-powered generation endpoint.

    1. Embed the coach's question with Azure OpenAI.
    2. Escalation-aware retriever — always surfaces the referral guideline
       when crisis keywords are detected.
    3. Inject retrieved chunks (pgvector + JSONB metadata) into the
       VTS-Coach system prompt.
    4. Return the grounded answer from Azure OpenAI.
    """
    history = [{"role": h.role, "content": h.content} for h in request.history]
    try:
        result = await get_chat_service().generate(
            request.message, history, request.age_group, request.coach_name, request.session_id
        )
        return GenerateResponse(**result)
    except Exception:
        logger.exception("LLM generation failed")
        raise HTTPException(status_code=500, detail="Genereren van antwoord mislukt. Probeer het later opnieuw.")


@router.post("/sessions/{session_id}/ingest-document")
async def ingest_session_document(session_id: int, request: IngestDocumentRequest):
    """
    Chunked + embedded document opslaan in een in-memory vector store per sessie.
    Wordt aangeroepen bij het uploaden van een document door de coach.
    """
    from langchain_text_splitters import RecursiveCharacterTextSplitter
    from repos.session_store_repo import create_session_store

    splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200)
    chunks = splitter.split_text(request.document_text)
    if not chunks:
        raise HTTPException(status_code=400, detail="Document bevat geen tekst.")

    count = await create_session_store(session_id, chunks)
    return {"session_id": session_id, "chunks": count, "file_name": request.file_name}


@router.post("/generate/vision", response_model=GenerateResponse)
async def generate_vision_response(
    message: str = Form(default=""),
    history: str = Form(default="[]"),
    age_group: str = Form(default=None),
    coach_name: str = Form(default=None),
    session_id: int | None = Form(default=None),
    image: UploadFile = File(...),
):
    """
    Vision + RAG endpoint — beschrijft de afbeelding met een vision model en genereert
    daarna een VTS-Coach antwoord via het RAG-systeem met VTS-richtlijnen.

    Accepteert multipart/form-data:
      - image:   afbeeldingsbestand (JPEG, PNG, WebP, GIF, max 20 MB)
      - message: optionele tekst van de coach bij de foto
      - history: JSON-string van de chatgeschiedenis [{"role": ..., "content": ...}]
      - age_group: de leeftijdsgroep van de coach uit het profiel
      - coach_name: de naam van de coach uit het profiel
    """
    if image.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=415,
            detail=f"Bestandstype '{image.content_type}' wordt niet ondersteund. Gebruik JPEG, PNG, WebP of GIF.",
        )

    image_bytes = await image.read()
    if len(image_bytes) > 20 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Afbeelding mag maximaal 20 MB zijn.")

    try:
        history_list = json.loads(history)
    except (json.JSONDecodeError, ValueError):
        history_list = []

    try:
        result = await get_chat_service().generate(
            message, history_list, age_group, coach_name, session_id, image_bytes, image.content_type
        )
        return GenerateResponse(**result)
    except Exception:
        logger.exception("Vision generation failed")
        raise HTTPException(status_code=500, detail="Beeldverwerking mislukt. Probeer het later opnieuw.")


ALLOWED_AUDIO_TYPES = {"audio/webm", "audio/ogg", "audio/wav", "audio/mp4", "audio/mpeg", "audio/flac", "audio/m4a"}


@router.post("/transcribe")
async def transcribe_audio(audio: UploadFile = File(...)):
    """
    Transcribeert een audiobestand naar tekst via Azure Whisper.
    Taal: Nederlands (nl).
    Accepteert: webm, ogg, wav, mp4, mpeg, flac, m4a (max 25 MB).
    """
    audio_bytes = await audio.read()
    if len(audio_bytes) > 25 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Audiobestand mag maximaal 25 MB zijn.")
    try:
        text = get_transcription_service().transcribe(
            audio_bytes,
            audio.filename or "recording.webm",
            audio.content_type or "audio/webm",
        )
        return {"text": text}
    except Exception:
        logger.exception("Transcription failed")
        raise HTTPException(status_code=500, detail="Transcriptie mislukt. Probeer het later opnieuw.")
