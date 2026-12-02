"use client"

import { useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Loader2Icon } from "lucide-react"
import { AppSidebar, navItems } from "@/components/app-sidebar"
import { UserMenu } from "@/components/user-menu"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { BrandMark } from "@/components/brand"
import { useAuth } from "@/lib/auth"

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (!loading && !user) router.replace("/login")
  }, [loading, user, router])

  if (loading || !user) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background">
        <div className="flex items-center gap-3 rounded-2xl border border-border/80 bg-card px-5 py-4 shadow-sm">
          <BrandMark className="size-8" />
          <div className="flex items-center gap-2.5">
            <Loader2Icon className="size-4 animate-spin text-primary" />
            <span className="text-sm text-muted-foreground">Opening your workspace…</span>
          </div>
        </div>
      </div>
    )
  }

  const current = navItems.find((item) => pathname.startsWith(item.href))

  return (
    <SidebarProvider className="bg-background">
      <AppSidebar />
      <SidebarInset>
        <header className="relative sticky top-0 z-20 flex h-[72px] shrink-0 items-center gap-3 border-b border-border/70 bg-white/95 px-4 shadow-[0_2px_12px_rgb(24_39_32_/_3%)] backdrop-blur-xl before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-gradient-to-r before:from-emerald-500 before:via-cyan-400 before:via-amber-300 before:to-rose-400 md:gap-4 md:px-7">
          <SidebarTrigger className="size-9 rounded-xl border border-emerald-100 bg-gradient-to-br from-white to-emerald-50 text-emerald-700 shadow-sm transition-colors hover:border-amber-200 hover:from-amber-50 hover:to-emerald-50 hover:text-emerald-900" />
          <div className="min-w-0 border-l border-emerald-100 pl-3.5 md:pl-4">
            <p className="truncate text-[9px] font-semibold tracking-[0.16em] text-emerald-800 uppercase"><span className="bg-gradient-to-r from-emerald-800 to-teal-600 bg-clip-text text-transparent">ServiceDesk</span> <span className="px-1 text-amber-500">/</span> <span className="text-sky-700">Workspace</span></p>
            <p className="flex items-center gap-2 truncate pt-0.5 text-[14px] font-semibold tracking-[-0.025em]"><span className="size-1.5 shrink-0 rounded-full bg-gradient-to-br from-emerald-500 to-teal-400" />{current?.title ?? "Workspace"}</p>
          </div>
          <div className="ml-auto">
            <UserMenu />
          </div>
        </header>
        <main className="flex-1 px-4 py-7 sm:px-7 lg:px-10 lg:py-9">
          <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
