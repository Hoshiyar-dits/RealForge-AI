import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session
from app.database.database import get_db
from app.database.config import algorithm, secret
from app.customers.models import Customer

bearer = HTTPBearer()


def get_current_customer(credentials: HTTPAuthorizationCredentials = Depends(bearer), db: Session = Depends(get_db)) -> Customer:
    unauthorized = HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired customer session", headers={"WWW-Authenticate": "Bearer"})
    try:
        payload = jwt.decode(credentials.credentials, secret, algorithms=[algorithm], audience="customer")
        customer_id = int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError, TypeError):
        raise unauthorized
    customer = db.get(Customer, customer_id)
    if customer is None or customer.deleted_at is not None:
        raise unauthorized
    return customer
