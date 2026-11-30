import { cn } from "@/lib/utils"

export function PageHeader({
  title,
  description,
  actions,
  className,
  eyebrow,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  className?: string
  eyebrow?: React.ReactNode
}) {
  return (
    <div className={cn("flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0 space-y-2">
        {eyebrow && <p className="text-[11px] font-semibold tracking-[0.14em] text-primary uppercase">{eyebrow}</p>}
        <h1 className="text-[1.8rem] leading-tight font-semibold tracking-[-0.04em] sm:text-[2rem]">{title}</h1>
        {description && <p className="max-w-2xl text-[14px] leading-6 text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">{actions}</div>}
    </div>
  )
}
