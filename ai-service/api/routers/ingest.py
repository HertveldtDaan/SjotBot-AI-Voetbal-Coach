import logging

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from api.dependencies import get_vision_service
from config import COURSE_MATERIAL_PATH
from services.ingestion_service import IngestionService

logger = logging.getLogger("uvicorn.error")

router = APIRouter(tags=["Ingest"])


class IngestFileRequest(BaseModel):
    filename: str


class DeleteFileRequest(BaseModel):
    filename: str


@router.post("/ingest/file")
async def ingest_file(request: IngestFileRequest):
    service = IngestionService(COURSE_MATERIAL_PATH, get_vision_service())
    try:
        result = await service.ingest_single_file(request.filename)
        return {"message": f"Bestand '{request.filename}' succesvol verwerkt.", **result}
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception:
        logger.exception(f"Ingestion failed for {request.filename}")
        raise HTTPException(status_code=500, detail="Verwerking van het bestand is mislukt. Controleer het bestandsformaat.")


@router.delete("/ingest/file")
async def delete_file(request: DeleteFileRequest):
    service = IngestionService(COURSE_MATERIAL_PATH, get_vision_service())
    try:
        result = await service.delete_single_file(request.filename)
        return {"message": f"Bestand '{request.filename}' succesvol verwijderd.", **result}
    except Exception:
        logger.exception(f"Deletion failed for {request.filename}")
        raise HTTPException(status_code=500, detail="Verwijderen van het bestand is mislukt.")
