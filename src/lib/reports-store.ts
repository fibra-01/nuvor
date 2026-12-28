import { useSyncExternalStore } from "react"

import { createPersistentStore } from "@/lib/persistent-store"

export type ReportTokensState = {
  version: 1
  tokens: string[]
}

const STORAGE_KEY = "nuvor.report-tokens.v1"

const EMPTY_TOKENS: ReportTokensState = { version: 1, tokens: [] }

function isTokensState(value: unknown): value is ReportTokensState {
  if (typeof value !== "object" || value === null) return false
  const record = value as Record<string, unknown>
  return (
    record.version === 1 &&
    Array.isArray(record.tokens) &&
    record.tokens.every((token) => typeof token === "string")
  )
}

export const reportTokensStore = createPersistentStore<ReportTokensState>(
  STORAGE_KEY,
  EMPTY_TOKENS,
  { validate: isTokensState },
)

export function addReportToken(token: string): void {
  reportTokensStore.setState((previous) => {
    if (previous.tokens.includes(token)) return previous
    return { version: 1, tokens: [...previous.tokens, token].slice(-50) }
  })
}

export function removeReportToken(token: string): void {
  reportTokensStore.setState((previous) => ({
    version: 1,
    tokens: previous.tokens.filter((item) => item !== token),
  }))
}

export function clearReportTokens(): void {
  reportTokensStore.reset()
}

export function useReportTokens(): string[] {
  return useSyncExternalStore(
    reportTokensStore.subscribe,
    () => reportTokensStore.getState().tokens,
    () => reportTokensStore.getState().tokens,
  )
}
