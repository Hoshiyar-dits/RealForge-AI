"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Loader2Icon } from "lucide-react"
import { toast } from "sonner"
import { VerifyEmailStep } from "@/components/auth/verify-email-step"
import { Field } from "@/components/form-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ApiError, api, getErrorMessage } from "@/lib/api"
import { useAuth } from "@/lib/auth"
import type { LoginResponse, Message } from "@/lib/types"

export default function LoginPage() {
  const router = useRouter()
  const { signIn } = useAuth()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [verifying, setVerifying] = useState(false)
  const [pending, setPending] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    try {
      const { access_token } = await api<LoginResponse>("/login", { method: "POST", body: { email, password } })
      await signIn(access_token)
      router.replace("/dashboard")
    } catch (error) {
      // Correct password but the email was never verified: finish verification first.
      if (error instanceof ApiError && error.status === 403) {
        await api<Message>("/verify-email/resend", { method: "POST", body: { email } }).catch(() => null)
        toast.info("Please verify your email first. We sent you a code.")
        setVerifying(true)
      } else {
        toast.error(getErrorMessage(error))
      }
      setPending(false)
    }
  }

  if (verifying) return <VerifyEmailStep email={email} onBack={() => setVerifying(false)} />

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="mb-2 space-y-2">
        <p className="text-[11px] font-semibold tracking-[0.15em] text-primary uppercase">Welcome back</p>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Sign in</h1>
        <p className="text-sm leading-6 text-muted-foreground">Use your staff account to open the service workspace.</p>
      </div>

      <Field label="Email" htmlFor="email">
        <Input id="email" type="email" required autoFocus autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field label="Password" htmlFor="password">
        <Input
          id="password"
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </Field>

      <Button type="submit" className="h-11 w-full rounded-xl" disabled={pending}>
        {pending && <Loader2Icon className="animate-spin" />}
        Sign in
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link href="/sign-up" className="font-semibold text-primary underline-offset-4 hover:underline">
          Sign up
        </Link>
      </p>
      <p className="text-center text-xs text-muted-foreground">Booking a repair? <Link href="/customer/login" className="font-semibold text-primary underline-offset-4 hover:underline">Open the customer portal</Link></p>
    </form>
  )
}
