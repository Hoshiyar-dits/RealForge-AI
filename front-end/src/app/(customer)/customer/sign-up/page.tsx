"use client"
import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { customerApi, customerToken } from "@/lib/customer-api"

type Session = { access_token: string }
export default function CustomerSignup() {
  const router = useRouter()
  const [form, setForm] = useState({ first_name: "", last_name: "", email: "", mobile: "", password: "" })
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(value=>({...value,[key]:e.target.value}))
  async function submit(e: React.FormEvent) { e.preventDefault(); setError(""); setBusy(true); try { const session = await customerApi<Session>("/customer-auth/sign-up", { method: "POST", body: form }); customerToken.set(session.access_token); router.replace("/customer") } catch (err) { setError(err instanceof Error ? err.message : "Unable to create account") } finally { setBusy(false) } }
  return <section className="mx-auto max-w-xl rounded-3xl border bg-white p-8 shadow-sm md:p-10"><p className="text-xs font-semibold uppercase tracking-[.18em] text-emerald-700">Customer account</p><h1 className="mt-2 text-3xl font-semibold">Create your portal login</h1><p className="mt-2 text-sm text-slate-600">Your customer profile is stored separately from staff accounts.</p>
    <form onSubmit={submit} className="mt-7 space-y-4"><div className="grid gap-4 sm:grid-cols-2">{(["first_name","last_name"] as const).map(key=><label key={key} className="text-sm capitalize">{key.replace("_"," ")}<input className="mt-2 h-11 w-full rounded-xl border px-3" required value={form[key]} onChange={set(key)} /></label>)}</div><label className="block text-sm">Email<input className="mt-2 h-11 w-full rounded-xl border px-3" required type="email" value={form.email} onChange={set("email")} /></label><label className="block text-sm">Mobile number<input className="mt-2 h-11 w-full rounded-xl border px-3" value={form.mobile} onChange={set("mobile")} /></label><label className="block text-sm">Password<input className="mt-2 h-11 w-full rounded-xl border px-3" required minLength={8} type="password" value={form.password} onChange={set("password")} /></label>{error && <p className="text-sm text-red-600">{error}</p>}<button disabled={busy} className="h-11 w-full rounded-xl bg-emerald-700 font-semibold text-white">{busy ? "Creating account…" : "Create customer account"}</button><p className="text-center text-sm text-slate-600">Already have an account? <Link className="font-semibold text-emerald-700" href="/customer/login">Sign in</Link></p></form>
  </section>
}
