const LOCALE = undefined

export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return "Unknown time"
  return new Intl.DateTimeFormat(LOCALE, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

export function formatShortDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return "Unknown time"
  return new Intl.DateTimeFormat(LOCALE, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

export function formatTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return "Unknown time"
  return new Intl.DateTimeFormat(LOCALE, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date)
}

export function formatDayLabel(date: Date): string {
  return new Intl.DateTimeFormat(LOCALE, {
    month: "short",
    day: "numeric",
  }).format(date)
}

export function formatWeekday(date: Date): string {
  return new Intl.DateTimeFormat(LOCALE, { weekday: "short" }).format(date)
}

export function relativeTime(iso: string, now: number = Date.now()): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return "unknown"
  const diffMs = now - date.getTime()
  const future = diffMs < 0
  const seconds = Math.max(1, Math.floor(Math.abs(diffMs) / 1000))

  let text: string
  if (seconds < 45) text = "just now"
  else if (seconds < 90) text = "1 min"
  else if (seconds < 3600) text = `${Math.round(seconds / 60)} min`
  else if (seconds < 5400) text = "1 hr"
  else if (seconds < 86_400) text = `${Math.round(seconds / 3600)} hr`
  else if (seconds < 172_800) text = "1 day"
  else text = `${Math.round(seconds / 86_400)} days`

  if (text === "just now") return text
  return future ? `in ${text}` : `${text} ago`
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B"
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat(LOCALE).format(value)
}

export function formatPercent(value: number, total: number): string {
  if (total <= 0) return "0%"
  const pct = Math.round((value / total) * 100)
  return `${pct}%`
}

export function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim()
}

export function makeExcerpt(value: string, maxLength = 140): string {
  const normalized = normalizeWhitespace(value)
  if (normalized.length <= maxLength) return normalized
  return `${normalized.slice(0, maxLength - 1).trimEnd()}…`
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return `${formatNumber(count)} ${count === 1 ? singular : (plural ?? `${singular}s`)}`
}
