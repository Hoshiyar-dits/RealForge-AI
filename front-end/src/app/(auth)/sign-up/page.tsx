"use client"

import { useState } from "react"
import Link from "next/link"
import { Loader2Icon } from "lucide-react"
import { toast } from "sonner"
import { VerifyEmailStep } from "@/components/auth/verify-email-step"
import { Field } from "@/components/form-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { api, getErrorMessage } from "@/lib/api"
import type { User } from "@/lib/types"

export default function SignUpPage() {
  const [form, setForm] = useState({ first_name: "", last_name: "", email: "", password: "", confirm: "" })
  const [submitted, setSubmitted] = useState(false)
  const [pending, setPending] = useState(false)

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (form.password !== form.confirm) {
      toast.error("Passwords do not match")
      return
    }
    setPending(true)
    try {
      const { first_name, last_name, email, password } = form
      await api<User>("/sign-up", { method: "POST", body: { first_name, last_name, email, password } })
      setSubmitted(true)
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setPending(false)
    }
  }

  if (submitted) return <VerifyEmailStep email={form.email} onBack={() => setSubmitted(false)} />

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="mb-2 space-y-2">
        <p className="text-[11px] font-semibold tracking-[0.15em] text-primary uppercase">Join the service workspace</p>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Create an account</h1>
        <p className="text-sm leading-6 text-muted-foreground">We&apos;ll email you a code to verify your address.</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="First name" htmlFor="first_name">
          <Input id="first_name" required autoFocus autoComplete="given-name" value={form.first_name} onChange={set("first_name")} />
        </Field>
        <Field label="Last name" htmlFor="last_name">
          <Input id="last_name" required autoComplete="family-name" value={form.last_name} onChange={set("last_name")} />
        </Field>
      </div>
      <Field label="Email" htmlFor="email">
        <Input id="email" type="email" required autoComplete="email" value={form.email} onChange={set("email")} />
      </Field>
      <Field label="Password" htmlFor="password" hint="At least 8 characters.">
        <Input id="password" type="password" required minLength={8} autoComplete="new-password" value={form.password} onChange={set("password")} />
      </Field>
      <Field label="Confirm password" htmlFor="confirm">
        <Input id="confirm" type="password" required minLength={8} autoComplete="new-password" value={form.confirm} onChange={set("confirm")} />
      </Field>

      <Button type="submit" className="h-11 w-full rounded-xl" disabled={pending}>
        {pending && <Loader2Icon className="animate-spin" />}
        Create account
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  )
}
