import { useEffect } from "react"

import {
  useResolvedTheme,
  useSettings,
} from "@/lib/settings-store"

/**
 * Apply theme + motion preferences to <html> and the browser theme-color.
 * Returns the resolved theme so toasts and other portals can follow it.
 */
export function useApplyAppearance(): "dark" | "light" {
  const resolved = useResolvedTheme()
  const { reducedMotion } = useSettings()

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = resolved
    root.classList.toggle("dark", resolved === "dark")
    root.dataset.reduceMotion = reducedMotion ? "true" : "false"
    document.documentElement.style.colorScheme = resolved

    const themeColor = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    )
    if (themeColor) {
      themeColor.content = resolved === "dark" ? "#07111F" : "#F2F6FB"
    }
  }, [resolved, reducedMotion])

  return resolved
}
