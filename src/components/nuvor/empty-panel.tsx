import type { ComponentType, ReactNode } from "react"

import { cn } from "@/lib/utils"

type EmptyPanelProps = {
  icon: ComponentType<{ className?: string }>
  title: string
  description: ReactNode
  action?: ReactNode
  className?: string
  compact?: boolean
}

/** Honest empty state with a subtle grid backdrop and a dashed frame. */
export function EmptyPanel({
  icon: Icon,
  title,
  description,
  action,
  className,
  compact = false,
}: EmptyPanelProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-dashed border-border bg-muted/20",
        compact ? "px-4 py-6" : "px-6 py-10 sm:py-12",
        className,
      )}
    >
      <div className="grid-backdrop pointer-events-none absolute inset-0 opacity-70 [mask-image:radial-gradient(ellipse_at_center,black,transparent_78%)]" />
      <div className="relative flex flex-col items-center gap-3 text-center">
        <span className="flex size-11 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary shadow-[0_0_30px_-10px_var(--primary)]">
          <Icon className="size-5" />
        </span>
        <div className="max-w-md space-y-1.5">
          <p className="text-sm font-semibold tracking-tight sm:text-[0.95rem]">
            {title}
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
            {description}
          </p>
        </div>
        {action ? (
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
            {action}
          </div>
        ) : null}
      </div>
    </div>
  )
}
