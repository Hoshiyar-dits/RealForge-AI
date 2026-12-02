import re
from langchain_chroma import Chroma
from langchain_core.documents import Document as Chunk
from app.database.config import (
    ai_provider,
    ollama_base_url,
    embedding_model,
    gemini_api_key,
    gemini_embedding_model,
    chroma_dir,
    chroma_collection,
)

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

# created once when the app starts and shared by every request
vector_store = Chroma(
    collection_name=active_collection,
    embedding_function=embedding_function,
    persist_directory=chroma_dir,
    collection_metadata={"hnsw:space": "cosine"},
)

class KnowledgeRepository():
    def add(self, chunks, ids):
        vector_store.add_documents(chunks, ids=ids)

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
