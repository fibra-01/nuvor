import { useSyncExternalStore } from "react"

import type {
  MessageScanResult,
  RiskLevel,
  ScanResult,
} from "@/lib/api-client"
import { makeExcerpt } from "@/lib/format"
import { createPersistentStore } from "@/lib/persistent-store"

export type UrlScanEntry = {
  id: string
  kind: "url"
  createdAt: string
  input: string
  result: ScanResult
}

export type MessageScanEntry = {
  id: string
  kind: "message"
  createdAt: string
  /** Short excerpt only; full message text is never stored. */
  excerpt: string
  characterCount: number
  result: MessageScanResult
}

export type HistoryState = {
  version: 1
  urlScans: UrlScanEntry[]
  messageScans: MessageScanEntry[]
}

export type HistoryEntry = UrlScanEntry | MessageScanEntry

const STORAGE_KEY = "nuvor.history.v1"
const MAX_URL_ENTRIES = 50
const MAX_MESSAGE_ENTRIES = 50

const EMPTY_STATE: HistoryState = { version: 1, urlScans: [], messageScans: [] }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isHistoryEntryBase(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false
  return (
    typeof value.id === "string" &&
    typeof value.createdAt === "string" &&
    isRecord(value.result)
  )
}

function isHistoryState(value: unknown): value is HistoryState {
  if (!isRecord(value)) return false
  if (value.version !== 1) return false
  if (!Array.isArray(value.urlScans) || !Array.isArray(value.messageScans)) {
    return false
  }
  return (
    value.urlScans.every(
      (entry) =>
        isHistoryEntryBase(entry) &&
        entry.kind === "url" &&
        typeof (entry as Record<string, unknown>).input === "string",
    ) &&
    value.messageScans.every(
      (entry) =>
        isHistoryEntryBase(entry) &&
        entry.kind === "message" &&
        typeof (entry as Record<string, unknown>).excerpt === "string",
    )
  )
}

export const historyStore = createPersistentStore<HistoryState>(
  STORAGE_KEY,
  EMPTY_STATE,
  { validate: isHistoryState },
)

function newId(prefix: string): string {
  try {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
      return `${prefix}_${crypto.randomUUID()}`
    }
  } catch {
    // Fall through to random string.
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
}

export function addUrlScan(input: string, result: ScanResult): UrlScanEntry {
  const entry: UrlScanEntry = {
    id: newId("url"),
    kind: "url",
    createdAt: new Date().toISOString(),
    input: input.trim(),
    result,
  }
  historyStore.setState((previous) => ({
    ...previous,
    urlScans: [entry, ...previous.urlScans].slice(0, MAX_URL_ENTRIES),
  }))
  return entry
}

export function addMessageScan(
  text: string,
  result: MessageScanResult,
): MessageScanEntry {
  const entry: MessageScanEntry = {
    id: newId("msg"),
    kind: "message",
    createdAt: new Date().toISOString(),
    excerpt: makeExcerpt(text, 160),
    characterCount: text.trim().length,
    result,
  }
  historyStore.setState((previous) => ({
    ...previous,
    messageScans: [entry, ...previous.messageScans].slice(0, MAX_MESSAGE_ENTRIES),
  }))
  return entry
}

export function removeHistoryEntry(kind: "url" | "message", id: string): void {
  historyStore.setState((previous) =>
    kind === "url"
      ? {
          ...previous,
          urlScans: previous.urlScans.filter((entry) => entry.id !== id),
        }
      : {
          ...previous,
          messageScans: previous.messageScans.filter((entry) => entry.id !== id),
        },
  )
}

export function clearHistory(): void {
  historyStore.setState({ version: 1, urlScans: [], messageScans: [] })
}

export function findHistoryEntry(id: string): HistoryEntry | undefined {
  const state = historyStore.getState()
  return (
    state.urlScans.find((entry) => entry.id === id) ??
    state.messageScans.find((entry) => entry.id === id)
  )
}

export function useHistory(): HistoryState {
  return useSyncExternalStore(
    historyStore.subscribe,
    historyStore.getState,
    historyStore.getState,
  )
}

export function useHistoryEntry(id: string | null): HistoryEntry | undefined {
  const history = useHistory()
  if (!id) return undefined
  return (
    history.urlScans.find((entry) => entry.id === id) ??
    history.messageScans.find((entry) => entry.id === id)
  )
}

/** All entries from both kinds, newest first. */
export function mergeHistoryEntries(state: HistoryState): HistoryEntry[] {
  return [...state.urlScans, ...state.messageScans].sort((left, right) =>
    right.createdAt.localeCompare(left.createdAt),
  )
}

export type HistoryStats = {
  total: number
  urlCount: number
  messageCount: number
  /** URL scans rated suspicious or high risk. */
  flaggedUrls: number
  suspiciousUrls: number
  highRiskUrls: number
  highRiskMessages: number
  highRiskTotal: number
  suspiciousTotal: number
  lowTotal: number
}

export function computeHistoryStats(state: HistoryState): HistoryStats {
  let suspiciousUrls = 0
  let highRiskUrls = 0
  let highRiskMessages = 0
  let suspiciousMessages = 0
  let lowTotal = 0

  for (const entry of state.urlScans) {
    if (entry.result.riskLevel === "high") highRiskUrls += 1
    else if (entry.result.riskLevel === "suspicious") suspiciousUrls += 1
    else lowTotal += 1
  }
  for (const entry of state.messageScans) {
    if (entry.result.riskLevel === "high") highRiskMessages += 1
    else if (entry.result.riskLevel === "suspicious") suspiciousMessages += 1
    else lowTotal += 1
  }

  return {
    total: state.urlScans.length + state.messageScans.length,
    urlCount: state.urlScans.length,
    messageCount: state.messageScans.length,
    flaggedUrls: suspiciousUrls + highRiskUrls,
    suspiciousUrls,
    highRiskUrls,
    highRiskMessages,
    highRiskTotal: highRiskUrls + highRiskMessages,
    suspiciousTotal: suspiciousUrls + suspiciousMessages,
    lowTotal,
  }
}

export type RiskCounts = Record<RiskLevel, number>

export function computeRiskCounts(state: HistoryState): RiskCounts {
  const counts: RiskCounts = { low: 0, suspicious: 0, high: 0 }
  for (const entry of state.urlScans) counts[entry.result.riskLevel] += 1
  for (const entry of state.messageScans) counts[entry.result.riskLevel] += 1
  return counts
}

export type DailyActivity = {
  /** Local date key YYYY-MM-DD. */
  key: string
  date: Date
  urlCount: number
  messageCount: number
  total: number
}

/** Activity per day for the last `days` local calendar days, oldest first. */
export function computeDailyActivity(
  state: HistoryState,
  days = 14,
  now: Date = new Date(),
): DailyActivity[] {
  const buckets: DailyActivity[] = []
  const index = new Map<string, DailyActivity>()

  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(end)
    date.setDate(end.getDate() - offset)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
    const bucket: DailyActivity = {
      key,
      date,
      urlCount: 0,
      messageCount: 0,
      total: 0,
    }
    buckets.push(bucket)
    index.set(key, bucket)
  }

  const add = (iso: string, kind: "url" | "message") => {
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
    const bucket = index.get(key)
    if (!bucket) return
    if (kind === "url") bucket.urlCount += 1
    else bucket.messageCount += 1
    bucket.total += 1
  }

  for (const entry of state.urlScans) add(entry.createdAt, "url")
  for (const entry of state.messageScans) add(entry.createdAt, "message")

  return buckets
}

/** Serialize the history for a JSON export download. */
export function exportHistoryJson(state: HistoryState): string {
  return JSON.stringify(
    {
      format: "nuvor-scan-history",
      version: 1,
      exportedAt: new Date().toISOString(),
      note: "Stored locally in the browser that created this export. Contains excerpts only, not full message text.",
      urlScans: state.urlScans,
      messageScans: state.messageScans,
    },
    null,
    2,
  )
}
