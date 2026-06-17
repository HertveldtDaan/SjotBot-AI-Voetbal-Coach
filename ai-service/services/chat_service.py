import base64
import json
import logging
from openai import AsyncAzureOpenAI

from config import (
    CHAT_MODEL,
    AZURE_OPENAI_KEY,
    AZURE_OPENAI_ENDPOINT,
)
from data.prompts import SYSTEM_PROMPT
from services.retriever import get_retriever

logger = logging.getLogger("uvicorn.error")

_MAX_HISTORY = 10

def _format_docs(docs: list) -> str:
    return "\n\n".join(doc.page_content for doc in docs)

def _to_openai_role(role: str) -> str:
    role = role.lower()
    if role in ("user", "human"):
        return "user"
    if role in ("bot", "assistant", "ai"):
        return "assistant"
    return ""

class ChatService:
    def __init__(self) -> None:
        # Gebruik AsyncAzureOpenAI voor directe integratie met Azure OpenAI deployments
        self._client = AsyncAzureOpenAI(
            azure_endpoint=AZURE_OPENAI_ENDPOINT,
            api_key=AZURE_OPENAI_KEY,
            api_version="2024-02-01", # Stabiele API versie voor GPT-4.1-mini compatibiliteit
        )
        self._retriever = get_retriever(k=2)

    async def _build_system_content(
        self,
        retrieval_query: str,
        age_group: str | None,
        coach_name: str | None,
        session_id: int | None = None,
    ) -> str:
        docs = self._retriever.invoke(retrieval_query)
        context = _format_docs(docs)

        if session_id is not None:
            from repos.session_store_repo import get_session_store
            store = get_session_store(session_id)
            if store is not None:
                session_docs = store.similarity_search(retrieval_query, k=3)
                if session_docs:
                    context += "\n\n[Coach heeft een document geüpload — gebruik deze secties actief in je antwoord]:\n" + _format_docs(session_docs)

        return SYSTEM_PROMPT.format(
            context=context,
            age_group=age_group or "onbekend",
            coach_name=coach_name or "coach",
        )

    def _append_history(self, messages: list[dict], history: list[dict]) -> None:
        for msg in history[-_MAX_HISTORY:]:
            role = _to_openai_role(msg.get("role", ""))
            content = msg.get("content")
            if role and content:
                messages.append({"role": role, "content": content})

    async def generate(
        self,
        message: str,
        history: list[dict],
        age_group: str | None = None,
        coach_name: str | None = None,
        session_id: int | None = None,
        image_bytes: bytes | None = None,
        image_content_type: str | None = None,
    ) -> dict:
        try:
            system_content = await self._build_system_content(message, age_group, coach_name, session_id)

            messages = [{"role": "system", "content": system_content}]
            self._append_history(messages, history)

            if image_bytes and image_content_type:
                b64 = base64.b64encode(image_bytes).decode("utf-8")
                data_url = f"data:{image_content_type};base64,{b64}"
                user_content = [
                    {"type": "text", "text": message or "Wat zie je op deze foto?"},
                    {"type": "image_url", "image_url": {"url": data_url}},
                ]
                messages.append({"role": "user", "content": user_content})
            else:
                messages.append({"role": "user", "content": message})

            response = await self._client.chat.completions.create(
                model=CHAT_MODEL,
                messages=messages,
                temperature=0.35,
                response_format={"type": "json_object"},
            )
            content = response.choices[0].message.content or "{}"
            # Soms stuurt de AI toch markdown blocks mee, ook al vragen we om JSON
            if content.startswith("```json"):
                content = content.replace("```json", "").replace("```", "").strip()
            
            try:
                raw = json.loads(content)
            except json.JSONDecodeError:
                logger.error(f"AI-service gaf ongeldige JSON terug: {content}")
                raw = {}

            return {
                "response": raw.get("response") or "Ik heb de foto ontvangen, maar kon geen antwoord genereren. Wat is je specifieke vraag hierbij?",
                "is_escalated": bool(raw.get("is_escalated", False)),
                "escalation_reason": raw.get("escalation_reason"),
            }
        except Exception:
            logger.exception(f"Fout in ChatService.generate voor sessie {session_id}")
            return {
                "response": "Mijn excuses, er is een technische fout opgetreden bij het genereren van een antwoord. Probeer het later opnieuw.",
                "is_escalated": False,
                "escalation_reason": None,
            }
