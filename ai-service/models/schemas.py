from pydantic import BaseModel


class HistoryItem(BaseModel):
    role: str
    content: str


class GenerateRequest(BaseModel):
    message: str
    history: list[HistoryItem] = []
    age_group: str | None = None
    coach_name: str | None = None
    session_id: int | None = None


class GenerateResponse(BaseModel):
    response: str
    is_escalated: bool = False
    escalation_reason: str | None = None


class IngestDocumentRequest(BaseModel):
    document_text: str
    file_name: str
