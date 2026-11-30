import { ShieldOffIcon } from "lucide-react"
import { EmptyState } from "@/components/empty-state"

export function NoAccess() {
  return (
    <EmptyState
      icon={ShieldOffIcon}
      title="You don't have access to this page"
      description="Ask an administrator to grant your account the required permission."
    />
  )
}
