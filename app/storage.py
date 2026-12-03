from contextlib import contextmanager
import logging
import os
import tempfile
import uuid
from urllib.parse import urlparse

from fastapi import HTTPException, status

from app.database.config import aws_region, s3_bucket, storage_backend, upload_dir

logger = logging.getLogger(__name__)


def store_document(extension: str, content: bytes, content_type: str | None = None) -> str:
    object_name = f"product-documents/{uuid.uuid4().hex}{extension}"
    if storage_backend == "s3":
        if not s3_bucket:
            raise RuntimeError("S3_BUCKET is required when STORAGE_BACKEND=s3")
        import boto3
        boto3.client("s3", region_name=aws_region).put_object(
            Bucket=s3_bucket,
            Key=object_name,
            Body=content,
            ContentType=content_type or "application/octet-stream",
            ServerSideEncryption="AES256",
        )
        return f"s3://{s3_bucket}/{object_name}"

    path = os.path.join(upload_dir, f"{uuid.uuid4().hex}{extension}")
    try:
        os.makedirs(upload_dir, exist_ok=True)
        with open(path, "wb") as file:
            file.write(content)
    except OSError:
        logger.exception("Saving upload to %s failed", path)
        remove_document(path)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Could not save the uploaded file")
    return path


@contextmanager
def local_document_path(file_path: str):
    if not file_path.startswith("s3://"):
        yield file_path
        return

    parsed = urlparse(file_path)
    if not parsed.netloc or not parsed.path.strip("/"):
        raise ValueError("Invalid S3 document path")
    suffix = os.path.splitext(parsed.path)[1]
    handle = tempfile.NamedTemporaryFile(prefix="servicedesk-doc-", suffix=suffix, delete=False)
    local_path = handle.name
    handle.close()
    try:
        import boto3
        boto3.client("s3", region_name=aws_region).download_file(parsed.netloc, parsed.path.lstrip("/"), local_path)
        yield local_path
    finally:
        try:
            os.remove(local_path)
        except FileNotFoundError:
            pass


def remove_document(file_path: str) -> None:
    try:
        if file_path.startswith("s3://"):
            parsed = urlparse(file_path)
            import boto3
            boto3.client("s3", region_name=aws_region).delete_object(Bucket=parsed.netloc, Key=parsed.path.lstrip("/"))
        else:
            os.remove(file_path)
    except OSError:
        logger.warning("Could not remove stored document %s", file_path, exc_info=True)
