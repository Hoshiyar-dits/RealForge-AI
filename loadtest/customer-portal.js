import http from "k6/http"
import { check, sleep } from "k6"

const base = __ENV.BASE_URL || "http://localhost:8080"

export const options = {
  stages: [
    { duration: "30s", target: 10 },
    { duration: "60s", target: 25 },
    { duration: "60s", target: 50 },
    { duration: "20s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.02"],
    http_req_duration: ["p(95)<1500"],
  },
}

export function setup() {
  const email = __ENV.CUSTOMER_EMAIL
  const password = __ENV.CUSTOMER_PASSWORD
  if (!email || !password) throw new Error("Set CUSTOMER_EMAIL and CUSTOMER_PASSWORD to a customer portal account")
  const response = http.post(`${base}/api/customer-auth/login`, JSON.stringify({ email, password }), {
    headers: { "Content-Type": "application/json" },
  })
  check(response, { "customer login succeeded": (r) => r.status === 200 })
  if (response.status !== 200) throw new Error(`Customer login failed with HTTP ${response.status}`)
  return { token: response.json("access_token") }
}

export default function ({ token }) {
  const params = { headers: { Authorization: `Bearer ${token}` } }
  check(http.get(`${base}/api/customer-auth/me`, params), { "profile responds": (r) => r.status === 200 })
  check(http.get(`${base}/api/service-requests/catalog`, params), { "catalog responds": (r) => r.status === 200 })
  check(http.get(`${base}/api/service-requests/mine`, params), { "request list responds": (r) => r.status === 200 })
  sleep(1)
}
