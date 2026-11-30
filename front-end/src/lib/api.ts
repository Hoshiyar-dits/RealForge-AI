const TOKEN_KEY = "rf_token"

export const tokenStore = {
  get(): string | null {
    if (typeof window === "undefined") return null
    try {
      return localStorage.getItem(TOKEN_KEY)
    } catch {
      return null
    }
  },
  set(token: string) {
    try {
      localStorage.setItem(TOKEN_KEY, token)
    } catch {}
  },
  clear() {
    try {
      localStorage.removeItem(TOKEN_KEY)
    } catch {}
  },
}

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

type ValidationIssue = { loc?: (string | number)[]; msg?: string }

function errorMessage(data: unknown, status: number): string {
  const detail = (data as { detail?: unknown } | null)?.detail
  if (typeof detail === "string") return detail
  if (Array.isArray(detail) && detail.length > 0) {
    return (detail as ValidationIssue[])
      .map((issue) => {
        const field = issue.loc?.at(-1)
        return field && field !== "body" ? `${field}: ${issue.msg}` : issue.msg
      })
      .join(", ")
  }
  return `Request failed (${status})`
}

type Options = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"
  body?: unknown
  form?: FormData
}

// The browser calls FastAPI directly; the backend allows this origin with CORS.
const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8010"

export async function api<T>(path: string, { method = "GET", body, form }: Options = {}): Promise<T> {
  const token = tokenStore.get()
  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers["Content-Type"] = "application/json"

  const res = await fetch(`${apiUrl}${path}`, {
    method,
    headers,
    body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
  })
  const data = await res.json().catch(() => null)

  if (!res.ok) {
    // An authenticated call returning 401 means the token expired.
    if (res.status === 401 && token) {
      tokenStore.clear()
      // Full reload on purpose: resets all in-memory auth state outside React.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = "/login"
    }
    throw new ApiError(res.status, errorMessage(data, res.status))
  }
  return data as T
}

export function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong"
}

export function withQuery(path: string, params: Record<string, string | number | null | undefined>) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== "") search.set(key, String(value))
  }
  const query = search.toString()
  return query ? `${path}?${query}` : path
}
