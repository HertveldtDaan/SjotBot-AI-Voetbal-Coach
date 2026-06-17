import logging
import psycopg
from langchain_openai import AzureOpenAIEmbeddings
from langchain_postgres import PGVector
from config import COLLECTION_NAME, LANGCHAIN_DB_URL, DATABASE_URL, AZURE_OPENAI_KEY, AZURE_OPENAI_ENDPOINT, AZURE_EMBEDDING_DEPLOYMENT

logger = logging.getLogger("uvicorn.error")


def get_vector_store() -> PGVector:
    """Returns the PGVector store using Azure OpenAI Embeddings."""
    embeddings = AzureOpenAIEmbeddings(
        azure_deployment=AZURE_EMBEDDING_DEPLOYMENT,
        openai_api_version="2023-05-15",
        azure_endpoint=AZURE_OPENAI_ENDPOINT,
        api_key=AZURE_OPENAI_KEY
    )
        
    return PGVector(
        embeddings=embeddings,
        collection_name=COLLECTION_NAME,
        connection=LANGCHAIN_DB_URL,
        use_jsonb=True,
    )


def ingest_documents(chunks: list) -> None:
    get_vector_store().add_documents(chunks)
    logger.info(f"{len(chunks)} chunks opgeslagen in pgvector")


def delete_documents_by_source(source_name: str) -> int:
    """Delete all embeddings whose source metadata matches the given file name or path suffix."""
    try:
        with psycopg.connect(DATABASE_URL) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    DELETE FROM langchain_pg_embedding
                    WHERE collection_id = (
                        SELECT uuid FROM langchain_pg_collection WHERE name = %s
                    )
                    AND (
                        cmetadata->>'source' = %s
                        OR cmetadata->>'source' LIKE %s
                    )
                    """,
                    (COLLECTION_NAME, source_name, f"%{source_name}"),
                )
                deleted = cur.rowcount or 0
            conn.commit()
            return deleted
    except Exception:
        logger.exception(f"Fout bij verwijderen van embeddings voor {source_name}")
        return 0


def count_embeddings() -> int:
    """Returns the number of stored embeddings for this collection; 0 on any error."""
    try:
        with psycopg.connect(DATABASE_URL) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT COUNT(*) FROM langchain_pg_embedding "
                    "WHERE collection_id = ("
                    "  SELECT uuid FROM langchain_pg_collection WHERE name = %s"
                    ")",
                    (COLLECTION_NAME,),
                )
                result = cur.fetchone()
                return result[0] if result else 0
    except Exception:
        return 0
