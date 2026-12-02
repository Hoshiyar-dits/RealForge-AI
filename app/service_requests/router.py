from datetime import datetime, timezone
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
from app.service_requests.dto import CreateServiceRequest, AssignServiceRequest, SetRequestStatus, CreateFeedback, RequestHistoryEventResponse, RequestTimelineResponse, ServiceRequestResponse, StaffServiceRequestResponse
from app.service_requests.models import ServiceRequest, ServiceRequestEvent

router = APIRouter(prefix="/service-requests", tags=["service requests"])


def record_event(db: Session, item: ServiceRequest, *, event_type: str, actor_type: str,
                 from_status: str | None = None, to_status: str | None = None,
                 actor_user: User | None = None, actor_customer: Customer | None = None,
                 note: str | None = None, is_internal: bool = False):
    db.add(ServiceRequestEvent(
        service_request_id=item.id, event_type=event_type, from_status=from_status,
        to_status=to_status, actor_type=actor_type,
        actor_user_id=actor_user.id if actor_user else None,
        actor_customer_id=actor_customer.id if actor_customer else None,
        note=note, is_internal=is_internal,
    ))


def make_timeline(db: Session, item: ServiceRequest, *, include_internal: bool) -> RequestTimelineResponse:
    query = db.query(ServiceRequestEvent).filter(ServiceRequestEvent.service_request_id == item.id)
    if not include_internal:
        query = query.filter(ServiceRequestEvent.is_internal.is_(False))
    events = []
    for event in query.order_by(ServiceRequestEvent.created_at, ServiceRequestEvent.id).all():
        if event.actor_user_id:
            actor = db.get(User, event.actor_user_id)
            actor_name = f"{actor.first_name or ''} {actor.last_name or ''}".strip() if actor else "Staff"
        elif event.actor_customer_id:
            actor = db.get(Customer, event.actor_customer_id)
            actor_name = f"{actor.first_name} {actor.last_name}" if actor else "Customer"
        else:
            actor_name = "ServiceDesk"
        events.append(RequestHistoryEventResponse(
            id=event.id, event_type=event.event_type, from_status=event.from_status,
            to_status=event.to_status, actor_type=event.actor_type, actor_name=actor_name,
            note=event.note, is_internal=bool(event.is_internal), created_at=event.created_at,
        ))
    return RequestTimelineResponse(events=events, feedback_rating=item.feedback_rating,
                                   feedback_comment=item.feedback_comment, feedback_at=item.feedback_at)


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
        feedback_rating=item.feedback_rating, feedback_comment=item.feedback_comment, feedback_at=item.feedback_at,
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
    db.flush()
    record_event(db, item, event_type="request_created", actor_type="customer", to_status="requested", actor_customer=customer)
    db.commit()
    db.refresh(item)
    mail.send(customer.email, f"Service request #{item.id} received", f"We received your {item.service_type} request for {product.brand or ''} {product.name} ({product.model_number}). Our team will contact you to confirm a technician and appointment time.")
    return present(db, item)


@router.get("/mine", response_model=list[ServiceRequestResponse])
def mine(db: Session = Depends(get_db), customer: Customer = Depends(get_current_customer), limit: int = Query(50, ge=1, le=100), offset: int = Query(0, ge=0)):
    items = db.query(ServiceRequest).filter(ServiceRequest.customer_id == customer.id).order_by(ServiceRequest.created_at.desc()).offset(offset).limit(limit).all()
    return [present(db, item) for item in items]


@router.get("/{request_id}/history", response_model=RequestTimelineResponse)
def customer_history(request_id: int, db: Session = Depends(get_db), customer: Customer = Depends(get_current_customer)):
    item = db.query(ServiceRequest).filter(ServiceRequest.id == request_id, ServiceRequest.customer_id == customer.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Service request not found")
    return make_timeline(db, item, include_internal=False)


@router.post("/{request_id}/feedback", response_model=RequestTimelineResponse, status_code=201)
def submit_feedback(request_id: int, data: CreateFeedback, db: Session = Depends(get_db), customer: Customer = Depends(get_current_customer)):
    item = db.query(ServiceRequest).filter(ServiceRequest.id == request_id, ServiceRequest.customer_id == customer.id).with_for_update().first()
    if not item:
        raise HTTPException(status_code=404, detail="Service request not found")
    if item.status != "completed":
        raise HTTPException(status_code=409, detail="Feedback is available after the request is completed")
    if item.feedback_rating is not None:
        raise HTTPException(status_code=409, detail="Feedback has already been submitted")
    item.feedback_rating = data.rating
    item.feedback_comment = data.comment
    item.feedback_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.flush()
    record_event(db, item, event_type="customer_feedback", actor_type="customer", actor_customer=customer,
                 note=f"{data.rating}/5 — {data.comment}")
    db.commit()
    db.refresh(item)
    return make_timeline(db, item, include_internal=False)


@router.delete("/{request_id}")
def cancel(request_id: int, db: Session = Depends(get_db), customer: Customer = Depends(get_current_customer)):
    item = db.query(ServiceRequest).filter(ServiceRequest.id == request_id, ServiceRequest.customer_id == customer.id).with_for_update().first()
    if not item:
        raise HTTPException(status_code=404, detail="Service request not found")
    if item.status not in {"requested", "scheduled"}:
        raise HTTPException(status_code=409, detail="This service request can no longer be cancelled")
    previous = item.status
    item.status = "cancelled"
    record_event(db, item, event_type="status_changed", actor_type="customer", from_status=previous,
                 to_status="cancelled", actor_customer=customer, note="Cancelled by customer")
    db.commit()
    return {"message": "Service request cancelled"}


@router.get("/staff", response_model=list[StaffServiceRequestResponse])
def staff_list(db: Session = Depends(get_db), _: User = Depends(require_permissions("service.request.manage")), limit: int = Query(50, ge=1, le=100), offset: int = Query(0, ge=0)):
    return [present(db, item, staff_view=True) for item in db.query(ServiceRequest).order_by(ServiceRequest.created_at.desc()).offset(offset).limit(limit).all()]


@router.get("/staff/technicians")
def technicians(repository: UserRepository = Depends(), _: User = Depends(require_permissions("service.request.manage"))):
    return [{"id": u.id, "name": f"{u.first_name or ''} {u.last_name or ''}".strip(), "email": u.email} for u in repository.list_by_role("technician")]


@router.patch("/staff/{request_id}/assign", response_model=StaffServiceRequestResponse)
def assign(request_id: int, data: AssignServiceRequest, db: Session = Depends(get_db), staff: User = Depends(require_permissions("service.request.manage")), repository: UserRepository = Depends(), mail: MailService = Depends()):
    item = db.query(ServiceRequest).filter(ServiceRequest.id == request_id).with_for_update().first()
    technician = repository.get_by_id_and_role(data.technician_id, "technician")
    if not item or not technician:
        raise HTTPException(status_code=404, detail="Request or technician not found")
    if item.status in {"cancelled", "completed"}:
        raise HTTPException(status_code=409, detail="This request cannot be assigned")
    previous = item.status
    item.technician_id = technician.id
    item.scheduled_at = data.scheduled_at
    item.internal_note = data.internal_note
    item.status = "scheduled"
    record_event(db, item, event_type="assigned_and_scheduled", actor_type="staff", from_status=previous,
                 to_status="scheduled", actor_user=staff,
                 note=f"Assigned to {technician.first_name or ''} {technician.last_name or ''}; appointment {data.scheduled_at.strftime('%Y-%m-%d %H:%M')}")
    if data.internal_note:
        record_event(db, item, event_type="internal_note", actor_type="staff", actor_user=staff,
                     note=data.internal_note, is_internal=True)
    db.commit()
    db.refresh(item)
    customer = db.get(Customer, item.customer_id)
    product = db.get(Product, item.product_id)
    appointment = item.scheduled_at.strftime("%A, %d %B %Y at %I:%M %p")
    product_name = f"{product.brand or ''} {product.name} ({product.model_number})".strip()
    mail.send(customer.email, f"Service request #{item.id} scheduled", f"Your {item.service_type} visit for {product_name} is scheduled for {appointment}. Technician: {technician.first_name or ''} {technician.last_name or ''}.")
    mail.send(technician.email, f"Service visit #{item.id} assigned", f"Customer: {customer.first_name} {customer.last_name}\nPhone: {item.contact_phone}\nAddress: {item.service_address}\nProduct: {product_name}\nAppointment: {appointment}\nIssue: {item.description}")
    return present(db, item, staff_view=True)


@router.get("/staff/{request_id}/timeline", response_model=RequestTimelineResponse)
def staff_timeline(request_id: int, db: Session = Depends(get_db), _: User = Depends(require_permissions("service.request.manage"))):
    item = db.query(ServiceRequest).filter(ServiceRequest.id == request_id).with_for_update().first()
    if not item:
        raise HTTPException(status_code=404, detail="Service request not found")
    return make_timeline(db, item, include_internal=True)


@router.patch("/staff/{request_id}/status", response_model=StaffServiceRequestResponse)
def staff_status(request_id: int, data: SetRequestStatus, db: Session = Depends(get_db), staff: User = Depends(require_permissions("service.request.manage")), mail: MailService = Depends()):
    item = db.get(ServiceRequest, request_id)
    if not item:
        raise HTTPException(status_code=404, detail="Service request not found")
    transitions = {
        "requested": {"scheduled", "cancelled"},
        "scheduled": {"in_progress", "waiting_parts", "completed", "cancelled"},
        "in_progress": {"waiting_parts", "completed", "cancelled"},
        "waiting_parts": {"scheduled", "in_progress", "completed", "cancelled"},
        "completed": set(), "cancelled": set(),
    }
    if data.status not in transitions.get(item.status, set()):
        raise HTTPException(status_code=409, detail=f"Cannot move a {item.status} request to {data.status}")
    if data.status == "scheduled" and (not item.technician_id or not item.scheduled_at):
        raise HTTPException(status_code=409, detail="Assign a technician and appointment before scheduling")
    previous = item.status
    item.status = data.status
    record_event(db, item, event_type="status_changed", actor_type="staff", from_status=previous,
                 to_status=data.status, actor_user=staff, note=data.note)
    db.commit()
    db.refresh(item)
    customer = db.get(Customer, item.customer_id)
    mail.send(customer.email, f"Service request #{item.id} update", f"Your service request status is now {data.status.replace('_', ' ')}.{f' Update: {data.note}' if data.note else ''}")
    return present(db, item, staff_view=True)


@router.get("/assigned", response_model=list[ServiceRequestResponse])
def assigned(db: Session = Depends(get_db), staff: User = Depends(require_permissions("service.request.assigned.view")), limit: int = Query(50, ge=1, le=100), offset: int = Query(0, ge=0)):
    items = db.query(ServiceRequest).filter(ServiceRequest.technician_id == staff.id).order_by(ServiceRequest.scheduled_at).offset(offset).limit(limit).all()
    return [present(db, item) for item in items]


@router.patch("/assigned/{request_id}/status", response_model=ServiceRequestResponse)
def update_assigned(request_id: int, data: SetRequestStatus, db: Session = Depends(get_db), staff: User = Depends(require_permissions("service.request.assigned.update")), mail: MailService = Depends()):
    item = db.query(ServiceRequest).filter(ServiceRequest.id == request_id, ServiceRequest.technician_id == staff.id).with_for_update().first()
    if not item or item.status not in {"scheduled", "in_progress", "waiting_parts"}:
        raise HTTPException(status_code=404, detail="Assigned service request not found")
    if data.status not in {"in_progress", "waiting_parts", "completed"}:
        raise HTTPException(status_code=422, detail="Technicians can set in progress, waiting for parts, or completed")
    previous = item.status
    item.status = data.status
    record_event(db, item, event_type="status_changed", actor_type="technician", from_status=previous,
                 to_status=data.status, actor_user=staff, note=data.note)
    db.commit()
    db.refresh(item)
    customer = db.get(Customer, item.customer_id)
    if data.status == "completed":
        message = "Your service request is complete. Please visit your customer portal to leave feedback about the service."
    else:
        message = f"Your technician updated the service status to {data.status.replace('_', ' ')}.{f' {data.note}' if data.note else ''}"
    mail.send(customer.email, f"Service request #{item.id} update", message)
    return present(db, item)
