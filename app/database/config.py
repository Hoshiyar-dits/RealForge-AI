import os
from dotenv import load_dotenv

load_dotenv()

# database
db_url = os.getenv("DATABASE_URL")
if not db_url and os.getenv("DB_HOST"):
    from sqlalchemy import URL
    db_url = URL.create(
        "mysql+pymysql",
        username=os.getenv("DB_USER", "servicedesk"),
        password=os.getenv("DB_PASSWORD"),
        host=os.environ["DB_HOST"],
        port=int(os.getenv("DB_PORT", "3306")),
        database=os.getenv("DB_NAME", "servicedesk"),
    )

# app
# front-end addresses allowed to call this API from the browser, comma separated
cors_origins = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
default_role = os.getenv("DEFAULT_ROLE", "user")
upload_dir = os.getenv("UPLOAD_DIR", "uploads")
storage_backend = os.getenv("STORAGE_BACKEND", "local").strip().lower()
if storage_backend not in {"local", "s3"}:
    raise ValueError("STORAGE_BACKEND must be 'local' or 's3'")
s3_bucket = os.getenv("S3_BUCKET")
aws_region = os.getenv("AWS_REGION", os.getenv("AWS_DEFAULT_REGION", "us-east-1"))
if storage_backend == "s3" and not s3_bucket:
    raise ValueError("S3_BUCKET must be set when STORAGE_BACKEND=s3")
chroma_host = os.getenv("CHROMA_HOST")
chroma_port = int(os.getenv("CHROMA_PORT", "8000"))
chroma_ssl = os.getenv("CHROMA_SSL", "false").strip().lower() in {"1", "true", "yes"}
api_root_path = os.getenv("API_ROOT_PATH", "")
mail_sqs_queue_url = os.getenv("SQS_MAIL_QUEUE_URL")
document_sqs_queue_url = os.getenv("SQS_DOCUMENT_QUEUE_URL")
max_upload_mb = int(os.getenv("MAX_UPLOAD_MB", "20"))
db_pool_size = int(os.getenv("DB_POOL_SIZE", "5"))
db_max_overflow = int(os.getenv("DB_MAX_OVERFLOW", "5"))
db_pool_recycle = int(os.getenv("DB_POOL_RECYCLE_SECONDS", "1800"))
rate_limit_default = os.getenv("RATE_LIMIT_DEFAULT", "10/minute")
rate_limit_storage_uri = os.getenv("RATE_LIMIT_STORAGE_URI")

# auth
algorithm = os.getenv("ALOGORITHM", "HS256")
secret = os.getenv("JWT_SECRET_KEY")
expire_minutes = int(os.getenv("ACCESS_TOKEN_EXPIRY", "60"))
otp_expire_minutes = int(os.getenv("OTP_EXPIRY_MINUTES", "5"))
otp_max_attempts = int(os.getenv("OTP_MAX_ATTEMPTS", "5"))

# mail
smtp_host = os.getenv("SMTP_HOST", "localhost")
smtp_port = int(os.getenv("SMTP_PORT", "587"))
smtp_user = os.getenv("SMTP_USER")
smtp_password = os.getenv("SMTP_PASSWORD")
smtp_use_tls = os.getenv("SMTP_USE_TLS", "true").strip().lower() in {
    "1",
    "true",
    "yes",
    "tls",
    "starttls",
}
mail_from = os.getenv("MAIL_FROM", smtp_user)

# AI provider: set AI_PROVIDER=ollama or AI_PROVIDER=gemini, then restart the backend.
ai_provider = os.getenv("AI_PROVIDER", "gemini").strip().lower()
if ai_provider not in {"ollama", "gemini"}:
    raise ValueError("AI_PROVIDER must be either 'ollama' or 'gemini'")

# Ollama
ollama_base_url = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
chat_model = os.getenv("OLLAMA_CHAT_MODEL", "llama3.2")
chat_num_ctx = int(os.getenv("OLLAMA_NUM_CTX", "8192"))
embedding_model = os.getenv("OLLAMA_EMBEDDING_MODEL", "nomic-embed-text")

# Gemini Developer API
gemini_api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
gemini_chat_model = os.getenv("GEMINI_CHAT_MODEL", "gemini-3.5-flash-lite")
gemini_embedding_model = os.getenv("GEMINI_EMBEDDING_MODEL", "gemini-embedding-001")
embedding_retry_attempts = int(os.getenv("EMBEDDING_RETRY_ATTEMPTS", "3"))
embedding_retry_fallback_seconds = float(os.getenv("EMBEDDING_RETRY_FALLBACK_SECONDS", "5"))
embedding_batch_token_limit = int(os.getenv("EMBEDDING_BATCH_TOKEN_LIMIT", "20000"))
embedding_tokens_per_minute = int(os.getenv("EMBEDDING_TOKENS_PER_MINUTE", "30000"))

# rag
chroma_dir = os.getenv("CHROMA_DIR", "chroma_db")
chroma_collection = os.getenv("CHROMA_COLLECTION", "product_knowledge")
chunk_size = int(os.getenv("RAG_CHUNK_SIZE", "1000"))
chunk_overlap = int(os.getenv("RAG_CHUNK_OVERLAP", "150"))
retrieval_k = int(os.getenv("RAG_TOP_K", "5"))
history_limit = int(os.getenv("CHAT_HISTORY_LIMIT", "10"))
ocr_dpi = int(os.getenv("OCR_DPI", "300"))
# pypdf stops at 2 million drawing instructions per page; print-ready PDFs (text drawn as shapes) need more
pdf_parsing_limit = int(os.getenv("PDF_PARSING_LIMIT", "50000000"))
