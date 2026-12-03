import logging
import os
import pytesseract
from fastapi import Depends, HTTPException, status
from pdf2image import convert_from_path
from pypdf import apply_configuration
from langchain_community.document_loaders import Docx2txtLoader, PyPDFLoader, TextLoader
from langchain_core.documents import Document as Chunk
from langchain_text_splitters import RecursiveCharacterTextSplitter
from app.knowledge.repository import KnowledgeRepository
from app.database.config import chunk_size, chunk_overlap, ocr_dpi, pdf_parsing_limit, embedding_batch_token_limit

text_splitter = RecursiveCharacterTextSplitter(chunk_size=chunk_size, chunk_overlap=chunk_overlap)

logger = logging.getLogger(__name__)

class KnowledgeService():
    def __init__(self, repository: KnowledgeRepository = Depends()):
        self.repository = repository

    def load(self, file_path: str, on_page=None):
        extension = os.path.splitext(file_path)[1].lower()
        if extension == ".pdf":
            return self.load_pdf(file_path, on_page)
        if extension == ".docx":
            return Docx2txtLoader(file_path).load()
        return TextLoader(file_path, autodetect_encoding=True).load()

    def load_pdf(self, file_path: str, on_page=None):
        with apply_configuration(stream_parsing_work_maximum_count=pdf_parsing_limit):
            pages = PyPDFLoader(file_path).load()
        for number, page in enumerate(pages, start=1):
            if not page.page_content.strip():
                # no text on this page (a scan, or text drawn as shapes): draw the page as an image and OCR it
                page.page_content = self.read_page_image(file_path, number)
            # tell the caller how far we are, e.g. on_page(7, 38)
            if on_page:
                on_page(number, len(pages))
        return pages

    def read_page_image(self, file_path: str, page_number: int) -> str:
        image = convert_from_path(file_path, dpi=ocr_dpi, first_page=page_number, last_page=page_number)[0]
        return pytesseract.image_to_string(image)

    def ingest_document(self, document, product, on_page=None, on_chunks=None, file_path: str | None = None):
        chunks = text_splitter.split_documents(self.load(file_path or document.file_path, on_page))

        prepared = []
        for chunk in chunks:
            if not chunk.page_content.strip():
                continue
            # the product label goes into the text so questions naming the product match its chunks
            text = f"Manufacturer: {product.brand or 'Unknown'}\nProduct: {product.name}\nModel number: {product.model_number}\nCategory: {product.category or 'Unknown'}\n{chunk.page_content}"
            metadata = {"document_id": document.id, "doc_type": document.doc_type, "title": document.title, "product_id": product.id}
            # only pdf chunks have a page (Chroma metadata cannot hold None)
            if "page" in chunk.metadata:
                metadata["page"] = int(chunk.metadata["page"]) + 1
            token_estimate = max(1, (len(text) + 2) // 3)
            prepared.append((Chunk(page_content=text, metadata=metadata), f"{document.id}-{len(prepared)}", token_estimate))

        if not prepared:
            raise ValueError(f"No extractable text in {document.file_name}")

        batches = []
        current_batch = []
        current_tokens = 0
        token_limit = max(1, embedding_batch_token_limit)
        for item in prepared:
            if current_batch and current_tokens + item[2] > token_limit:
                batches.append((current_batch, current_tokens))
                current_batch = []
                current_tokens = 0
            current_batch.append(item)
            current_tokens += item[2]
        if current_batch:
            batches.append((current_batch, current_tokens))

        self.repository.delete_by_document(document.id)
        try:
            if on_chunks:
                on_chunks(0, len(prepared))
            chunks_done = 0
            for batch, batch_tokens in batches:
                self.repository.add(
                    [item[0] for item in batch],
                    [item[1] for item in batch],
                    estimated_tokens=batch_tokens,
                )
                chunks_done += len(batch)
                if on_chunks:
                    on_chunks(chunks_done, len(prepared))
        except Exception:
            # A failed later batch must not leave a partial manual searchable.
            try:
                self.repository.delete_by_document(document.id)
            except Exception:
                logger.exception("Cleaning partial vectors failed for document %s", document.id)
            raise

    def remove_document(self, document_id: int):
        try:
            self.repository.delete_by_document(document_id)
        except Exception:
            logger.exception("Removing vectors failed for document %s", document_id)
            raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Knowledge base is unavailable, please try again")

    def remove_product(self, product_id: int):
        try:
            self.repository.delete_by_product(product_id)
        except Exception:
            logger.exception("Removing vectors failed for product %s", product_id)
            raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Knowledge base is unavailable, please try again")

    def search(self, query: str, k: int, doc_types: list = None, product_id: int = None, product_ids: list[int] = None):
        return self.repository.search(query, k, doc_types, product_id, product_ids)

    def search_exact_code(self, code: str, product_id: int, limit: int = 5):
        return self.repository.search_exact_code(code, product_id, limit)
