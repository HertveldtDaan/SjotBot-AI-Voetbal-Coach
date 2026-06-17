"""Standalone script to manually trigger document ingestion."""

from config import COURSE_MATERIAL_PATH
from services.ingestion_service import IngestionService

IngestionService(COURSE_MATERIAL_PATH).run()
