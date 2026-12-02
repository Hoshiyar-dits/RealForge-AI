from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field
from app.assistant.dto.ChatMessage import ChatMessage

class AskRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    question: str = Field(min_length=1, max_length=2000)
    product_id: Optional[int] = None
    company: Optional[str] = Field(None, max_length=255)
    history: List[ChatMessage] = Field(default_factory=list, max_length=20)
