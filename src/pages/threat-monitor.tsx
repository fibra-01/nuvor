import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
} from "react"
import {
  Activity,
  ChevronRight,
  CircleSlash2,
  Clock3,
  Database,
  Globe2,
  Info,
  Link2,
  Lock,
  MessageSquareWarning,
  Radar,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Users,
} from "lucide-react"
import { Link } from "react-router"

import { EmptyPanel } from "@/components/nuvor/empty-panel"
import { PageHeader } from "@/components/nuvor/page-header"
import { Panel, PanelHeader } from "@/components/nuvor/panel"
import { RiskBadge } from "@/components/nuvor/risk"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useHealth } from "@/hooks/use-health"
import {
  ApiError,
  getReports,
  type ReportsListResponse,
} from "@/lib/api-client"
import { formatDateTime, formatNumber, relativeTime } from "@/lib/format"
import {
  mergeHistoryEntries,
  useHistory,
  type HistoryEntry,
} from "@/lib/history-store"
import { REPORT_STATUS_META } from "@/lib/report-meta"
import { useSettings } from "@/lib/settings-store"
import { cn } from "@/lib/utils"

type SourceTone = "online" | "disabled" | "not_connected" | "offline" | "checking"

const SOURCE_TONES: Record<
  SourceTone,
  { pill: string; dot: string; icon: string }
> = {
  online: {
    pill: "border-risk-low/30 bg-risk-low/10 text-risk-low",
    dot: "bg-risk-low",
    icon: "border-risk-low/25 bg-risk-low/10 text-risk-low",
  },
  disabled: {
    pill: "border-risk-suspicious/30 bg-risk-suspicious/10 text-risk-suspicious",
    dot: "bg-risk-suspicious",
    icon: "border-border bg-muted/40 text-muted-foreground",
  },
  not_connected: {
    pill: "border-border bg-muted/40 text-muted-foreground",
    dot: "bg-muted-foreground",
    icon: "border-border bg-muted/40 text-muted-foreground",
  },
  offline: {
    pill: "border-risk-high/30 bg-risk-high/10 text-risk-high",
    dot: "bg-risk-high",
    icon: "border-risk-high/25 bg-risk-high/10 text-risk-high",
  },
  checking: {
    pill: "border-risk-suspicious/30 bg-risk-suspicious/10 text-risk-suspicious",
    dot: "bg-risk-suspicious",
    icon: "border-border bg-muted/40 text-muted-foreground",
  },
}

type SignalSource = {
  id: string
  name: string
  tag: string
  description: string
  detail: string
  statusLabel: string
  tone: SourceTone
  icon: ComponentType<{ className?: string }>
}

type CoverageRow = {
  capability: string
  state: "active" | "conditional" | "unavailable" | "by_design"
  note: string
}

function entryLink(entry: HistoryEntry): string {
  return entry.kind === "url"
    ? `/linkguard?scan=${encodeURIComponent(entry.id)}`
    : `/messageguard?scan=${encodeURIComponent(entry.id)}`
}

function entryLabel(entry: HistoryEntry, showExcerpt: boolean): string {
  if (entry.kind === "url") return entry.result.hostname
  return showExcerpt ? entry.excerpt : "Message excerpt hidden in settings"
}

function SourceCard({ source }: { source: SignalSource }) {
  const tone = SOURCE_TONES[source.tone]
  const Icon = source.icon
  return (
    <div className="panel relative flex flex-col overflow-hidden p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-xl border",
            tone.icon,
          )}
        >
          <Icon className="size-4" />
        </span>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
            tone.pill,
          )}
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              tone.dot,
              source.tone === "online" && "pulse-soft",
            )}
            aria-hidden="true"
          />
          {source.statusLabel}
        </span>
      </div>
      <div className="mt-3.5 flex-1">
        <p className="micro-label">{source.tag}</p>
        <h3 className="mt-1 text-sm font-semibold tracking-tight sm:text-[0.95rem]">
          {source.name}
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          {source.description}
        </p>
      </div>
      <p className="mt-3.5 border-t border-border/60 pt-3 font-mono text-[10px] leading-relaxed break-words text-muted-foreground">
        {source.detail}
      </p>
    </div>
  )
}

type QueueState =
  | { status: "loading" }
  | { status: "ready"; data: ReportsListResponse }
  | { status: "error"; error: string }

export function ThreatMonitorPage() {
  const health = useHealth()
  const history = useHistory()
  const { showMessageExcerpt } = useSettings()
  const [queue, setQueue] = useState<QueueState>({ status: "loading" })
  const [refreshing, setRefreshing] = useState(false)

  const loadQueue = useCallback(async () => {
    try {
      const data = await getReports()
      setQueue({ status: "ready", data })
    } catch (cause) {
      setQueue({
        status: "error",
        error:
          cause instanceof ApiError
            ? cause.message
            : "Community reports could not be loaded.",
      })
    }
  }, [])

  useEffect(() => {
    void loadQueue()
  }, [loadQueue])

  const handleRefresh = async () => {
    if (refreshing) return
    setRefreshing(true)
    setQueue({ status: "loading" })
    await Promise.allSettled([loadQueue(), health.refresh()])
    setRefreshing(false)
  }

  const isOnline = health.status === "online"
  const isChecking = health.status === "checking"
  const features = health.data?.features
  const ai = features?.aiExplanation
  const moderationConfigured = Boolean(health.data?.moderation?.configured)
  const threatIntelConnected = Boolean(features?.threatIntelligence?.connected)

  const apiDetail = isOnline
    ? `${health.data?.service ?? "NUVOR API"}${health.data?.version ? ` v${health.data.version}` : ""} · checked ${health.lastCheckedAt ? formatDateTime(health.lastCheckedAt) : "just now"}`
    : isChecking
      ? "Contacting the NUVOR API…"
      : (health.error ?? "The NUVOR API is unavailable.")

  const apiTone: SourceTone = isOnline ? "online" : isChecking ? "checking" : "offline"
  const apiLabel = isOnline ? "Active" : isChecking ? "Checking" : "Offline"

  const sources: SignalSource[] = [
    {
      id: "url-heuristics",
      name: "URL heuristics",
      tag: "LinkGuard · Detection",
      description:
        "Deterministic rules inspect URL structure, scheme, hostname patterns and risky keywords. Submitted links are never opened.",
      detail: isOnline
        ? `Method: ${features?.urlScan?.method ?? "heuristic"} · runs on the API · on demand`
        : apiDetail,
      statusLabel: apiLabel,
      tone: apiTone,
      icon: Link2,
    },
    {
      id: "message-heuristics",
      name: "Message pattern rules",
      tag: "MessageGuard · Detection",
      description:
        "Local rules match pressure, secrecy, impersonation, payment, credential and link patterns in pasted text. No AI is contacted.",
      detail: isOnline
        ? `Method: ${features?.messageScan?.method ?? "heuristic"} · links checked structurally, never opened`
        : apiDetail,
      statusLabel: apiLabel,
      tone: apiTone,
      icon: MessageSquareWarning,
    },
    {
      id: "system-dns",
      name: "System DNS resolver",
      tag: "Domain Intel · Enrichment",
      description:
        "Queries the server's resolver for A, AAAA, CNAME, MX, NS and TXT records on demand. No WHOIS or registration lookup.",
      detail: isOnline
        ? `Method: ${features?.domainLookup?.method ?? "dns"} · on demand`
        : apiDetail,
      statusLabel: apiLabel,
      tone: apiTone,
      icon: Globe2,
    },
    {
      id: "ai-explanations",
      name: "AI explanations",
      tag: "Explanatory text · Not detection",
      description:
        "Optional provider-generated text explaining URL indicators. It does not check reputation or decide whether a site is safe.",
      detail: isChecking
        ? "Checking server configuration…"
        : !isOnline
          ? apiDetail
          : ai?.enabled
            ? `${ai.provider} · ${ai.model ?? "model not configured"} · URL scans only`
            : "Disabled by server configuration. No AI provider is called.",
      statusLabel: isChecking
        ? "Checking"
        : !isOnline
          ? "Unavailable"
          : ai?.enabled
            ? "Enabled"
            : "Disabled",
      tone: isChecking
        ? "checking"
        : !isOnline
          ? "offline"
          : ai?.enabled
            ? "online"
            : "disabled",
      icon: Sparkles,
    },
    {
      id: "community-reports",
      name: "Community reports",
      tag: "Human-submitted signals",
      description:
        "Public URL reports submitted by visitors and stored on this server's JSON store. Moderator review is optional.",
      detail: isOnline
        ? `Storage: ${features?.communityReports?.storage ?? "server-json"} · moderation ${moderationConfigured ? "configured" : "not configured"}`
        : isChecking
          ? "Checking server configuration…"
          : apiDetail,
      statusLabel: isChecking ? "Checking" : isOnline ? "Accepting reports" : "Offline",
      tone: apiTone,
      icon: Users,
    },
    {
      id: "ip-reputation",
      name: "AbuseIPDB IP reputation",
      tag: "Domain Intel · Optional enrichment",
      description:
        "When configured, checks up to two resolved public IP addresses on demand. This is not URL/domain reputation and does not provide continuous monitoring.",
      detail: threatIntelConnected
        ? `Provider: ${features?.threatIntelligence?.provider ?? "AbuseIPDB"} · public IP checks only`
        : "Not configured · no external IP reputation requests are made",
      statusLabel: threatIntelConnected ? "Configured" : "Not connected",
      tone: threatIntelConnected ? "online" : "not_connected",
      icon: Radar,
    },
  ]

  const coverage: CoverageRow[] = [
    {
      capability: "URL structure & domain heuristics",
      state: "active",
      note: "LinkGuard · deterministic, on demand",
    },
    {
      capability: "Message scam-pattern heuristics",
      state: "active",
      note: "MessageGuard · deterministic, on demand",
    },
    {
      capability: "DNS record lookup (A/AAAA/CNAME/MX/NS/TXT)",
      state: "active",
      note: "Domain Intel · server resolver",
    },
    {
      capability: "Community URL reports",
      state: "active",
      note: moderationConfigured
        ? "Server JSON store · moderator key configured"
        : "Server JSON store · moderation key not configured",
    },
    {
      capability: "AI explanation of URL indicators",
      state: ai?.enabled ? "active" : "unavailable",
      note: ai?.enabled
        ? `${ai.provider}${ai.model ? ` · ${ai.model}` : ""} · explanatory only`
        : "Disabled by server configuration",
    },
    {
      capability: "AbuseIPDB public-IP reputation checks",
      state: threatIntelConnected ? "conditional" : "unavailable",
      note: threatIntelConnected
        ? "Optional provider · up to two public IPs per domain lookup · not URL reputation"
        : "Requires a server-side API key · not enabled",
    },
    {
      capability: "Continuous threat feeds & automatic alerts",
      state: "unavailable",
      note: "No continuous IOC/blocklist feed or background alerting",
    },
    {
      capability: "WHOIS / RDAP registration & domain age",
      state: "unavailable",
      note: "No registration-data provider connected",
    },
    {
      capability: "IP geolocation, ASN & ownership",
      state: "unavailable",
      note: "No IP-intelligence provider connected",
    },
    {
      capability: "TLS certificate & page content inspection",
      state: "by_design",
      note: "NUVOR never connects to submitted websites",
    },
    {
      capability: "Continuous background monitoring",
      state: "by_design",
      note: "Analyses run only when you submit something",
    },
  ]

  const localEntries = useMemo(() => mergeHistoryEntries(history), [history])
  const highRisk = useMemo(
    () => localEntries.filter((entry) => entry.result.riskLevel === "high").slice(0, 5),
    [localEntries],
  )

  const coverageStyles: Record<
    CoverageRow["state"],
    { label: string; dot: string; text: string }
  > = {
    active: { label: "Active", dot: "bg-risk-low", text: "text-risk-low" },
    conditional: { label: "Conditional", dot: "bg-risk-suspicious", text: "text-risk-suspicious" },
    unavailable: { label: "Not connected", dot: "bg-muted-foreground/60", text: "text-muted-foreground" },
    by_design: { label: "Not performed", dot: "bg-primary/70", text: "text-primary" },
  }

  return (
    <>
      <PageHeader
        eyebrow="Threat Monitor · Signal sources"
        title="Signal status board"
        description="An honest view of which detection sources are active on this NUVOR deployment, which are not connected, and the real results waiting for attention. No live threat feed, fake alerts or invented intelligence are shown."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleRefresh()}
              disabled={refreshing}
            >
              <RefreshCw className={cn(refreshing && "animate-spin")} />
              {refreshing ? "Refreshing…" : "Refresh status"}
            </Button>
            <Button asChild>
              <Link to="/linkguard">
                <ShieldCheck />
                Run a scan
              </Link>
            </Button>
          </>
        }
      />

      {health.status === "offline" ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/[0.08] px-4 py-3.5"
        >
          <div className="flex items-start gap-2.5 text-xs leading-relaxed">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
            <div>
              <p className="font-medium text-foreground">The NUVOR API is unreachable</p>
              <p className="mt-0.5 text-muted-foreground">
                {health.error ?? "Scans and server-backed features are unavailable right now."}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void health.refresh()}
          >
            <RefreshCw />
            Retry
          </Button>
        </div>
      ) : null}

      <section aria-labelledby="signal-sources-heading" className="space-y-3.5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2
              id="signal-sources-heading"
              className="text-base font-semibold tracking-tight sm:text-lg"
            >
              Detection sources
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Live status from <span className="font-mono">/api/health</span> plus explicitly
              unavailable integrations.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
            <span
              className={cn(
                "size-1.5 rounded-full",
                isOnline ? "bg-risk-low" : isChecking ? "bg-risk-suspicious" : "bg-risk-high",
              )}
              aria-hidden="true"
            />
            API {isOnline ? "online" : isChecking ? "checking" : "offline"}
          </span>
        </div>
        <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {sources.map((source) => (
            <SourceCard key={source.id} source={source} />
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-12">
        <Panel className="lg:col-span-7">
          <PanelHeader
            icon={Activity}
            title="Your high-risk queue"
            meta={
              highRisk.length > 0
                ? `${highRisk.length} shown`
                : "No high-risk results"
            }
            description="High-risk heuristic results from your own locally stored analyses. This is your history, not a live feed."
            action={
              localEntries.length > 0 ? (
                <Button asChild variant="ghost" size="sm">
                  <Link to="/history">
                    Open history
                    <ChevronRight />
                  </Link>
                </Button>
              ) : null
            }
          />
          <div className="p-5">
            {highRisk.length > 0 ? (
              <ul className="space-y-2.5">
                {highRisk.map((entry) => (
                  <li key={entry.id}>
                    <Link
                      to={entryLink(entry)}
                      className="group inset-surface flex items-center gap-3 border-risk-high/20 px-3.5 py-3 transition-colors hover:border-risk-high/40 hover:bg-risk-high/[0.06]"
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-risk-high/25 bg-risk-high/10 text-risk-high">
                        <ShieldAlert className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-mono text-xs font-medium">
                          {entryLabel(entry, showMessageExcerpt)}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-muted-foreground">
                          {entry.kind === "url" ? "URL scan" : "Message scan"} · score{" "}
                          {entry.result.riskScore}/100 · {relativeTime(entry.createdAt)}
                        </span>
                      </span>
                      <RiskBadge
                        level={entry.result.riskLevel}
                        label={entry.result.riskLabel}
                        size="sm"
                      />
                      <ChevronRight
                        className="size-3.5 shrink-0 text-risk-high/70 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyPanel
                compact
                icon={ShieldCheck}
                title="No high-risk results in your history"
                description={
                  localEntries.length > 0
                    ? "None of the analyses stored in this browser are rated High risk. That reflects local heuristics only — external reputation was not checked."
                    : "Analyze a URL or message and any High-risk heuristic result will be listed here for follow-up."
                }
                action={
                  <Button asChild size="sm" variant="outline">
                    <Link to="/linkguard">
                      <Link2 />
                      Inspect a URL
                    </Link>
                  </Button>
                }
              />
            )}
          </div>
        </Panel>

        <Panel className="lg:col-span-5">
          <PanelHeader
            icon={Users}
            title="Community review queue"
            meta={
              queue.status === "ready"
                ? `${formatNumber(queue.data.summary.pending)} pending`
                : queue.status === "loading"
                  ? "Loading"
                  : "Error"
            }
            description="Real public URL reports saved on the server. Rejected reports are hidden publicly."
            action={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => void loadQueue()}
                disabled={queue.status === "loading"}
                aria-label="Reload community reports"
              >
                <RefreshCw className={cn(queue.status === "loading" && "animate-spin")} />
              </Button>
            }
          />
          <div className="p-5">
            {queue.status === "loading" ? (
              <div className="space-y-2.5">
                {[0, 1, 2].map((item) => (
                  <Skeleton key={item} className="h-[62px] rounded-xl" />
                ))}
              </div>
            ) : null}

            {queue.status === "error" ? (
              <div className="rounded-xl border border-destructive/25 bg-destructive/[0.07] px-3.5 py-3">
                <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                  <TriangleAlert
                    className="mt-0.5 size-3.5 shrink-0 text-destructive"
                    aria-hidden="true"
                  />
                  <span>
                    <span className="font-medium text-foreground">
                      Could not load the community queue.{" "}
                    </span>
                    {queue.error}
                  </span>
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  className="mt-2.5"
                  onClick={() => void loadQueue()}
                >
                  <RefreshCw />
                  Retry
                </Button>
              </div>
            ) : null}

            {queue.status === "ready" ? (
              queue.data.reports.length > 0 ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: "Total", value: queue.data.summary.total },
                      { label: "Pending", value: queue.data.summary.pending },
                      { label: "Verified", value: queue.data.summary.verified },
                    ].map((item) => (
                      <div key={item.label} className="inset-surface px-3 py-2">
                        <p className="micro-label">{item.label}</p>
                        <p className="tnum mt-1 text-lg font-semibold tracking-tight">
                          {formatNumber(item.value)}
                        </p>
                      </div>
                    ))}
                  </div>
                  <ul className="space-y-2">
                    {queue.data.reports.slice(0, 5).map((report) => {
                      const status = REPORT_STATUS_META[report.status]
                      return (
                        <li
                          key={report.id}
                          className="inset-surface flex items-center gap-3 px-3 py-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-mono text-xs font-medium break-all">
                              {report.hostname}
                            </p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {report.categoryLabel} ·{" "}
                              {report.confirmations === 1
                                ? "1 confirmation"
                                : `${report.confirmations} confirmations`}{" "}
                              · {relativeTime(report.updatedAt)}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap",
                              status.bg,
                              status.border,
                              status.text,
                            )}
                          >
                            <span className={cn("size-1.5 rounded-full", status.dot)} />
                            {report.statusLabel}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                      {moderationConfigured
                        ? "Moderator actions are available through the server API with the moderation key."
                        : "Moderator review requires MODERATION_KEY on the server."}
                    </p>
                    <Button asChild variant="ghost" size="xs">
                      <Link to="/community">
                        View all
                        <ChevronRight />
                      </Link>
                    </Button>
                  </div>
                </div>
              ) : (
                <EmptyPanel
                  compact
                  icon={Users}
                  title="No community reports yet"
                  description="Nothing has been reported to this server so far. Submitted public URLs will appear here with their review status."
                  action={
                    <Button asChild size="sm" variant="outline">
                      <Link to="/community">Open community reports</Link>
                    </Button>
                  }
                />
              )
            ) : null}
          </div>
        </Panel>
      </div>

      <Panel>
        <PanelHeader
          icon={ShieldCheck}
          title="Detection coverage"
          meta="What is and isn't checked"
          description="A full list of active, conditional and unavailable capabilities so expectations match reality."
        />
        <ul className="divide-y divide-border/50">
          {coverage.map((row) => {
            const style = coverageStyles[row.state]
            return (
              <li
                key={row.capability}
                className="flex flex-col gap-1.5 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  {row.state === "unavailable" ? (
                    <CircleSlash2
                      className="mt-0.5 size-3.5 shrink-0 text-muted-foreground/70"
                      aria-hidden="true"
                    />
                  ) : row.state === "by_design" ? (
                    <Lock
                      className="mt-0.5 size-3.5 shrink-0 text-primary/80"
                      aria-hidden="true"
                    />
                  ) : (
                    <Database
                      className="mt-0.5 size-3.5 shrink-0 text-risk-low"
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-medium tracking-tight">{row.capability}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{row.note}</p>
                  </div>
                </div>
                <span
                  className={cn(
                    "inline-flex w-fit shrink-0 items-center gap-1.5 font-mono text-[10px] font-medium tracking-wider uppercase",
                    style.text,
                  )}
                >
                  <span className={cn("size-1.5 rounded-full", style.dot)} aria-hidden="true" />
                  {style.label}
                </span>
              </li>
            )
          })}
        </ul>
        <div className="flex items-start gap-2.5 border-t border-border/60 bg-muted/20 px-5 py-3.5 text-[11px] leading-relaxed text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
          <p>
            Threat Monitor is a status board for this deployment, not a live intelligence feed.
            Nothing on this page simulates blocking, alerts or third-party telemetry.{" "}
            <Clock3 className="inline size-3 -translate-y-px" aria-hidden="true" /> Status polled
            from the API and refreshed when you return to this tab.
          </p>
        </div>
      </Panel>
    </>
  )
}
