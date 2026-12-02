from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field

class CreateProduct(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    # sent as multipart form together with optional files
    name: str = Field(min_length=1, max_length=255)
    model_number: str = Field(min_length=1, max_length=255)
    brand: Optional[str] = Field(None, max_length=255)
    category: Optional[str] = Field(None, max_length=255)
    description: Optional[str] = Field(None, max_length=5000)
    doc_type: Literal["manual", "repair_guide", "specification", "other"] = "manual"
