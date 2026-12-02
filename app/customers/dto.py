from pydantic import BaseModel, ConfigDict, EmailStr, Field


class CustomerSignup(BaseModel):
    first_name: str = Field(min_length=1, max_length=255)
    last_name: str = Field(min_length=1, max_length=255)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    mobile: str | None = Field(default=None, max_length=40)


class CustomerLogin(BaseModel):
    email: EmailStr
    password: str


class CustomerResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    first_name: str
    last_name: str
    email: EmailStr
    mobile: str | None = None


class CustomerSession(BaseModel):
    access_token: str
    token_type: str = "bearer"
    customer: CustomerResponse
