"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { ArrowUpRightIcon, BookOpenCheckIcon, BotIcon, PackageCheckIcon, WrenchIcon } from "lucide-react"
import { BrandMark } from "@/components/brand"
import { useAuth } from "@/lib/auth"

const workspaceFeatures = [
  { icon: PackageCheckIcon, label: "Model catalog" },
  { icon: BookOpenCheckIcon, label: "Manual library" },
  { icon: BotIcon, label: "AI assistance" },
]

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard")
  }, [loading, user, router])

  return (
    <div className="grid min-h-svh bg-card lg:grid-cols-[minmax(0,1fr)_minmax(420px,0.86fr)]">
      <aside className="relative hidden overflow-hidden bg-sidebar p-10 text-sidebar-foreground lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="pointer-events-none absolute -right-28 top-1/4 size-[34rem] rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-8 top-[31%] size-[24rem] rounded-full border border-white/10" />
        <div className="relative flex items-center gap-3">
          <BrandMark />
          <div><p className="text-sm font-semibold tracking-tight">ReelForge</p><p className="text-xs text-sidebar-foreground/60">Service workspace</p></div>
        </div>
        <div className="relative max-w-xl space-y-8">
          <div className="flex size-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5"><WrenchIcon className="size-6 text-sidebar-primary" /></div>
          <div className="space-y-4">
            <p className="text-xs font-semibold tracking-[0.16em] text-sidebar-primary uppercase">Better support, model by model</p>
            <h1 className="text-4xl leading-[1.12] font-semibold tracking-[-0.04em] xl:text-5xl">The right knowledge for every repair.</h1>
            <p className="max-w-lg text-base leading-7 text-sidebar-foreground/65">A shared workspace for appliance manuals, product knowledge and technician guidance.</p>
          </div>
          <div className="grid gap-3 pt-2 sm:grid-cols-3">
            {workspaceFeatures.map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-3 text-xs text-sidebar-foreground/80">
                <Icon className="size-4 shrink-0 text-sidebar-primary" />{label}
              </div>
            ))}
          </div>
        </div>
        <div className="relative flex items-center justify-between border-t border-white/10 pt-5 text-xs text-sidebar-foreground/45">
          <span>Appliance service knowledge</span><ArrowUpRightIcon className="size-4" />
        </div>
      </aside>
      <main className="flex min-h-svh flex-col">
        <div className="flex items-center gap-3 px-6 pt-6 lg:hidden"><BrandMark /><div><p className="text-sm font-semibold">ReelForge</p><p className="text-xs text-muted-foreground">Service workspace</p></div></div>
        <div className="flex flex-1 items-center justify-center px-5 py-10 sm:px-10">
          <div className="w-full max-w-[400px]">{children}</div>
        </div>
        <p className="px-6 pb-5 text-center text-[11px] text-muted-foreground/70">Appliance service knowledge · Secure workspace</p>
      </main>
    </div>
  )
}
