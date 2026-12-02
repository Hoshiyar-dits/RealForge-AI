// Mirrors the FastAPI response DTOs.

export type User = {
  id: number
  first_name: string | null
  last_name: string | null
  email: string
  photo: string | null
  email_verified_at: string | null
  created_at: string | null
}

export type UserAccess = {
  user_id: number
  roles: string[]
  permissions: string[]
}

export type Status = "0" | "1"

export type Product = {
  id: number
  name: string
  model_number: string
  brand: string | null
  category: string | null
  description: string | null
  status: Status
  created_at: string | null
  updated_at: string | null
  // filled only by GET /product/{id}
  documents: DocumentItem[]
}

export type ChatSource = {
  document_id: number
  title: string
  doc_type: DocType
  product_id: number | null
  page: number | null
}

export type AskResponse = {
  answer: string
  sources: ChatSource[]
}

export type DocType = "manual" | "repair_guide" | "specification" | "other"
export type IngestStatus = "pending" | "failed" | "ingested"

export type DocumentItem = {
  id: number
  product_id: number
  title: string
  doc_type: DocType
  file_name: string
  content_type: string | null
  file_size: number | null
  ingest_status: IngestStatus
  ingested_at: string | null
  pages_done: number
  pages_total: number
  chunks_done: number
  chunks_total: number
  uploaded_by: number
  created_at: string | null
  updated_at: string | null
}

export type Role = {
  id: number
  name: string
  description: string | null
  status: Status
  created_at: string | null
  updated_at: string | null
}

export type Permission = {
  id: number
  name: string
  description: string | null
  created_at: string | null
  updated_at: string | null
}

export type Message = { message: string }
export type LoginResponse = { access_token: string; token_type: string }
