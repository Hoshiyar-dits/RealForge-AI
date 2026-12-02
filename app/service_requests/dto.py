from datetime import datetime
from pydantic import BaseModel, Field


class CreateServiceRequest(BaseModel):
    product_id: int
    service_type: str = Field(pattern="^(repair|maintenance)$")
    description: str = Field(min_length=8, max_length=5000)
    contact_phone: str = Field(min_length=7, max_length=40)
    service_address: str = Field(min_length=8, max_length=2000)
    preferred_at: datetime | None = None


class AssignServiceRequest(BaseModel):
    technician_id: int
    scheduled_at: datetime
    internal_note: str | None = Field(default=None, max_length=5000)


class SetRequestStatus(BaseModel):
    status: str = Field(pattern="^(scheduled|in_progress|waiting_parts|completed|cancelled)$")
    note: str | None = Field(default=None, max_length=3000)


class CreateFeedback(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=3, max_length=3000)


class RequestHistoryEventResponse(BaseModel):
    id: int
    event_type: str
    from_status: str | None
    to_status: str | None
    actor_type: str
    actor_name: str
    note: str | None
    is_internal: bool
    created_at: datetime


class RequestTimelineResponse(BaseModel):
    events: list[RequestHistoryEventResponse]
    feedback_rating: int | None = None
    feedback_comment: str | None = None
    feedback_at: datetime | None = None


class ServiceRequestResponse(BaseModel):
    id: int
    customer_name: str
    customer_email: str
    product_id: int
    product_name: str
    brand: str | None
    category: str | None
    model_number: str
    service_type: str
    description: str
    contact_phone: str
    service_address: str
    preferred_at: datetime | None
    scheduled_at: datetime | None
    technician_id: int | None
    technician_name: str | None
    status: str
    created_at: datetime
    feedback_rating: int | None = None
    feedback_comment: str | None = None
    feedback_at: datetime | None = None


class StaffServiceRequestResponse(ServiceRequestResponse):
    internal_note: str | None = None
