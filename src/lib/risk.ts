/** Shared risk presentation metadata used by badges, charts and summaries. */

import type { IndicatorSeverity, RiskLevel } from "@/lib/api-client"

export type RiskTone = {
  label: string
  /** Hex value matching the CSS risk token, for SVG fills. */
  color: string
  text: string
  bg: string
  border: string
  dot: string
  ring: string
}

export const RISK_TONES: Record<RiskLevel, RiskTone> = {
  low: {
    label: "Low risk",
    color: "var(--risk-low)",
    text: "text-risk-low",
    bg: "bg-risk-low/10",
    border: "border-risk-low/30",
    dot: "bg-risk-low",
    ring: "ring-risk-low/25",
  },
  suspicious: {
    label: "Suspicious",
    color: "var(--risk-suspicious)",
    text: "text-risk-suspicious",
    bg: "bg-risk-suspicious/10",
    border: "border-risk-suspicious/30",
    dot: "bg-risk-suspicious",
    ring: "ring-risk-suspicious/25",
  },
  high: {
    label: "High risk",
    color: "var(--risk-high)",
    text: "text-risk-high",
    bg: "bg-risk-high/10",
    border: "border-risk-high/30",
    dot: "bg-risk-high",
    ring: "ring-risk-high/25",
  },
}

export const SEVERITY_TONES: Record<IndicatorSeverity, RiskTone> = {
  low: RISK_TONES.low,
  medium: RISK_TONES.suspicious,
  high: RISK_TONES.high,
}

export const SEVERITY_LABELS: Record<IndicatorSeverity, string> = {
  low: "Low severity",
  medium: "Medium severity",
  high: "High severity",
}

export const RISK_ORDER: RiskLevel[] = ["low", "suspicious", "high"]

export function riskLabel(level: RiskLevel): string {
  return RISK_TONES[level]?.label ?? "Low risk"
}
