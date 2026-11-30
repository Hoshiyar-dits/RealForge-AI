"use client"

import { useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Loader2Icon } from "lucide-react"
import { AppSidebar, navItems } from "@/components/app-sidebar"
import { UserMenu } from "@/components/user-menu"
import { Separator } from "@/components/ui/separator"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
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
        <div className="flex items-center gap-3 rounded-2xl border bg-card px-5 py-4 shadow-sm">
          <Loader2Icon className="size-5 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">Opening your workspace…</span>
        </div>
      </div>
    )
  }

  const current = navItems.find((item) => pathname.startsWith(item.href))

  return (
      <SidebarProvider className="bg-background">
      <AppSidebar />
      <SidebarInset>
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b border-border/80 bg-background/90 px-4 backdrop-blur-md md:px-7">
          <SidebarTrigger className="-ml-1 rounded-lg" />
          <Separator orientation="vertical" className="h-5" />
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium tracking-wide text-muted-foreground">SERVICE OPERATIONS</p>
            <p className="truncate text-sm font-semibold">{current?.title ?? "Workspace"}</p>
          </div>
          <div className="ml-auto">
            <UserMenu />
          </div>
        </header>
        <main className="flex-1 px-4 py-7 sm:px-6 lg:px-9 lg:py-9">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
