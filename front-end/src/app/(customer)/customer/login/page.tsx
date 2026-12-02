"use client"
import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { customerApi, customerToken } from "@/lib/customer-api"

type Session = { access_token: string }
export default function CustomerLogin() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  async function submit(e: React.FormEvent) { e.preventDefault(); setError(""); setBusy(true); try { const session = await customerApi<Session>("/customer-auth/login", { method: "POST", body: { email, password } }); customerToken.set(session.access_token); router.replace("/customer") } catch (err) { setError(err instanceof Error ? err.message : "Unable to sign in") } finally { setBusy(false) } }
  return <section className="mx-auto grid max-w-4xl overflow-hidden rounded-3xl border bg-white shadow-sm md:grid-cols-[1fr_1fr]">
    <div className="bg-gradient-to-br from-emerald-700 via-teal-700 to-cyan-800 p-9 text-white md:p-12"><p className="text-xs font-semibold uppercase tracking-[.2em] text-emerald-100">Your service, organized</p><h1 className="mt-5 text-3xl font-semibold">Welcome to your customer portal.</h1><p className="mt-4 text-sm leading-6 text-emerald-50">Book a repair, choose maintenance, and follow appointment updates from one place.</p></div>
    <form onSubmit={submit} className="space-y-5 p-8 md:p-10"><h2 className="text-2xl font-semibold">Customer sign in</h2><label className="block text-sm">Email<input className="mt-2 h-11 w-full rounded-xl border px-3" type="email" required value={email} onChange={e=>setEmail(e.target.value)} /></label><label className="block text-sm">Password<input className="mt-2 h-11 w-full rounded-xl border px-3" type="password" required value={password} onChange={e=>setPassword(e.target.value)} /></label>{error && <p className="text-sm text-red-600">{error}</p>}<button disabled={busy} className="h-11 w-full rounded-xl bg-emerald-700 font-semibold text-white disabled:opacity-50">{busy ? "Signing in…" : "Sign in"}</button><p className="text-center text-sm text-slate-600">New here? <Link className="font-semibold text-emerald-700" href="/customer/sign-up">Create customer account</Link></p><p className="text-center text-xs text-slate-500"><Link href="/login">Staff and superadmin sign in →</Link></p></form>
  </section>
}
