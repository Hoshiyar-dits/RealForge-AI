from sqlalchemy import Column, Integer, String, Text, TIMESTAMP, ForeignKey, func
from app.database.database import Base


class ServiceRequest(Base):
    __tablename__ = "service_requests"
    id = Column(Integer, primary_key=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False, index=True)
    technician_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    service_type = Column(String(20), nullable=False)
    description = Column(Text, nullable=False)
    contact_phone = Column(String(40), nullable=False)
    service_address = Column(Text, nullable=False)
    preferred_at = Column(TIMESTAMP, nullable=True)
    scheduled_at = Column(TIMESTAMP, nullable=True)
    status = Column(String(20), nullable=False, default="requested", index=True)
    internal_note = Column(Text, nullable=True)
    created_at = Column(TIMESTAMP, nullable=False, server_default=func.now())
    updated_at = Column(TIMESTAMP, nullable=False, server_default=func.now(), onupdate=func.now())
