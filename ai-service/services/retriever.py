from langchain_core.callbacks import CallbackManagerForRetrieverRun
from langchain_core.documents import Document
from langchain_core.retrievers import BaseRetriever

from repos.vector_store_repo import get_vector_store

ESCALATIE_TRIGGERS = [
    "burn-out", "burnout", "grensoverschrijdend", "misbruik",
    "crisis", "mentale nood", "zelfbeschadiging", "conflict",
    "pesten", "agressie", "blessure", "medisch", "depressie",
]


class VTSRetriever(BaseRetriever):
    k: int = 4

    def _get_relevant_documents(
        self,
        query: str,
        *,
        run_manager: CallbackManagerForRetrieverRun,
    ) -> list[Document]:
        store = get_vector_store()
        is_escalatie = any(trigger in query.lower() for trigger in ESCALATIE_TRIGGERS)

        if is_escalatie:
            # Always surface the escalation guideline + fill remaining slots with course material.
            escalatie_docs = store.similarity_search(
                query,
                k=2,
                filter={"categorie": {"$eq": "escalatie_doorverwijzing"}},
            )
            cursus_docs = store.similarity_search(
                query,
                k=self.k - 2,
                filter={"doc_type": {"$ne": "richtlijn"}},
            )
            return escalatie_docs + cursus_docs

        # Default: 1 guideline for framing + remaining course-material chunks.
        richtlijnen = store.similarity_search(
            query,
            k=1,
            filter={"doc_type": {"$eq": "richtlijn"}},
        )
        cursus_docs = store.similarity_search(
            query,
            k=self.k - 1,
            filter={"doc_type": {"$ne": "richtlijn"}},
        )
        return richtlijnen + cursus_docs


def get_retriever(k: int = 4) -> VTSRetriever:
    return VTSRetriever(k=k)
