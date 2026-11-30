import smtplib
from email.message import EmailMessage
from app.database.config import smtp_host, smtp_port, smtp_user, smtp_password, smtp_use_tls, mail_from
from app.mail.queue import mail_queue

class MailService():
    def send(self, to: str, subject: str, body: str):
        """Queue an email so SMTP latency or failures do not block the request."""
        mail_queue.enqueue(to, subject, body)

    def send_now(self, to: str, subject: str, body: str):
        message = EmailMessage()
        message["From"] = mail_from
        message["To"] = to
        message["Subject"] = subject
        message.set_content(body)

        with smtplib.SMTP(smtp_host, smtp_port, timeout=10) as server:
            if smtp_use_tls:
                server.starttls()
            if smtp_user:
                server.login(smtp_user, smtp_password)
            server.send_message(message)
