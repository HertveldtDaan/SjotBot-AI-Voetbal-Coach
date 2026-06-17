import os

# --- DATABASE & VECTOR STORE ---
DATABASE_URL         = os.getenv("DATABASE_URL", "postgresql://vts:vts_secret@postgres:5432/vts_db")

# LangChain heeft een specifieke prefix nodig voor de vector database
LANGCHAIN_DB_URL     = DATABASE_URL.replace("postgresql://","postgresql+psycopg://", 1)
COLLECTION_NAME      = os.getenv("COLLECTION_NAME", "vts_documents")

# --- AZURE OPENAI (CLOUD ONLY) ---
AZURE_OPENAI_KEY     = os.getenv("AZURE_OPENAI_KEY", "").strip()
AZURE_OPENAI_ENDPOINT = os.getenv("AZURE_OPENAI_ENDPOINT", "").strip()

# --- AI MODELS ---
# We gebruiken nu gpt-4.1-mini voor zowel chat als vision (Snel, goedkoop, 1M context)
CHAT_MODEL           = os.getenv("CHAT_MODEL", "gpt-4.1-mini").strip()
AZURE_EMBEDDING_DEPLOYMENT = os.getenv("AZURE_EMBEDDING_DEPLOYMENT", "text-embedding-3-small").strip()

# Transcription (Groq Whisper)
GROQ_API_KEY         = os.getenv("GROQ_API_KEY", "").strip()
WHISPER_MODEL        = os.getenv("WHISPER_MODEL", "whisper-large-v3").strip()

# --- PADEN ---
COURSE_MATERIAL_PATH = os.getenv("COURSE_MATERIAL_PATH", "/app/data/course-material")
