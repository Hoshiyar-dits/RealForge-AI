import json
import logging
import os
import signal
import threading
import time

import boto3

from app.database.config import aws_region
from app.mail.queue import MailQueue

logger = logging.getLogger("servicedesk.sqs_worker")
stopping = threading.Event()


def stop_worker(*_):
    stopping.set()


def handle(message: dict, mode: str) -> None:
    if mode == "mail":
        MailQueue._deliver_once(message["recipient"], message["subject"], message["body"])
        return
    if mode == "documents":
        from app.products.service import ingest_in_background
        ingest_in_background(int(message["document_id"]))
        return
    raise ValueError(f"Unknown WORKER_MODE: {mode}")


def main():
    queue_url = os.getenv("SQS_QUEUE_URL")
    mode = os.getenv("WORKER_MODE", "mail")
    if not queue_url:
        raise RuntimeError("SQS_QUEUE_URL must be set for the SQS worker")
    signal.signal(signal.SIGTERM, stop_worker)
    signal.signal(signal.SIGINT, stop_worker)
    sqs = boto3.client("sqs", region_name=aws_region)
    logger.info("Starting %s worker", mode)
    while not stopping.is_set():
        response = sqs.receive_message(
            QueueUrl=queue_url,
            MaxNumberOfMessages=1,
            WaitTimeSeconds=20,
            VisibilityTimeout=1800,
            AttributeNames=["ApproximateReceiveCount"],
        )
        for item in response.get("Messages", []):
            heartbeat_stopped = threading.Event()

            def extend_visibility():
                while not heartbeat_stopped.wait(240):
                    try:
                        sqs.change_message_visibility(
                            QueueUrl=queue_url, ReceiptHandle=item["ReceiptHandle"], VisibilityTimeout=1800,
                        )
                    except Exception:
                        logger.exception("Could not extend visibility for a long-running queue task")

            heartbeat = threading.Thread(target=extend_visibility, daemon=True)
            heartbeat.start()
            try:
                handle(json.loads(item["Body"]), mode)
                sqs.delete_message(QueueUrl=queue_url, ReceiptHandle=item["ReceiptHandle"])
            except Exception:
                logger.exception("Queue task failed; leaving it for SQS retry / dead-letter handling")
                time.sleep(1)
            finally:
                heartbeat_stopped.set()


if __name__ == "__main__":
    logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
    main()
