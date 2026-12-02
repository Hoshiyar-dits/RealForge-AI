"""customer portal and service scheduling"""
from alembic import op
import sqlalchemy as sa

revision = "e28f91a7c3d4"
down_revision = "d8e4a7c1f0b2"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "customers",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("first_name", sa.String(255), nullable=False),
        sa.Column("last_name", sa.String(255), nullable=False),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("password", sa.String(255), nullable=False),
        sa.Column("mobile", sa.String(40)),
        sa.Column("created_at", sa.TIMESTAMP(), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.TIMESTAMP(), server_default=sa.func.now(), nullable=False),
        sa.Column("deleted_at", sa.TIMESTAMP()),
        sa.UniqueConstraint("email", name="uq_customers_email"),
    )
    op.create_index("ix_customers_email", "customers", ["email"])
    op.create_table(
        "service_requests",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("customer_id", sa.Integer(), sa.ForeignKey("customers.id"), nullable=False),
        sa.Column("product_id", sa.Integer(), sa.ForeignKey("products.id"), nullable=False),
        sa.Column("technician_id", sa.Integer(), sa.ForeignKey("users.id")),
        sa.Column("service_type", sa.String(20), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("contact_phone", sa.String(40), nullable=False),
        sa.Column("service_address", sa.Text(), nullable=False),
        sa.Column("preferred_at", sa.TIMESTAMP()),
        sa.Column("scheduled_at", sa.TIMESTAMP()),
        sa.Column("status", sa.String(20), nullable=False, server_default="requested"),
        sa.Column("internal_note", sa.Text()),
        sa.Column("created_at", sa.TIMESTAMP(), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.TIMESTAMP(), server_default=sa.func.now(), nullable=False),
    )
    for col in ("customer_id", "product_id", "technician_id", "status"):
        op.create_index(f"ix_service_requests_{col}", "service_requests", [col])


def downgrade():
    op.drop_table("service_requests")
    op.drop_index("ix_customers_email", table_name="customers")
    op.drop_table("customers")
