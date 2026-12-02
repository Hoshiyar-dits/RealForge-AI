"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { ArrowUpRightIcon, BookOpenCheckIcon, BotIcon, PackageCheckIcon } from "lucide-react"
import { BrandMark } from "@/components/brand"
import { useAuth } from "@/lib/auth"

const workspaceFeatures = [
  { icon: PackageCheckIcon, label: "Model catalog", detail: "Find the exact appliance" },
  { icon: BookOpenCheckIcon, label: "Manual library", detail: "Keep service references close" },
  { icon: BotIcon, label: "Technician guidance", detail: "Get answers from your documents" },
]

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard")
  }, [loading, user, router])

  return (
    <div className="grid min-h-svh bg-background lg:grid-cols-[minmax(0,1.08fr)_minmax(440px,0.92fr)]">
      <aside className="auth-aside relative hidden overflow-hidden border-r bg-white p-10 text-foreground lg:flex lg:flex-col lg:justify-between xl:px-16 xl:py-12">
        <div className="auth-grid pointer-events-none absolute inset-0 opacity-80" />
        <div className="relative flex items-center gap-3">
          <BrandMark />
          <div><p className="text-[14px] font-semibold tracking-[-0.02em]">ServiceDesk</p><p className="text-[9px] font-medium tracking-[0.15em] text-muted-foreground uppercase">Appliance service workspace</p></div>
        </div>
        <div className="relative max-w-xl space-y-8">
          <div className="space-y-4">
            <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.19em] text-primary uppercase"><span className="auth-rule h-px w-8" />The repair knowledge desk</p>
            <h1 className="max-w-[580px] text-[2.8rem] leading-[1.08] font-medium tracking-[-0.055em] xl:text-[3.5rem]">Good service starts with the <span className="text-primary">right reference.</span></h1>
            <p className="max-w-lg text-[15px] leading-7 text-muted-foreground">A shared workspace for appliance models, service manuals and the people who keep them running.</p>
          </div>
          <div className="max-w-lg divide-y divide-border border-y border-border">
            {workspaceFeatures.map(({ icon: Icon, label, detail }, index) => (
              <div key={label} className="flex items-center gap-4 py-3.5">
                <span className="font-mono text-[10px] text-muted-foreground">0{index + 1}</span>
                <Icon className="size-4 shrink-0 text-primary" strokeWidth={1.8} />
                <span className="flex-1 text-[13px] font-medium text-foreground">{label}</span>
                <span className="hidden text-[11px] text-muted-foreground xl:block">{detail}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="relative flex items-center justify-between border-t border-border pt-5 text-[10px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
          <span>Model by model · built for the field</span><ArrowUpRightIcon className="size-4" />
        </div>
      </aside>
      <main className="flex min-h-svh flex-col">
        <div className="flex items-center gap-3 px-6 pt-6 lg:hidden"><BrandMark /><div><p className="text-sm font-semibold">ServiceDesk</p><p className="text-[9px] font-medium tracking-[0.15em] text-muted-foreground uppercase">Appliance service workspace</p></div></div>
        <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-10">
          <div className="w-full max-w-[410px] rounded-2xl border border-border/80 bg-card p-6 shadow-[0_12px_40px_rgb(37_48_42_/_6%)] sm:p-9">{children}</div>
        </div>
        <p className="px-6 pb-5 text-center text-[11px] text-muted-foreground/70">Appliance service knowledge · Secure workspace</p>
      </main>
    </div>
  )
}
