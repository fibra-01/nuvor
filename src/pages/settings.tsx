import { useMemo, useState } from "react"
import {
  Database,
  Download,
  Globe2,
  HardDrive,
  Info,
  KeyRound,
  Link2,
  Lock,
  MessageSquareWarning,
  Monitor,
  Moon,
  Palette,
  Radar,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  TriangleAlert,
  Users,
} from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/nuvor/page-header"
import { Panel, PanelHeader } from "@/components/nuvor/panel"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { useHealth } from "@/hooks/use-health"
import { formatBytes, formatDateTime, formatNumber, formatTime } from "@/lib/format"
import {
  clearHistory,
  computeHistoryStats,
  useHistory,
} from "@/lib/history-store"
import {
  setReducedMotion,
  setShowMessageExcerpt,
  setTheme,
  useResolvedTheme,
  useSettings,
  type ThemePreference,
} from "@/lib/settings-store"
import {
  clearReportTokens,
  useReportTokens,
} from "@/lib/reports-store"
import { cn } from "@/lib/utils"

const THEME_OPTIONS: Array<{
  value: ThemePreference
  label: string
  description: string
  icon: React.ComponentType<{ className?: string }>
}> = [
  {
    value: "dark",
    label: "Midnight",
    description: "Deep navy surfaces with cyan signal accents.",
    icon: Moon,
  },
  {
    value: "light",
    label: "Daylight",
    description: "Bright surfaces for well-lit environments.",
    icon: Sun,
  },
  {
    value: "system",
    label: "System",
    description: "Follow this device's appearance setting.",
    icon: Monitor,
  },
]

const STORAGE_LABELS: Record<string, string> = {
  "nuvor.history.v1": "Scan history",
  "nuvor.settings.v1": "Preferences",
  "nuvor.report-tokens.v1": "Report ownership tokens",
}

const FEATURE_LABEL: Record<string, string> = {
  health: "Health checks",
  scan: "URL scans",
  messageScan: "Message scans",
  domain: "Domain lookups",
  reports: "Community reports",
  explain: "AI explanations",
}

const RATE_LIMIT_ORDER = [
  "health",
  "scan",
  "messageScan",
  "domain",
  "reports",
  "explain",
] as const

function byteSize(value: string): number {
  try {
    return new Blob([value]).size
  } catch {
    return value.length * 2
  }
}

function readStorageUsage(): Array<{ key: string; label: string; bytes: number }> {
  const rows: Array<{ key: string; label: string; bytes: number }> = []
  try {
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index)
      if (!key || !key.startsWith("nuvor.")) continue
      const value = window.localStorage.getItem(key) ?? ""
      rows.push({
        key,
        label: STORAGE_LABELS[key] ?? key,
        bytes: byteSize(key) + byteSize(value),
      })
    }
  } catch {
    return []
  }
  return rows.sort((left, right) => right.bytes - left.bytes)
}

function formatWindow(ms: number | undefined): string {
  if (!ms || ms <= 0) return "window"
  if (ms % 60_000 === 0) {
    const minutes = ms / 60_000
    return `${formatNumber(minutes)} min`
  }
  if (ms % 1000 === 0) return `${formatNumber(ms / 1000)} sec`
  return `${formatNumber(ms)} ms`
}

function downloadLocalFile(filename: string, content: string) {
  const blob = new Blob([content], { type: "application/json" })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function ToggleRow({
  id,
  title,
  description,
  checked,
  onCheckedChange,
}: {
  id: string
  title: string
  description: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className="cursor-pointer text-sm font-medium tracking-tight">
          {title}
        </label>
        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        aria-label={title}
      />
    </div>
  )
}

function StatusDot({ tone }: { tone: "ok" | "muted" | "warn" | "off" }) {
  const classes = {
    ok: "bg-risk-low shadow-[0_0_8px_var(--risk-low)]",
    warn: "bg-risk-suspicious",
    off: "bg-risk-high",
    muted: "bg-muted-foreground/50",
  }
  return <span className={cn("size-1.5 rounded-full", classes[tone])} aria-hidden="true" />
}

export function SettingsPage() {
  const settings = useSettings()
  const resolvedTheme = useResolvedTheme()
  const history = useHistory()
  const tokens = useReportTokens()
  const health = useHealth()
  const [refreshing, setRefreshing] = useState(false)
  const [clearHistoryOpen, setClearHistoryOpen] = useState(false)
  const [clearTokensOpen, setClearTokensOpen] = useState(false)

  const stats = useMemo(() => computeHistoryStats(history), [history])
  const usage = useMemo(
    () => readStorageUsage(),
    // Recompute whenever any browser-stored slice changes.
    [history, settings, tokens],
  )
  const usageByKey = useMemo(
    () => new Map(usage.map((row) => [row.key, row.bytes])),
    [usage],
  )
  const totalBytes = usage.reduce((sum, row) => sum + row.bytes, 0)

  const handleRefresh = async () => {
    if (refreshing) return
    setRefreshing(true)
    await health.refresh()
    setRefreshing(false)
  }

  const handleExport = () => {
    const exportedHistory = settings.showMessageExcerpt
      ? history
      : {
          ...history,
          messageScans: history.messageScans.map((entry) => ({
            ...entry,
            excerpt: "[redacted by privacy setting]",
            excerptRedacted: true,
          })),
        }

    const content = JSON.stringify(
      {
        format: "nuvor-local-export",
        version: 1,
        exportedAt: new Date().toISOString(),
        note: "Exported from this browser. Contains preferences and scan history only. Report ownership tokens are deliberately excluded.",
        settings,
        history: exportedHistory,
      },
      null,
      2,
    )
    downloadLocalFile(
      `nuvor-local-data-${new Date().toISOString().slice(0, 10)}.json`,
      content,
    )
    toast.success("Local data exported", {
      description: settings.showMessageExcerpt
        ? "Preferences and scan history were saved as JSON."
        : "Message excerpts were redacted because of your privacy setting.",
    })
  }

  const handleResetPreferences = () => {
    setTheme("dark")
    setReducedMotion(false)
    setShowMessageExcerpt(true)
    toast.success("Preferences reset to defaults")
  }

  const handleClearHistory = () => {
    clearHistory()
    setClearHistoryOpen(false)
    toast.success("Scan history cleared from this browser")
  }

  const handleClearTokens = () => {
    clearReportTokens()
    setClearTokensOpen(false)
    toast.success("Report ownership tokens removed from this browser")
  }

  const isOnline = health.status === "online"
  const isChecking = health.status === "checking"
  const data = health.data
  const features = data?.features
  const ai = features?.aiExplanation
  const rateLimits = data?.rateLimits
  const windowLabel = formatWindow(rateLimits?.windowMs)
  const endpoint =
    import.meta.env.VITE_API_BASE_URL?.trim() ||
    `${window.location.origin}/api`

  const featureRows: Array<{
    label: string
    value: string
    detail: string
    tone: "ok" | "muted" | "warn" | "off"
    icon: React.ComponentType<{ className?: string }>
  }> = [
    {
      label: "URL scanning",
      value: features?.urlScan?.available ? "Available" : "Unavailable",
      detail: `Method: ${features?.urlScan?.method ?? "heuristic"} · LinkGuard`,
      tone: features?.urlScan?.available ? "ok" : "off",
      icon: Link2,
    },
    {
      label: "Message analysis",
      value: features?.messageScan?.available ? "Available" : "Unavailable",
      detail: `Method: ${features?.messageScan?.method ?? "heuristic"} · MessageGuard`,
      tone: features?.messageScan?.available ? "ok" : "off",
      icon: MessageSquareWarning,
    },
    {
      label: "Domain lookup",
      value: features?.domainLookup?.available ? "Available" : "Unavailable",
      detail: `Method: ${features?.domainLookup?.method ?? "dns"} · DNS records only`,
      tone: features?.domainLookup?.available ? "ok" : "off",
      icon: Globe2,
    },
    {
      label: "Community reports",
      value: features?.communityReports?.available ? "Available" : "Unavailable",
      detail: `Storage: ${features?.communityReports?.storage ?? "server-json"} · moderation ${data?.moderation?.configured ? "configured" : "not configured"}`,
      tone: features?.communityReports?.available ? "ok" : "off",
      icon: Users,
    },
    {
      label: "AI explanations",
      value: ai?.enabled ? "Enabled" : "Disabled",
      detail: ai?.enabled
        ? `${ai.provider} · ${ai.model ?? "model not configured"} · explanatory text only`
        : ai?.configured
          ? "Provider key configured but AI explanations are switched off on the server."
          : "Switch off on the server and no provider key configured.",
      tone: ai?.enabled ? "ok" : ai?.configured ? "warn" : "muted",
      icon: Sparkles,
    },
    {
      label: "Threat intelligence feeds",
      value: features?.threatIntelligence?.connected ? "Connected" : "Not connected",
      detail: features?.threatIntelligence?.connected
        ? `Provider: ${features.threatIntelligence.provider ?? "unknown"}`
        : "No external feed is configured. No automatic alerts are sent.",
      tone: features?.threatIntelligence?.connected ? "ok" : "muted",
      icon: Radar,
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Settings · Preferences & local data"
        title="Settings"
        description="Choose how NUVOR looks, control what is shown from your local history, manage data stored in this browser, and inspect the live server configuration. No API keys or secrets are ever sent to this page."
        actions={
          <Button
            type="button"
            variant="outline"
            onClick={handleResetPreferences}
            disabled={
              settings.theme === "dark" &&
              !settings.reducedMotion &&
              settings.showMessageExcerpt
            }
          >
            <RotateCcw />
            Reset preferences
          </Button>
        }
      />

      <Panel>
        <PanelHeader
          icon={Palette}
          title="Appearance"
          meta={`Showing ${resolvedTheme === "dark" ? "Midnight" : "Daylight"}`}
          description="Theme and motion preferences are saved in this browser and applied before the page renders."
        />
        <div className="space-y-5 p-5">
          <div>
            <p className="text-sm font-medium tracking-tight" id="theme-label">
              Theme
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Both themes use the same semantic tokens across every console page.
            </p>
            <div
              role="radiogroup"
              aria-labelledby="theme-label"
              className="mt-3.5 grid gap-3 sm:grid-cols-3"
            >
              {THEME_OPTIONS.map((option) => {
                const Icon = option.icon
                const selected = settings.theme === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setTheme(option.value)}
                    className={cn(
                      "group flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                      selected
                        ? "border-primary/45 bg-primary/[0.08] shadow-[0_0_26px_-14px_var(--primary)]"
                        : "border-border/80 bg-background/35 hover:border-primary/25 hover:bg-muted/30",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-lg border transition-colors",
                        selected
                          ? "border-primary/30 bg-primary/15 text-primary"
                          : "border-border/70 bg-muted/40 text-muted-foreground group-hover:text-foreground",
                      )}
                    >
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2">
                        <span
                          className={cn(
                            "text-sm font-semibold tracking-tight",
                            selected && "text-primary",
                          )}
                        >
                          {option.label}
                        </span>
                        {selected ? (
                          <span className="rounded-full border border-primary/30 bg-primary/10 px-1.5 py-0.5 font-mono text-[9px] tracking-wider text-primary uppercase">
                            Active
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-1 block text-[11px] leading-relaxed text-muted-foreground">
                        {option.description}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
            {settings.theme === "system" ? (
              <p className="mt-2.5 text-[11px] text-muted-foreground">
                System preference is currently{" "}
                <span className="font-medium text-foreground">
                  {resolvedTheme === "dark" ? "dark" : "light"}
                </span>
                . Changes from your operating system apply live.
              </p>
            ) : null}
          </div>

          <div className="h-px bg-border/60" aria-hidden="true" />

          <ToggleRow
            id="settings-reduced-motion"
            title="Reduce motion"
            description="Removes entrance animations and shortens transitions, including chart bar animations. Useful for motion sensitivity or slower devices."
            checked={settings.reducedMotion}
            onCheckedChange={(checked) => setReducedMotion(checked)}
          />
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-12">
        <Panel className="lg:col-span-7">
          <PanelHeader
            icon={HardDrive}
            title="Privacy & local data"
            meta={formatBytes(totalBytes)}
            description="Scan history, preferences and report ownership tokens are stored only in this browser."
          />
          <div className="space-y-5 p-5">
            <ToggleRow
              id="settings-message-excerpt"
              title="Show message excerpts in history views"
              description="When off, excerpts are hidden in Scan History, Dashboard, Threat Monitor, search and exports. Stored excerpts are not deleted until you clear history, and the full message text was never stored."
              checked={settings.showMessageExcerpt}
              onCheckedChange={(checked) => setShowMessageExcerpt(checked)}
            />

            <div className="h-px bg-border/60" aria-hidden="true" />

            <div>
              <p className="flex items-center gap-2 text-sm font-medium tracking-tight">
                <Database className="size-3.5 text-primary" aria-hidden="true" />
                Browser storage
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Approximate sizes of the keys NUVOR keeps in this browser&rsquo;s local
                storage.
              </p>
              <dl className="mt-3.5 overflow-hidden rounded-xl border border-border/70">
                {[
                  {
                    key: "nuvor.history.v1",
                    label: "Scan history",
                    detail: `${formatNumber(stats.urlCount)} URL · ${formatNumber(stats.messageCount)} message analyses`,
                  },
                  {
                    key: "nuvor.settings.v1",
                    label: "Preferences",
                    detail: `Theme ${settings.theme} · motion ${settings.reducedMotion ? "reduced" : "full"} · excerpts ${settings.showMessageExcerpt ? "shown" : "hidden"}`,
                  },
                  {
                    key: "nuvor.report-tokens.v1",
                    label: "Report ownership tokens",
                    detail: tokens.length === 0 ? "None saved" : `${formatNumber(tokens.length)} saved (hashed on the server)`,
                  },
                ].map((row, index) => (
                  <div
                    key={row.key}
                    className={cn(
                      "flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5",
                      index > 0 && "border-t border-border/60",
                    )}
                  >
                    <div className="min-w-0">
                      <dt className="text-xs font-medium">{row.label}</dt>
                      <dd className="mt-0.5 text-[11px] text-muted-foreground">
                        {row.detail}
                      </dd>
                    </div>
                    <dd className="tnum font-mono text-xs text-muted-foreground">
                      {formatBytes(usageByKey.get(row.key) ?? 0)}
                    </dd>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-2 border-t border-border/60 bg-muted/30 px-3.5 py-2.5">
                  <dt className="text-xs font-semibold">Total local storage</dt>
                  <dd className="tnum font-mono text-xs font-semibold">
                    {formatBytes(totalBytes)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={handleExport}>
                  <Download />
                  Export local data
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => setClearHistoryOpen(true)}
                  disabled={stats.total === 0}
                >
                  <Trash2 />
                  Clear scan history
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setClearTokensOpen(true)}
                  disabled={tokens.length === 0}
                >
                  <KeyRound />
                  Clear report tokens
                </Button>
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Export downloads preferences and history as JSON. Report ownership
                tokens are deliberately excluded from the export. Clearing tokens makes
                private reports unclaimable from this browser but does not delete them
                from the server.
              </p>
            </div>
          </div>
        </Panel>

        <Panel className="lg:col-span-5">
          <PanelHeader
            icon={Lock}
            title="What stays private"
            meta="Local-first"
            description="A quick reference for how NUVOR handles your data."
          />
          <ul className="space-y-4 p-5">
            {[
              {
                icon: Link2,
                title: "Submitted URLs",
                text: "Analyzed on the NUVOR API by heuristics. Never opened, fetched or followed. Full URLs reported to the community stay private to their owner.",
              },
              {
                icon: MessageSquareWarning,
                title: "Pasted messages",
                text: "Analyzed in memory by the API and never saved on the server. Only a short excerpt is kept in this browser's history, which you can hide or clear.",
              },
              {
                icon: KeyRound,
                title: "Server secrets",
                text: "The Nebius API key and optional moderation key stay on the server. The browser receives only feature availability and status.",
              },
              {
                icon: ShieldCheck,
                title: "No third-party analytics",
                text: "There are no tracking pixels, session replay scripts or advertising integrations in this console.",
              },
            ].map((item) => {
              const Icon = item.icon
              return (
                <li key={item.title} className="flex items-start gap-3">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40 text-primary">
                    <Icon className="size-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold tracking-tight sm:text-sm">
                      {item.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {item.text}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        </Panel>
      </div>

      <Panel>
        <PanelHeader
          icon={Server}
          title="API & server status"
          meta={
            isOnline
              ? `Online${data?.version ? ` · v${data.version}` : ""}`
              : isChecking
                ? "Checking…"
                : "Offline"
          }
          description="Live configuration reported by /api/health. No secrets or provider keys are included."
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleRefresh()}
              disabled={refreshing}
            >
              <RefreshCw className={cn(refreshing && "animate-spin")} />
              {refreshing ? "Checking…" : "Check again"}
            </Button>
          }
        />
        <div className="space-y-5 p-5">
          {health.status === "offline" ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/[0.08] px-4 py-3.5"
            >
              <div className="flex items-start gap-2.5 text-xs leading-relaxed">
                <TriangleAlert
                  className="mt-0.5 size-4 shrink-0 text-destructive"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium text-foreground">NUVOR API is unreachable</p>
                  <p className="mt-0.5 text-muted-foreground">
                    {health.error ?? "Check that the API server is running and reachable."}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleRefresh()}
                disabled={refreshing}
              >
                <RefreshCw className={cn(refreshing && "animate-spin")} />
                Retry
              </Button>
            </div>
          ) : null}

          {isChecking && !data ? (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[0, 1, 2, 3].map((item) => (
                  <Skeleton key={item} className="h-[72px] rounded-xl" />
                ))}
              </div>
              <Skeleton className="h-20 rounded-xl" />
            </div>
          ) : null}

          {data ? (
            <>
              <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  {
                    label: "Connection",
                    value: isOnline ? "Online" : "Offline",
                  },
                  {
                    label: "Service",
                    value: `${data.service}${data.version ? ` v${data.version}` : ""}`,
                  },
                  {
                    label: "Environment",
                    value: data.environment ?? "Not reported",
                  },
                  {
                    label: "Last checked",
                    value: health.lastCheckedAt
                      ? formatTime(health.lastCheckedAt)
                      : "—",
                  },
                ].map((fact) => (
                  <div key={fact.label} className="inset-surface px-3.5 py-3">
                    <dt className="micro-label">{fact.label}</dt>
                    <dd className="mt-1.5 text-sm font-semibold tracking-tight break-words">
                      {fact.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-muted/20 px-3.5 py-2.5 text-[11px] text-muted-foreground">
                <span className="inline-flex min-w-0 items-center gap-2">
                  <Server className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                  API base:
                  <span className="truncate font-mono text-foreground/85">
                    {endpoint}
                  </span>
                </span>
                <span>Checked {formatDateTime(data.timestamp)}</span>
              </div>

              <div className="grid gap-4 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <p className="micro-label mb-2.5">Server features</p>
                  <ul className="overflow-hidden rounded-xl border border-border/70">
                    {featureRows.map((row, index) => {
                      const Icon = row.icon
                      return (
                        <li
                          key={row.label}
                          className={cn(
                            "flex items-start justify-between gap-3 px-3.5 py-3",
                            index > 0 && "border-t border-border/60",
                          )}
                        >
                          <div className="flex min-w-0 items-start gap-2.5">
                            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border border-border/70 bg-muted/40 text-muted-foreground">
                              <Icon className="size-3.5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-medium tracking-tight sm:text-[0.8rem]">
                                {row.label}
                              </p>
                              <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                                {row.detail}
                              </p>
                            </div>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border/70 bg-background/40 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap">
                            <StatusDot tone={row.tone} />
                            {row.value}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                </div>

                <div className="space-y-4 lg:col-span-5">
                  <div>
                    <p className="micro-label mb-2.5">
                      Rate limits · per IP · {windowLabel} window
                    </p>
                    <ul className="grid grid-cols-2 gap-2">
                      {RATE_LIMIT_ORDER.map((key) => {
                        const value = rateLimits?.[key]
                        return (
                          <li key={key} className="inset-surface px-3 py-2.5">
                            <p className="text-[11px] leading-tight text-muted-foreground">
                              {FEATURE_LABEL[key] ?? key}
                            </p>
                            <p className="tnum mt-1 font-mono text-sm font-semibold">
                              {typeof value === "number"
                                ? formatNumber(value)
                                : "—"}
                            </p>
                          </li>
                        )
                      })}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-border/70 bg-muted/20 px-3.5 py-3">
                    <p className="flex items-center gap-1.5 text-xs font-medium">
                      <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
                      Report moderation
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                      {data.moderation?.configured
                        ? "A moderation key is configured on the server. Moderators can verify or reject reports through the API."
                        : "No moderation key is configured. New reports stay pending until a moderator key is set on the server."}
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </div>

        <div className="flex flex-wrap items-start gap-2.5 border-t border-border/60 bg-muted/15 px-5 py-3.5 text-[11px] leading-relaxed text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
          <p>
            AI explanations are optional and disabled by default. When enabled, only the
            URL hostname, protocol, matched indicator summaries and assessment are sent to
            the configured provider through the server — never your messages, history or
            full browsing data.
          </p>
        </div>
      </Panel>

      <div className="panel flex flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
            <ShieldCheck className="size-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold tracking-tight">NUVOR Security Console</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
              Evidence-based heuristics. A low risk score is never a guarantee that a site or
              message is safe.
            </p>
          </div>
        </div>
        <span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
          {data ? `${data.service} ${data.version ?? ""}`.trim() : "v1.0"}
        </span>
      </div>

      <AlertDialog open={clearHistoryOpen} onOpenChange={setClearHistoryOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear all scan history?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes {formatNumber(stats.total)} saved analyses (
              {formatNumber(stats.urlCount)} URL, {formatNumber(stats.messageCount)}{" "}
              message) from this browser. Preferences and report ownership tokens are
              not affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleClearHistory}>
              <Trash2 />
              Clear history
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={clearTokensOpen} onOpenChange={setClearTokensOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove saved report tokens?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes {formatNumber(tokens.length)} ownership token
              {tokens.length === 1 ? "" : "s"} from this browser. You will lose access to
              the private details of those reports here. The public reports remain on the
              server.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleClearTokens}>
              <KeyRound />
              Remove tokens
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
