from dataclasses import dataclass


@dataclass
class ChatMessage:
    role: str     # "user" or "bot"
    content: str


@dataclass
class ExtractedImage:
    image_bytes: bytes
    content_type: str   # "image/jpeg", "image/png", "image/webp", "image/gif"
    alt_text: str       # alt-text from the docx — may be empty string
