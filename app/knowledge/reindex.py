"""Rebuild the active Chroma collection using the configured AI provider."""

from app.database.database import localSession
from app.knowledge.repository import KnowledgeRepository
from app.knowledge.service import KnowledgeService
from app.products.models.documents import Document
from app.products.repository import ProductRepository
from app.products.service import ProductService


def main() -> None:
    with localSession() as db:
        documents = (
            db.query(Document)
            .filter(Document.deleted_at.is_(None))
            .order_by(Document.id)
            .all()
        )
        product_repository = ProductRepository(db)
        knowledge_service = KnowledgeService(repository=KnowledgeRepository())
        product_service = ProductService(
            repository=product_repository,
            knowledge_service=knowledge_service,
        )

        print(f"Reindexing {len(documents)} active documents with the configured embedding provider.")
        for document in documents:
            product_service.ingest(document.id)
            db.refresh(document)
            print(f"Document {document.id}: {document.ingest_status}")


if __name__ == "__main__":
    main()
