from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from app.database.config import db_url, db_pool_size, db_max_overflow, db_pool_recycle

engine = create_engine(
    db_url,
    pool_size=db_pool_size,
    max_overflow=db_max_overflow,
    pool_recycle=db_pool_recycle,
    pool_pre_ping=True,
)

localSession = sessionmaker(bind=engine)

Base = declarative_base()

def get_db():
    db = localSession()
    try:
        yield db
    finally:
        db.close()
