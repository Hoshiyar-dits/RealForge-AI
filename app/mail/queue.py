import logging
import queue
import threading
import time
import os
import json

from app.database.config import aws_region, mail_sqs_queue_url

logger = logging.getLogger(__name__)


class MailQueue:
    """In-process background queue for outbound email."""

    def __init__(self):
        self._jobs: queue.Queue[tuple[str, str, str]] = queue.Queue()
        self._worker: threading.Thread | None = None
        self._lock = threading.Lock()

    def enqueue(self, recipient: str, subject: str, body: str) -> None:
        if mail_sqs_queue_url:
            from boto3 import client
            client("sqs", region_name=aws_region).send_message(
                QueueUrl=mail_sqs_queue_url,
                MessageBody=json.dumps({"recipient": recipient, "subject": subject, "body": body}),
            )
            return

        redis_url = os.getenv("MAIL_QUEUE_REDIS_URL")
        if redis_url:
            try:
                from redis import Redis
                from rq import Queue, Retry

                queue = Queue("mail", connection=Redis.from_url(redis_url))
                queue.enqueue(self._deliver_once, recipient, subject, body, retry=Retry(max=3, interval=[5, 30, 60]))
                return
            except Exception:
                logger.exception("Could not enqueue email in Redis; falling back to the local mail queue")
        with self._lock:
            if self._worker is None or not self._worker.is_alive():
                self._worker = threading.Thread(
                    target=self._run,
                    name="mail-queue-worker",
                    daemon=True,
                )
                self._worker.start()

        self._jobs.put((recipient, subject, body))

    def _run(self) -> None:
        while True:
            recipient, subject, body = self._jobs.get()
            try:
                self._deliver(recipient, subject, body)
            finally:
                self._jobs.task_done()

    @staticmethod
    def _deliver_once(recipient: str, subject: str, body: str) -> None:
        # Import here to avoid a module cycle between the queue and mail service.
        from app.mail.service import MailService

        MailService().send_now(recipient, subject, body)
        logger.info("Email delivered to %s", recipient)

    @staticmethod
    def _deliver(recipient: str, subject: str, body: str) -> None:
        for attempt in range(1, 4):
            try:
                MailQueue._deliver_once(recipient, subject, body)
                return
            except Exception:
                if attempt == 3:
                    logger.exception("Email delivery failed after %s attempts for %s", attempt, recipient)
                    return
                logger.warning("Email delivery attempt %s failed for %s; retrying", attempt, recipient, exc_info=True)
                time.sleep(attempt * 2)


mail_queue = MailQueue()
