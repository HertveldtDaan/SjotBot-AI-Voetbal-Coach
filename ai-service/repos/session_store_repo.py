from langchain_core.documents import Document
from langchain_core.vectorstores import InMemoryVectorStore
from langchain_openai import AzureOpenAIEmbeddings

from config import AZURE_OPENAI_KEY, AZURE_OPENAI_ENDPOINT, AZURE_EMBEDDING_DEPLOYMENT

_session_stores: dict[int, InMemoryVectorStore] = {}


def _make_embeddings() -> AzureOpenAIEmbeddings:
    return AzureOpenAIEmbeddings(
        azure_deployment=AZURE_EMBEDDING_DEPLOYMENT,
        openai_api_version="2023-05-15",
        azure_endpoint=AZURE_OPENAI_ENDPOINT,
        api_key=AZURE_OPENAI_KEY
    )


def get_session_store(session_id: int) -> InMemoryVectorStore | None:
    return _session_stores.get(session_id)


async def create_session_store(session_id: int, chunks: list[str]) -> int:
    store = InMemoryVectorStore(embedding=_make_embeddings())
    docs = [Document(page_content=chunk) for chunk in chunks]
    await store.aadd_documents(docs)
    _session_stores[session_id] = store
    return len(docs)


def delete_session_store(session_id: int) -> None:
    _session_stores.pop(session_id, None)
