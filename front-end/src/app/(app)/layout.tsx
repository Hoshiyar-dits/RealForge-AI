import { Suspense } from "react"
import { AppShell } from "./app-shell"

// Auth lives in localStorage, so the shell shows a spinner instead of the page
// until the client restores the session — pages here can't render instantly.
export const instant = false

// The shell reads the pathname, which is only known at request time on dynamic
// routes, so it streams in behind a Suspense boundary.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense>
      <AppShell>{children}</AppShell>
    </Suspense>
  )
}
