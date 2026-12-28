import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"

import { ApiError, getHealth, type HealthResponse } from "@/lib/api-client"

export type HealthStatus = "checking" | "online" | "offline"

export type HealthState = {
  status: HealthStatus
  data: HealthResponse | null
  error: string | null
  lastCheckedAt: string | null
  refresh: () => Promise<void>
}

const HealthContext = createContext<HealthState | null>(null)

const POLL_INTERVAL_MS = 45_000
const FOCUS_REFRESH_AFTER_MS = 20_000

export function HealthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<HealthStatus>("checking")
  const [data, setData] = useState<HealthResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null)
  const inFlight = useRef(false)
  const lastCheckedRef = useRef(0)
  const mounted = useRef(true)

  const refresh = useCallback(async () => {
    if (inFlight.current) return
    inFlight.current = true
    try {
      const result = await getHealth()
      if (!mounted.current) return
      setData(result)
      setError(null)
      setStatus("online")
    } catch (cause) {
      if (!mounted.current) return
      setData(null)
      setError(
        cause instanceof ApiError
          ? cause.message
          : "NUVOR API is unavailable. Check your connection and try again.",
      )
      setStatus("offline")
    } finally {
      inFlight.current = false
      lastCheckedRef.current = Date.now()
      if (mounted.current) setLastCheckedAt(new Date().toISOString())
    }
  }, [])

  useEffect(() => {
    mounted.current = true
    void refresh()

    const timer = window.setInterval(() => {
      void refresh()
    }, POLL_INTERVAL_MS)

    const onFocus = () => {
      if (Date.now() - lastCheckedRef.current > FOCUS_REFRESH_AFTER_MS) {
        void refresh()
      }
    }
    const onOnline = () => {
      void refresh()
    }

    window.addEventListener("focus", onFocus)
    window.addEventListener("online", onOnline)
    return () => {
      mounted.current = false
      window.clearInterval(timer)
      window.removeEventListener("focus", onFocus)
      window.removeEventListener("online", onOnline)
    }
  }, [refresh])

  const value = useMemo<HealthState>(
    () => ({ status, data, error, lastCheckedAt, refresh }),
    [status, data, error, lastCheckedAt, refresh],
  )

  return <HealthContext.Provider value={value}>{children}</HealthContext.Provider>
}

export function useHealth(): HealthState {
  const context = useContext(HealthContext)
  if (!context) {
    throw new Error("useHealth must be used inside HealthProvider")
  }
  return context
}
