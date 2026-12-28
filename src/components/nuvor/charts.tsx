import type { ComponentType, ReactNode } from "react"
import { Activity } from "lucide-react"

import { EmptyPanel } from "@/components/nuvor/empty-panel"
import { RISK_ORDER, RISK_TONES } from "@/lib/risk"
import { formatDayLabel, formatNumber, formatPercent } from "@/lib/format"
import type { DailyActivity, RiskCounts } from "@/lib/history-store"
import { cn } from "@/lib/utils"

type ActivityChartProps = {
  activity: DailyActivity[]
  emptyAction?: ReactNode
  className?: string
}

/** Stacked-period bar chart of real URL/message scan counts per local day. */
export function ActivityChart({ activity, emptyAction, className }: ActivityChartProps) {
  const total = activity.reduce((sum, day) => sum + day.total, 0)
  const peak = Math.max(1, ...activity.map((day) => Math.max(day.urlCount, day.messageCount)))

  if (total === 0) {
    return (
      <EmptyPanel
        compact
        icon={Activity}
        title="No scan activity in the last 14 days"
        description="Analyses you run in LinkGuard or MessageGuard are charted here from your local browser history. Nothing is simulated."
        action={emptyAction}
        className={cn("border-0 bg-transparent py-8", className)}
      />
    )
  }

  const columns = { gridTemplateColumns: `repeat(${activity.length}, minmax(0, 1fr))` }
  const summary = activity
    .filter((day) => day.total > 0)
    .map(
      (day) =>
        `${formatDayLabel(day.date)}: ${day.urlCount} URL, ${day.messageCount} message`,
    )
    .join("; ")

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-[2px] bg-[var(--chart-1)]" aria-hidden="true" />
            URL scans
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-[2px] bg-[var(--chart-3)]" aria-hidden="true" />
            Message scans
          </span>
        </div>
        <span className="micro-label">
          {formatNumber(total)} total · peak {peak}/day
        </span>
      </div>

      <div
        role="img"
        aria-label={`Scan activity over the last ${activity.length} days. ${summary}.`}
        className="relative"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 bottom-0 flex flex-col justify-between py-0.5">
          {[0, 1, 2, 3].map((line) => (
            <div key={line} className="h-px bg-border/45" />
          ))}
        </div>

        <div className="relative grid h-44 items-end gap-1 sm:gap-2" style={columns}>
          {activity.map((day, index) => (
            <div
              key={day.key}
              className="group relative flex h-full items-end justify-center gap-[3px]"
            >
              <div className="pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-20 hidden -translate-x-1/2 flex-col items-center whitespace-nowrap rounded-lg border border-border bg-popover px-2.5 py-1.5 text-[11px] text-popover-foreground shadow-xl group-hover:flex">
                <span className="font-medium">{formatDayLabel(day.date)}</span>
                <span className="text-muted-foreground">
                  {day.urlCount} URL · {day.messageCount} msg
                </span>
              </div>

              <div
                className="chart-bar w-2 rounded-t-[3px] bg-[linear-gradient(180deg,var(--chart-1),var(--chart-2))] sm:w-2.5"
                style={{
                  height: day.urlCount
                    ? `${Math.max(9, (day.urlCount / peak) * 100)}%`
                    : "2px",
                  opacity: day.urlCount ? 1 : 0.22,
                  animationDelay: `${index * 26}ms`,
                }}
              />
              <div
                className="chart-bar w-2 rounded-t-[3px] bg-[linear-gradient(180deg,var(--chart-3),var(--violet))] sm:w-2.5"
                style={{
                  height: day.messageCount
                    ? `${Math.max(9, (day.messageCount / peak) * 100)}%`
                    : "2px",
                  opacity: day.messageCount ? 1 : 0.22,
                  animationDelay: `${index * 26 + 40}ms`,
                }}
              />
            </div>
          ))}
        </div>

        <div className="mt-2 grid gap-1 sm:gap-2" style={columns}>
          {activity.map((day, index) => {
            const isLast = index === activity.length - 1
            const showOnDesktop = isLast || index === 0 || index % 2 === 1
            return (
              <div
                key={day.key}
                className="text-center font-mono text-[10px] text-muted-foreground"
              >
                <span
                  className={cn(
                    isLast
                      ? "inline text-primary"
                      : showOnDesktop
                        ? "hidden sm:inline"
                        : "hidden",
                  )}
                >
                  {isLast ? "Today" : formatDayLabel(day.date)}
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

type RiskDonutProps = {
  counts: RiskCounts
  className?: string
  emptyAction?: ReactNode
}

/** Donut chart of heuristic risk levels across stored URL and message results. */
export function RiskDonut({ counts, className, emptyAction }: RiskDonutProps) {
  const total = counts.low + counts.suspicious + counts.high

  if (total === 0) {
    return (
      <EmptyPanel
        compact
        icon={Activity}
        title="No results to summarize"
        description="Your URL and message results will be grouped by heuristic risk level here."
        action={emptyAction}
        className={cn("border-0 bg-transparent py-8", className)}
      />
    )
  }

  const size = 164
  const stroke = 13
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius

  let offset = 0
  const arcs = RISK_ORDER.flatMap((level) => {
    const value = counts[level]
    if (value <= 0) return []
    const fraction = value / total
    const length = fraction * circumference
    const arc = {
      level,
      value,
      fraction,
      dashArray: `${Math.max(length - 2.5, 0.5)} ${circumference - Math.max(length - 2.5, 0.5)}`,
      dashOffset: -offset,
    }
    offset += length
    return [arc]
  })

  const description = RISK_ORDER.map(
    (level) => `${formatNumber(counts[level])} ${RISK_TONES[level].label.toLowerCase()}`,
  ).join(", ")

  return (
    <div
      className={cn(
        "flex flex-col items-center gap-5 sm:flex-row sm:justify-center lg:flex-col",
        className,
      )}
    >
      <div
        role="img"
        aria-label={`${formatNumber(total)} total results: ${description}.`}
        className="relative shrink-0"
        style={{ width: size, height: size }}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--chart-track)"
            strokeWidth={stroke}
          />
          {arcs.map((arc) => (
            <circle
              key={arc.level}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={RISK_TONES[arc.level].color}
              strokeWidth={stroke}
              strokeDasharray={arc.dashArray}
              strokeDashoffset={arc.dashOffset}
              className="transition-all duration-500"
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="tnum text-2xl font-semibold leading-none tracking-tight">
            {formatNumber(total)}
          </span>
          <span className="mt-1.5 font-mono text-[0.58rem] tracking-[0.14em] text-muted-foreground uppercase">
            results
          </span>
        </div>
      </div>

      <ul className="w-full max-w-[230px] space-y-2.5">
        {RISK_ORDER.map((level) => {
          const tone = RISK_TONES[level]
          return (
            <li key={level} className="flex items-center justify-between gap-3 text-xs">
              <span className="inline-flex items-center gap-2 text-foreground/85">
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: tone.color }}
                  aria-hidden="true"
                />
                {tone.label}
              </span>
              <span className="tnum font-medium">
                {formatNumber(counts[level])}
                <span className="ml-1.5 font-normal text-muted-foreground">
                  {formatPercent(counts[level], total)}
                </span>
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
