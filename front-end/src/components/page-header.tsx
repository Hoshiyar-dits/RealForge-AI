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
    <div className={cn("flex flex-col gap-5 border-b border-border/80 pb-6 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0 space-y-2.5">
        {eyebrow && <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.17em] text-primary uppercase"><span className="size-1.5 rounded-[2px] bg-accent" />{eyebrow}</p>}
        <h1 className="text-[1.9rem] leading-[1.08] font-semibold tracking-[-0.045em] sm:text-[2.2rem]">{title}</h1>
        {description && <p className="max-w-2xl text-[14px] leading-6 text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">{actions}</div>}
    </div>
  )
}
