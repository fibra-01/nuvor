import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

type PanelProps = React.ComponentProps<"section">

export function Panel({ className, ...props }: PanelProps) {
  return <section className={cn("panel overflow-hidden", className)} {...props} />
}

type PanelHeaderProps = {
  icon?: React.ComponentType<{ className?: string }>
  title: ReactNode
  meta?: ReactNode
  description?: ReactNode
  action?: ReactNode
  className?: string
}

export function PanelHeader({
  icon: Icon,
  title,
  meta,
  description,
  action,
  className,
}: PanelHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start justify-between gap-3 border-b border-border/60 px-5 py-4",
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        {Icon ? (
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
            <Icon className="size-4" />
          </span>
        ) : null}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h2 className="text-sm font-semibold tracking-tight sm:text-[0.95rem]">
              {title}
            </h2>
            {meta ? <span className="micro-label">{meta}</span> : null}
          </div>
          {description ? (
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
      </div>
      {action ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>
      ) : null}
    </div>
  )
}
