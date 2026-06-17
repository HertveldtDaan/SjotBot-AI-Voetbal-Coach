import base64
import logging
from openai import AsyncAzureOpenAI
from config import (
    CHAT_MODEL, 
    AZURE_OPENAI_KEY,
    AZURE_OPENAI_ENDPOINT
)

logger = logging.getLogger("uvicorn.error")

class VisionService:
    def __init__(self) -> None:
        # Gebruik AsyncAzureOpenAI voor directe integratie met Azure OpenAI deployments
        self._client = AsyncAzureOpenAI(
            azure_endpoint=AZURE_OPENAI_ENDPOINT,
            api_key=AZURE_OPENAI_KEY,
            api_version="2024-02-01",
        )

    async def analyze(self, message: str, image_bytes: bytes, content_type: str) -> str:
        b64 = base64.b64encode(image_bytes).decode("utf-8")
        data_url = f"data:{content_type};base64,{b64}"
        try:
            response = await self._client.chat.completions.create(
                model=CHAT_MODEL,
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": message},
                            {"type": "image_url", "image_url": {"url": data_url}},
                        ],
                    }
                ],
                temperature=0.1
            )
            return response.choices[0].message.content
        except Exception:
            logger.exception("Error in VisionService.analyze")
            return "[Beeldanalyse momenteel niet beschikbaar. Probeer het later opnieuw.]"
