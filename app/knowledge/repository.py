import re
from langchain_chroma import Chroma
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

    def search(self, query: str, k: int, doc_types: list = None, product_id: int = None):
        # Chroma needs "$and" only when there are two conditions
        if doc_types and product_id:
            where = {"$and": [{"doc_type": {"$in": doc_types}}, {"product_id": product_id}]}
        elif doc_types:
            where = {"doc_type": {"$in": doc_types}}
        elif product_id:
            where = {"product_id": product_id}
        else:
            where = None
        return vector_store.similarity_search(query, k=k, filter=where)
