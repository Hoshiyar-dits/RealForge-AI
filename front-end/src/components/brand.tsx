import { cn } from "@/lib/utils"

export function BrandMark({ className }: { className?: string }) {
  return (
    <div className={cn("flex size-10 shrink-0 items-center justify-center rounded-[14px] border border-emerald-900/10 bg-gradient-to-br from-emerald-100 via-cyan-50 to-amber-100 shadow-[0_2px_5px_rgb(20_60_45_/_7%)]", className)}>
      <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" className="size-[23px]">
        <circle cx="16" cy="16" r="11.25" stroke="#16745D" strokeWidth="1.8" />
        <circle cx="16" cy="8.5" r="1.55" fill="#E6A13D" />
        <circle cx="22.5" cy="19.75" r="1.55" fill="#E6A13D" />
        <circle cx="9.5" cy="19.75" r="1.55" fill="#E6A13D" />
        <path d="M14 12.1a1 1 0 0 1 1.52-.85l6.15 3.75a1.17 1.17 0 0 1 0 2l-6.15 3.75a1 1 0 0 1-1.52-.85V12.1Z" fill="#E97858" stroke="white" strokeWidth=".8" strokeLinejoin="round" />
      </svg>
    </div>
  )
}
