import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.dependencies import get_vision_service
from api.routers.ai import router as ai_router
from api.routers.ingest import router as ingest_router
from api.routers.monitoring import router as monitoring_router
from config import COURSE_MATERIAL_PATH
from services.ingestion_service import IngestionService

logger = logging.getLogger("uvicorn.error")


async def _run_ingestion_with_retry() -> None:
    service = IngestionService(COURSE_MATERIAL_PATH, get_vision_service())
    for attempt in range(6):
        try:
            await service.run()
            return
        except Exception as exc:
            # Als we een 429 krijgen, is 60 seconden wachten aanbevolen door Azure
            wait_time = 60 if "429" in str(exc) else 20
            logger.warning(f"Ingestion attempt {attempt + 1}/6 failed: {exc}. Retrying in {wait_time}s...")
            await asyncio.sleep(wait_time)
    logger.error("Document ingestion failed after all retries. Answers will lack RAG context.")


@asynccontextmanager
async def lifespan(app: FastAPI):
    asyncio.create_task(_run_ingestion_with_retry())
    yield


app = FastAPI(
    title="VTS-Coach AI Microservice",
    description="FastAPI + pgvector (JSONB) powered by Azure OpenAI.",
    version="4.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(monitoring_router)
app.include_router(ai_router)
app.include_router(ingest_router)
