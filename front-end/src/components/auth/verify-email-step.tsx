"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2Icon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { api, getErrorMessage } from "@/lib/api"
import { useAuth } from "@/lib/auth"
import type { LoginResponse, Message } from "@/lib/types"

// Email verification: enter the 6-digit code sent after sign-up.
export function VerifyEmailStep({ email, onBack }: { email: string; onBack: () => void }) {
  const router = useRouter()
  const { signIn } = useAuth()
  const [code, setCode] = useState("")
  const [verifying, setVerifying] = useState(false)
  const [resending, setResending] = useState(false)

  async function verify(event: React.FormEvent) {
    event.preventDefault()
    setVerifying(true)
    try {
      const { access_token } = await api<LoginResponse>("/verify-email", { method: "POST", body: { email, code } })
      await signIn(access_token)
      router.replace("/dashboard")
    } catch (error) {
      toast.error(getErrorMessage(error))
      setCode("")
      setVerifying(false)
    }
  }

  async function resend() {
    setResending(true)
    try {
      await api<Message>("/verify-email/resend", { method: "POST", body: { email } })
      toast.success("A new code has been sent")
    } catch (error) {
      toast.error(getErrorMessage(error))
    } finally {
      setResending(false)
    }
  }

  return (
    <form onSubmit={verify} className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Verify your email</h1>
        <p className="text-sm text-muted-foreground">
          We sent a 6-digit code to <span className="font-medium text-foreground">{email}</span>.
        </p>
      </div>

      <InputOTP
        maxLength={6}
        value={code}
        onChange={setCode}
        disabled={verifying}
        autoFocus
        inputMode="numeric"
        pattern="^[0-9]*$"
        containerClassName="justify-center"
      >
        <InputOTPGroup>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <InputOTPSlot key={i} index={i} />
          ))}
        </InputOTPGroup>
      </InputOTP>

      <Button type="submit" className="w-full" disabled={verifying || code.length !== 6}>
        {verifying && <Loader2Icon className="animate-spin" />}
        Verify email
      </Button>

      <div className="flex justify-between text-sm">
        <Button type="button" variant="link" className="h-auto p-0" onClick={onBack} disabled={verifying}>
          Back
        </Button>
        <Button type="button" variant="link" className="h-auto p-0" onClick={resend} disabled={resending || verifying}>
          Resend code
        </Button>
      </div>
    </form>
  )
}
