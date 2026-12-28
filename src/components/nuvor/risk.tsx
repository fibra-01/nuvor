import type { CSSProperties } from "react"

import type { IndicatorSeverity, RiskLevel } from "@/lib/api-client"
import {
  RISK_TONES,
  SEVERITY_LABELS,
  SEVERITY_TONES,
} from "@/lib/risk"
import { cn } from "@/lib/utils"

type RiskBadgeProps = {
  level: RiskLevel
  /** Override the default label (e.g. the server's riskLabel). */
  label?: string
  className?: string
  size?: "sm" | "default"
}

export function RiskBadge({
  level,
  label,
  className,
  size = "default",
}: RiskBadgeProps) {
  const tone = RISK_TONES[level]
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full border font-medium whitespace-nowrap",
        tone.bg,
        tone.border,
        tone.text,
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs",
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", tone.dot)} aria-hidden="true" />
      {label ?? tone.label}
    </span>
  )
}

export function SeverityBadge({
  severity,
  className,
}: {
  severity: IndicatorSeverity
  className?: string
}) {
  const tone = SEVERITY_TONES[severity]
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium tracking-wide uppercase",
        tone.bg,
        tone.border,
        tone.text,
        className,
      )}
    >
      {SEVERITY_LABELS[severity]}
    </span>
  )
}

type RiskGaugeProps = {
  score: number
  level: RiskLevel
  label?: string
  size?: number
  className?: string
}

/** Circular heuristic score gauge (0-100). Not a probability. */
export function RiskGauge({
  score,
  level,
  label,
  size = 132,
  className,
}: RiskGaugeProps) {
  const tone = RISK_TONES[level]
  const clamped = Math.max(0, Math.min(100, score))
  const stroke = size >= 120 ? 9 : 7
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - clamped / 100)

  return (
    <div
      className={cn("relative shrink-0", className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Heuristic risk score ${clamped} out of 100 (${label ?? tone.label})`}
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
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={tone.color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="ring-draw"
          style={
            {
              "--ring-circumference": `${circumference}px`,
              filter: `drop-shadow(0 0 6px color-mix(in oklab, ${tone.color} 55%, transparent))`,
            } as CSSProperties
          }
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="tnum font-semibold leading-none tracking-tight"
          style={{ fontSize: size * 0.28, color: tone.color }}
        >
          {clamped}
        </span>
        <span className="mt-1 font-mono text-[0.55rem] tracking-[0.14em] text-muted-foreground uppercase">
          / 100 score
        </span>
        {label ? (
          <span className="mt-0.5 text-[10px] font-medium text-muted-foreground">
            {label}
          </span>
        ) : null}
      </div>
    </div>
  )
}

type StatusDotProps = {
  tone: "ok" | "warning" | "danger" | "muted" | "info"
  label: string
  pulse?: boolean
  className?: string
}

const STATUS_DOT_TONES: Record<StatusDotProps["tone"], string> = {
  ok: "bg-risk-low shadow-[0_0_8px_var(--risk-low)]",
  warning: "bg-risk-suspicious shadow-[0_0_8px_var(--risk-suspicious)]",
  danger: "bg-risk-high shadow-[0_0_8px_var(--risk-high)]",
  muted: "bg-muted-foreground/60",
  info: "bg-primary shadow-[0_0_8px_var(--primary)]",
}

export function StatusDot({ tone, label, pulse = false, className }: StatusDotProps) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs text-muted-foreground", className)}>
      <span
        className={cn("size-1.5 rounded-full", STATUS_DOT_TONES[tone], pulse && "pulse-soft")}
        aria-hidden="true"
      />
      {label}
    </span>
  )
}
