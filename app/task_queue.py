import json
import logging
import os

from app.database.config import aws_region, document_sqs_queue_url

logger = logging.getLogger(__name__)


def enqueue_document_ingest(document_id: int) -> bool:
    """Publish ingestion to SQS (AWS) or Redis/RQ (Compose); return False for local BackgroundTasks."""
    if document_sqs_queue_url:
        import boto3
        boto3.client("sqs", region_name=aws_region).send_message(
            QueueUrl=document_sqs_queue_url,
            MessageBody=json.dumps({"document_id": document_id}),
        )
        return True

    redis_url = os.getenv("MAIL_QUEUE_REDIS_URL")
    if redis_url:
        from redis import Redis
        from rq import Queue, Retry
        from app.products.service import ingest_in_background
        Queue("documents", connection=Redis.from_url(redis_url)).enqueue(
            ingest_in_background, document_id, retry=Retry(max=3, interval=[10, 60, 180]),
        )
        return True
    return False
