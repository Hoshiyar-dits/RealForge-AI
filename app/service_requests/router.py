from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.database.database import get_db
from app.auth.dependecies import require_permissions
from app.customers.dependencies import get_current_customer
from app.customers.models import Customer
from app.products.models.products import Product
from app.users.models.users import User
from app.users.repository import UserRepository
from app.mail.service import MailService
from app.service_requests.dto import CreateServiceRequest, AssignServiceRequest, SetRequestStatus, ServiceRequestResponse, StaffServiceRequestResponse
from app.service_requests.models import ServiceRequest

router = APIRouter(prefix="/service-requests", tags=["service requests"])


def present(db: Session, item: ServiceRequest, staff_view: bool = False):
    product = db.get(Product, item.product_id)
    customer = db.get(Customer, item.customer_id)
    technician = db.get(User, item.technician_id) if item.technician_id else None
    values = dict(
        id=item.id, customer_name=f"{customer.first_name} {customer.last_name}", customer_email=customer.email,
        product_id=item.product_id, product_name=product.name, brand=product.brand, category=product.category,
        model_number=product.model_number, service_type=item.service_type, description=item.description,
        contact_phone=item.contact_phone, service_address=item.service_address, preferred_at=item.preferred_at,
        scheduled_at=item.scheduled_at, technician_id=item.technician_id,
        technician_name=(f"{technician.first_name or ''} {technician.last_name or ''}".strip() if technician else None),
        status=item.status, created_at=item.created_at,
    )
    if staff_view:
        return StaffServiceRequestResponse(**values, internal_note=item.internal_note)
    return ServiceRequestResponse(**values)


@router.get("/catalog")
def catalog(db: Session = Depends(get_db), customer: Customer = Depends(get_current_customer)):
    return db.query(Product).filter(
        Product.status == "1",
        Product.deleted_at.is_(None),
        Product.brand.isnot(None),
        func.trim(Product.brand) != "",
    ).order_by(Product.brand, Product.category, Product.name).limit(500).all()


@router.post("", response_model=ServiceRequestResponse, status_code=201)
def create(data: CreateServiceRequest, db: Session = Depends(get_db), customer: Customer = Depends(get_current_customer), mail: MailService = Depends()):
    product = db.query(Product).filter(Product.id == data.product_id, Product.status == "1", Product.deleted_at.is_(None)).first()
    if not product:
        raise HTTPException(status_code=404, detail="This product is not currently supported for service")
    item = ServiceRequest(customer_id=customer.id, **data.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    mail.send(customer.email, f"Service request #{item.id} received", f"We received your {item.service_type} request for {product.brand or ''} {product.name} ({product.model_number}). Our team will contact you to confirm a technician and appointment time.")
    return present(db, item)


@router.get("/mine", response_model=list[ServiceRequestResponse])
def mine(db: Session = Depends(get_db), customer: Customer = Depends(get_current_customer), limit: int = Query(50, ge=1, le=100), offset: int = Query(0, ge=0)):
    items = db.query(ServiceRequest).filter(ServiceRequest.customer_id == customer.id).order_by(ServiceRequest.created_at.desc()).offset(offset).limit(limit).all()
    return [present(db, item) for item in items]


@router.delete("/{request_id}")
def cancel(request_id: int, db: Session = Depends(get_db), customer: Customer = Depends(get_current_customer)):
    item = db.query(ServiceRequest).filter(ServiceRequest.id == request_id, ServiceRequest.customer_id == customer.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Service request not found")
    if item.status not in {"requested", "scheduled"}:
        raise HTTPException(status_code=409, detail="This service request can no longer be cancelled")
    item.status = "cancelled"
    db.commit()
    return {"message": "Service request cancelled"}


@router.get("/staff", response_model=list[StaffServiceRequestResponse])
def staff_list(db: Session = Depends(get_db), _: User = Depends(require_permissions("service.request.manage")), limit: int = Query(50, ge=1, le=100), offset: int = Query(0, ge=0)):
    return [present(db, item, staff_view=True) for item in db.query(ServiceRequest).order_by(ServiceRequest.created_at.desc()).offset(offset).limit(limit).all()]


@router.get("/staff/technicians")
def technicians(repository: UserRepository = Depends(), _: User = Depends(require_permissions("service.request.manage"))):
    return [{"id": u.id, "name": f"{u.first_name or ''} {u.last_name or ''}".strip(), "email": u.email} for u in repository.list_by_role("technician")]


@router.patch("/staff/{request_id}/assign", response_model=StaffServiceRequestResponse)
def assign(request_id: int, data: AssignServiceRequest, db: Session = Depends(get_db), _: User = Depends(require_permissions("service.request.manage")), repository: UserRepository = Depends(), mail: MailService = Depends()):
    item = db.get(ServiceRequest, request_id)
    technician = repository.get_by_id_and_role(data.technician_id, "technician")
    if not item or not technician:
        raise HTTPException(status_code=404, detail="Request or technician not found")
    if item.status in {"cancelled", "completed"}:
        raise HTTPException(status_code=409, detail="This request cannot be assigned")
    item.technician_id = technician.id
    item.scheduled_at = data.scheduled_at
    item.internal_note = data.internal_note
    item.status = "scheduled"
    db.commit()
    db.refresh(item)
    customer = db.get(Customer, item.customer_id)
    product = db.get(Product, item.product_id)
    appointment = item.scheduled_at.strftime("%A, %d %B %Y at %I:%M %p")
    product_name = f"{product.brand or ''} {product.name} ({product.model_number})".strip()
    mail.send(customer.email, f"Service request #{item.id} scheduled", f"Your {item.service_type} visit for {product_name} is scheduled for {appointment}. Technician: {technician.first_name or ''} {technician.last_name or ''}.")
    mail.send(technician.email, f"Service visit #{item.id} assigned", f"Customer: {customer.first_name} {customer.last_name}\nPhone: {item.contact_phone}\nAddress: {item.service_address}\nProduct: {product_name}\nAppointment: {appointment}\nIssue: {item.description}")
    return present(db, item, staff_view=True)


@router.get("/assigned", response_model=list[ServiceRequestResponse])
def assigned(db: Session = Depends(get_db), staff: User = Depends(require_permissions("service.request.assigned.view")), limit: int = Query(50, ge=1, le=100), offset: int = Query(0, ge=0)):
    items = db.query(ServiceRequest).filter(ServiceRequest.technician_id == staff.id).order_by(ServiceRequest.scheduled_at).offset(offset).limit(limit).all()
    return [present(db, item) for item in items]


@router.patch("/assigned/{request_id}/status", response_model=ServiceRequestResponse)
def update_assigned(request_id: int, data: SetRequestStatus, db: Session = Depends(get_db), staff: User = Depends(require_permissions("service.request.assigned.update"))):
    item = db.query(ServiceRequest).filter(ServiceRequest.id == request_id, ServiceRequest.technician_id == staff.id).first()
    if not item or item.status not in {"scheduled", "in_progress"}:
        raise HTTPException(status_code=404, detail="Assigned service request not found")
    item.status = data.status
    db.commit()
    db.refresh(item)
    return present(db, item)
