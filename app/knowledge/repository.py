import re
import logging
import random
import threading
import time
from langchain_chroma import Chroma
from langchain_core.documents import Document as Chunk
from app.database.config import (
    ai_provider,
    ai_provider,
    ollama_base_url,
    embedding_model,
    gemini_api_key,
    gemini_embedding_model,
    embedding_retry_attempts,
    embedding_retry_fallback_seconds,
    embedding_tokens_per_minute,
    chroma_dir,
    chroma_collection,
    chroma_host,
    chroma_port,
    chroma_ssl,
)

logger = logging.getLogger(__name__)
_embedding_batch_lock = threading.Lock()
_last_embedding_batch_at = None
_last_embedding_batch_tokens = 0

if ai_provider == "gemini":
    if not gemini_api_key:
        raise RuntimeError("Set GEMINI_API_KEY to use AI_PROVIDER=gemini")
    from langchain_google_genai import GoogleGenerativeAIEmbeddings

    active_embedding_model = gemini_embedding_model
    embedding_function = GoogleGenerativeAIEmbeddings(
        model=active_embedding_model,
        google_api_key=gemini_api_key,
    )
    collection_suffix = re.sub(r"[^a-z0-9_-]", "-", f"gemini-{active_embedding_model}".lower())[:50].strip("-_")
    collection_prefix = chroma_collection[: 62 - len(collection_suffix)]
    active_collection = f"{collection_prefix}_{collection_suffix}"
else:
    from langchain_ollama import OllamaEmbeddings

    embedding_function = OllamaEmbeddings(model=embedding_model, base_url=ollama_base_url)
    # Keep using the existing default Ollama collection and its stored vectors.
    active_collection = chroma_collection

# ECS tasks connect to one persistent Chroma service. Local development keeps embedded Chroma.
if chroma_host:
    import chromadb
    chroma_client = chromadb.HttpClient(host=chroma_host, port=chroma_port, ssl=chroma_ssl)
    vector_store = Chroma(
        client=chroma_client,
        collection_name=active_collection,
        embedding_function=embedding_function,
        collection_metadata={"hnsw:space": "cosine"},
    )
else:
    vector_store = Chroma(
        collection_name=active_collection,
        embedding_function=embedding_function,
        persist_directory=chroma_dir,
        collection_metadata={"hnsw:space": "cosine"},
    )

class KnowledgeRepository():
    def add(self, chunks, ids, estimated_tokens: int = None):
        global _last_embedding_batch_at, _last_embedding_batch_tokens
        estimated_tokens = max(1, estimated_tokens or sum(max(1, (len(chunk.page_content) + 2) // 3) for chunk in chunks))
        tokens_per_minute = max(1, embedding_tokens_per_minute)
        with _embedding_batch_lock:
            for attempt in range(embedding_retry_attempts + 1):
                if ai_provider == "gemini" and _last_embedding_batch_at is not None:
                    required_gap = max(0.6, 60 * _last_embedding_batch_tokens / tokens_per_minute)
                    elapsed = time.monotonic() - _last_embedding_batch_at
                    if elapsed < required_gap:
                        time.sleep(required_gap - elapsed)
                try:
                    vector_store.add_documents(chunks, ids=ids)
                    if ai_provider == "gemini":
                        _last_embedding_batch_at = time.monotonic()
                        _last_embedding_batch_tokens = estimated_tokens
                    return
                except Exception as error:
                    if ai_provider == "gemini":
                        _last_embedding_batch_at = time.monotonic()
                        _last_embedding_batch_tokens = estimated_tokens
                    message = str(error)
                    rate_limited = "429" in message or "RESOURCE_EXHAUSTED" in message.upper()
                    if not rate_limited or attempt >= embedding_retry_attempts:
                        raise
                    retry_hint = re.search(r"retry in ([0-9.]+)s", message, re.IGNORECASE)
                    delay = float(retry_hint.group(1)) if retry_hint else embedding_retry_fallback_seconds * (2 ** attempt)
                    delay += random.uniform(0, min(2.0, delay * 0.1))
                    logger.warning("Embedding quota reached; retrying after %.1fs (retry %s/%s)", delay, attempt + 1, embedding_retry_attempts)
                    time.sleep(delay)

    def delete_by_document(self, document_id: int):
        vector_store.delete(where={"document_id": document_id})

    def delete_by_product(self, product_id: int):
        vector_store.delete(where={"product_id": product_id})

    def search(self, query: str, k: int, doc_types: list = None, product_id: int = None, product_ids: list[int] = None):
        filters = []
        if doc_types:
            filters.append({"doc_type": {"$in": doc_types}})
        if product_id is not None:
            filters.append({"product_id": product_id})
        elif product_ids is not None:
            if not product_ids:
                return []
            filters.append({"product_id": {"$in": product_ids}})
        where = filters[0] if len(filters) == 1 else {"$and": filters} if filters else None
        return vector_store.similarity_search(query, k=k, filter=where)

    def search_exact_code(self, code: str, product_id: int, limit: int = 5):
        result = vector_store.get(
            where={"product_id": product_id},
            where_document={"$contains": code},
            limit=limit,
            include=["documents", "metadatas"],
        )
        documents = result.get("documents") or []
        metadatas = result.get("metadatas") or []
        return [
            Chunk(page_content=document, metadata=metadata or {})
            for document, metadata in zip(documents, metadatas)
            if document
        ]
