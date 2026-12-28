import { useSyncExternalStore } from "react"

import { createPersistentStore } from "@/lib/persistent-store"

export type ThemePreference = "dark" | "light" | "system"

export type SettingsState = {
  version: 1
  theme: ThemePreference
  reducedMotion: boolean
  showMessageExcerpt: boolean
}

export const SETTINGS_STORAGE_KEY = "nuvor.settings.v1"

const DEFAULT_SETTINGS: SettingsState = {
  version: 1,
  theme: "dark",
  reducedMotion: false,
  showMessageExcerpt: true,
}

function isSettingsState(value: unknown): value is SettingsState {
  if (typeof value !== "object" || value === null) return false
  const record = value as Record<string, unknown>
  return (
    record.version === 1 &&
    (record.theme === "dark" ||
      record.theme === "light" ||
      record.theme === "system") &&
    typeof record.reducedMotion === "boolean" &&
    typeof record.showMessageExcerpt === "boolean"
  )
}

export const settingsStore = createPersistentStore<SettingsState>(
  SETTINGS_STORAGE_KEY,
  DEFAULT_SETTINGS,
  { validate: isSettingsState },
)

export function useSettings(): SettingsState {
  return useSyncExternalStore(
    settingsStore.subscribe,
    settingsStore.getState,
    settingsStore.getState,
  )
}

export function setTheme(theme: ThemePreference): void {
  settingsStore.setState((previous) => ({ ...previous, theme }))
}

export function setReducedMotion(reducedMotion: boolean): void {
  settingsStore.setState((previous) => ({ ...previous, reducedMotion }))
}

export function setShowMessageExcerpt(showMessageExcerpt: boolean): void {
  settingsStore.setState((previous) => ({ ...previous, showMessageExcerpt }))
}

export function resetSettings(): void {
  settingsStore.setState(DEFAULT_SETTINGS)
}

const SYSTEM_DARK_QUERY = "(prefers-color-scheme: dark)"

export function getSystemPrefersDark(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return true
  return window.matchMedia(SYSTEM_DARK_QUERY).matches
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): "dark" | "light" {
  if (preference === "system") return systemPrefersDark ? "dark" : "light"
  return preference
}

/** Subscribe to the OS colour-scheme change so "system" updates live. */
export function subscribeSystemTheme(listener: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {}
  const media = window.matchMedia(SYSTEM_DARK_QUERY)
  media.addEventListener("change", listener)
  return () => media.removeEventListener("change", listener)
}

export function useResolvedTheme(): "dark" | "light" {
  const { theme } = useSettings()
  const systemDark = useSyncExternalStore(
    subscribeSystemTheme,
    getSystemPrefersDark,
    () => true,
  )
  return resolveTheme(theme, systemDark)
}
