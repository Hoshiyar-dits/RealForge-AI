from datetime import datetime, timedelta, timezone
import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.database.database import get_db
from app.database.config import algorithm, secret, expire_minutes
from app.customers.dto import CustomerSignup, CustomerLogin, CustomerSession, CustomerResponse
from app.customers.models import Customer
from app.customers.dependencies import get_current_customer
from app.users.service import hash_password, verify_password, dummy_password_hash

router = APIRouter(prefix="/customer-auth", tags=["customer portal"])


def _session(customer: Customer) -> CustomerSession:
    token = jwt.encode({"sub": str(customer.id), "aud": "customer", "exp": datetime.now(timezone.utc) + timedelta(minutes=expire_minutes)}, secret, algorithm)
    return CustomerSession(access_token=token, customer=customer)


@router.post("/sign-up", response_model=CustomerSession, status_code=status.HTTP_201_CREATED)
def sign_up(data: CustomerSignup, db: Session = Depends(get_db)):
    if db.query(Customer).filter(Customer.email == data.email, Customer.deleted_at.is_(None)).first():
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    customer = Customer(first_name=data.first_name, last_name=data.last_name, email=data.email, password=hash_password(data.password), mobile=data.mobile)
    db.add(customer)
    try:
        db.commit()
        db.refresh(customer)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    return _session(customer)


@router.post("/login", response_model=CustomerSession)
def login(data: CustomerLogin, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.email == data.email, Customer.deleted_at.is_(None)).first()
    if not customer or not verify_password(data.password, customer.password):
        verify_password(data.password, dummy_password_hash)
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return _session(customer)


@router.get("/me", response_model=CustomerResponse)
def me(customer: Customer = Depends(get_current_customer)):
    return customer
