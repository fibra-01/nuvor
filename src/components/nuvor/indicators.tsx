import type { IndicatorSeverity } from "@/lib/api-client"
import { SeverityBadge } from "@/components/nuvor/risk"
import { cn } from "@/lib/utils"

export type IndicatorView = {
  key: string
  title: string
  severity: IndicatorSeverity
  explanation: string
  categoryLabel?: string
  weight?: number
  recommendation?: string
  evidence?: string
}

type IndicatorListProps = {
  indicators: IndicatorView[]
  className?: string
}

export function IndicatorList({ indicators, className }: IndicatorListProps) {
  return (
    <ul className={cn("space-y-3", className)}>
      {indicators.map((indicator) => (
        <li key={indicator.key} className="inset-surface p-4">
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={indicator.severity} />
            {indicator.categoryLabel ? (
              <span className="micro-label">{indicator.categoryLabel}</span>
            ) : null}
            {typeof indicator.weight === "number" ? (
              <span
                className="ml-auto rounded-md border border-border/70 bg-background/40 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
                title="Points contributed to the heuristic risk score"
              >
                +{indicator.weight} pts
              </span>
            ) : null}
          </div>

          <h3 className="mt-2.5 text-sm font-semibold tracking-tight text-foreground sm:text-[0.95rem]">
            {indicator.title}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {indicator.explanation}
          </p>

          {indicator.evidence ? (
            <p className="mt-3 rounded-lg border border-border/70 bg-background/40 px-3 py-2 font-mono text-[11px] leading-relaxed break-words text-foreground/80">
              Matched: &ldquo;{indicator.evidence}&rdquo;
            </p>
          ) : null}

          {indicator.recommendation ? (
            <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-foreground/85 sm:text-[0.8rem]">
              <span
                className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary"
                aria-hidden="true"
              />
              <span>
                <span className="font-medium text-primary">What to do: </span>
                {indicator.recommendation}
              </span>
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  )
}
