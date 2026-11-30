import { CheckCircle2Icon, ClockIcon, XCircleIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { docTypeLabels, ingestStatusLabels } from "@/lib/format"
import type { DocType, IngestStatus } from "@/lib/types"
import { cn } from "@/lib/utils"

const statusStyles: Record<IngestStatus, string> = {
  pending: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  failed: "bg-red-500/10 text-red-700 dark:text-red-400",
  ingested: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
}

const statusIcons = { pending: ClockIcon, failed: XCircleIcon, ingested: CheckCircle2Icon }

export function IngestStatusBadge({ status }: { status: IngestStatus }) {
  const Icon = statusIcons[status]
  return (
    <Badge className={cn("border-transparent", statusStyles[status])}>
      <Icon data-icon="inline-start" />
      {ingestStatusLabels[status]}
    </Badge>
  )
}

const typeStyles: Record<DocType, string> = {
  manual: "bg-sky-500/10 text-sky-700 dark:text-sky-400",
  repair_guide: "bg-violet-500/10 text-violet-700 dark:text-violet-400",
  specification: "bg-teal-500/10 text-teal-700 dark:text-teal-400",
  other: "bg-muted text-muted-foreground",
}

export function DocTypeBadge({ type }: { type: DocType }) {
  return <Badge className={cn("border-transparent", typeStyles[type])}>{docTypeLabels[type]}</Badge>
}
