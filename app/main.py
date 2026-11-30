import logging
from fastapi import FastAPI, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError
from app.users.router import router as user_router
from app.auth.router import router as auth_router
from app.products.router import router as product_router
from app.roles.router import router as role_router
from app.assistant.router import router as assistant_router
from slowapi import Limiter
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from slowapi import _rate_limit_exceeded_handler
from slowapi.middleware import SlowAPIMiddleware
from app.database.config import cors_origins
import httpx

app = FastAPI()

limiter = Limiter(
    key_func=get_remote_address,
    default_limits=["10/minute"]
)

# Register limiter
app.state.limiter = limiter

# Register 429 exception handler
app.add_exception_handler(
    RateLimitExceeded,
    _rate_limit_exceeded_handler
)

# Apply rate limiting globally
app.add_middleware(SlowAPIMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

logger = logging.getLogger(__name__)

# a handler for a specific exception runs inside the CORS middleware, so the front-end gets a readable JSON error
# instead of the plain 500 that FastAPI sends without CORS headers
@app.exception_handler(SQLAlchemyError)
def database_error(request: Request, exc: SQLAlchemyError):
    logger.exception("Database error on %s %s", request.method, request.url.path, exc_info=exc)
    return JSONResponse(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, content={"detail": "Database error, please try again"})

app.include_router(user_router)
app.include_router(auth_router)
app.include_router(product_router)
app.include_router(role_router)
app.include_router(assistant_router)

@app.get("/health")
def health():
    return {"status": "Project health is OK."}

# Forward non-API requests to the Next.js server. Keeping this last lets the
# API routers above continue to own their paths while the frontend is served
# from the same origin as the backend.
@app.api_route("/", methods=["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"], include_in_schema=False)
@app.api_route("/{path:path}", methods=["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"], include_in_schema=False)
async def frontend_proxy(request: Request, path: str = ""):
    target_url = f"http://127.0.0.1:3000/{path}"
    if request.url.query:
        target_url = f"{target_url}?{request.url.query}"

    forwarded_headers = {
        key: value
        for key, value in request.headers.items()
        if key.lower() not in {"host", "content-length", "connection"}
    }
    try:
        async with httpx.AsyncClient(follow_redirects=False) as client:
            frontend_response = await client.request(
                request.method,
                target_url,
                headers=forwarded_headers,
                content=await request.body(),
            )
    except httpx.RequestError:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"detail": "Frontend server is unavailable; start it with ./run-dev.sh"},
        )

    response_headers = {
        key: value
        for key, value in frontend_response.headers.items()
        if key.lower() not in {"content-length", "transfer-encoding", "content-encoding", "connection"}
    }
    return Response(
        content=frontend_response.content,
        status_code=frontend_response.status_code,
        headers=response_headers,
    )
