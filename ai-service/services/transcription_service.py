from groq import Groq
from config import GROQ_API_KEY, WHISPER_MODEL


class TranscriptionService:
    def __init__(self):
        self.client = Groq(api_key=GROQ_API_KEY)

    def transcribe(self, audio_bytes: bytes, filename: str, content_type: str) -> str:
        transcription = self.client.audio.transcriptions.create(
            file=(filename, audio_bytes, content_type),
            model=WHISPER_MODEL,
            language="nl",
            prompt=(
                "Dit is een opname van een Vlaamse voetbalcoach die reflecteert over een training. "
                "Termen: spelers, oefening, aanval, verdediging, druk, positie, keeper, driehoek, "
                "pressing, omschakeling, balbezit, doelkans, vrije trap, hoekschop."
            ),
            response_format="text",
            temperature=0.0,
        )
        return transcription
