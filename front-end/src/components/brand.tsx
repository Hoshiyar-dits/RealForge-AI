import { WrenchIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export function BrandMark({ className }: { className?: string }) {
  return (
    <div className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-sm", className)}>
      <WrenchIcon className="size-[18px]" strokeWidth={2.3} />
    </div>
  )
}
