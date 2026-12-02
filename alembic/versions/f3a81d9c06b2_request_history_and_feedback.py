"""request history, processing statuses and customer feedback"""
from alembic import op
import sqlalchemy as sa

revision = "f3a81d9c06b2"
down_revision = "e28f91a7c3d4"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("service_requests", sa.Column("feedback_rating", sa.Integer(), nullable=True))
    op.add_column("service_requests", sa.Column("feedback_comment", sa.Text(), nullable=True))
    op.add_column("service_requests", sa.Column("feedback_at", sa.TIMESTAMP(), nullable=True))
    op.create_table(
        "service_request_events",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("service_request_id", sa.Integer(), sa.ForeignKey("service_requests.id"), nullable=False),
        sa.Column("event_type", sa.String(30), nullable=False),
        sa.Column("from_status", sa.String(20)),
        sa.Column("to_status", sa.String(20)),
        sa.Column("actor_type", sa.String(20), nullable=False),
        sa.Column("actor_user_id", sa.Integer(), sa.ForeignKey("users.id")),
        sa.Column("actor_customer_id", sa.Integer(), sa.ForeignKey("customers.id")),
        sa.Column("note", sa.Text()),
        sa.Column("is_internal", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.TIMESTAMP(), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_service_request_events_service_request_id", "service_request_events", ["service_request_id"])
    op.execute(sa.text("""
        INSERT INTO service_request_events
            (service_request_id, event_type, from_status, to_status, actor_type, note, is_internal, created_at)
        SELECT id, 'history_initialized', NULL, status, 'system',
               'History tracking enabled; earlier status changes are unavailable.', FALSE,
               COALESCE(created_at, CURRENT_TIMESTAMP)
        FROM service_requests
    """))


def downgrade():
    op.drop_index("ix_service_request_events_service_request_id", table_name="service_request_events")
    op.drop_table("service_request_events")
    op.drop_column("service_requests", "feedback_at")
    op.drop_column("service_requests", "feedback_comment")
    op.drop_column("service_requests", "feedback_rating")
