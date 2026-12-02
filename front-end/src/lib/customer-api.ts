const KEY = "servicedesk_customer_token"
const base = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8010"

export const customerToken = {
  get: () => typeof window === "undefined" ? null : localStorage.getItem(KEY),
  set: (token: string) => localStorage.setItem(KEY, token),
  clear: () => localStorage.removeItem(KEY),
}

export async function customerApi<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = customerToken.get()
  const response = await fetch(`${base}${path}`, {
    method: options.method ?? "GET",
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.body ? { "Content-Type": "application/json" } : {}) },
    body: options.body ? JSON.stringify(options.body) : undefined,
  })
  const result = await response.json().catch(() => null)
  if (!response.ok) throw new Error(result?.detail ?? `Request failed (${response.status})`)
  return result as T
}
