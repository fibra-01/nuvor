import { useCallback, useEffect, useMemo, useState } from "react"
import {
  Activity,
  ArrowUpRight,
  ChevronRight,
  Clock3,
  Link2,
  Loader2,
  MessageSquareWarning,
  PieChart,
  Radar,
  RefreshCw,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
  Users,
} from "lucide-react"
import { Link } from "react-router"

import { ActivityChart, RiskDonut } from "@/components/nuvor/charts"
import { EmptyPanel } from "@/components/nuvor/empty-panel"
import { PageHeader } from "@/components/nuvor/page-header"
import { Panel, PanelHeader } from "@/components/nuvor/panel"
import { RiskBadge } from "@/components/nuvor/risk"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  ApiError,
  getReports,
  type ReportsListResponse,
} from "@/lib/api-client"
import { formatNumber, relativeTime } from "@/lib/format"
import {
  computeDailyActivity,
  computeHistoryStats,
  computeRiskCounts,
  mergeHistoryEntries,
  useHistory,
  type HistoryEntry,
} from "@/lib/history-store"
import { REPORT_STATUS_META } from "@/lib/report-meta"
import { useSettings } from "@/lib/settings-store"
import { cn } from "@/lib/utils"

const STAT_TONES = {
  cyan: {
    icon: "border-primary/25 bg-primary/10 text-primary",
    bar: "from-primary via-info to-violet",
  },
  amber: {
    icon: "border-risk-suspicious/25 bg-risk-suspicious/10 text-risk-suspicious",
    bar: "from-risk-suspicious to-warning",
  },
  red: {
    icon: "border-risk-high/25 bg-risk-high/10 text-risk-high",
    bar: "from-risk-high to-destructive",
  },
  violet: {
    icon: "border-violet/25 bg-violet/10 text-violet",
    bar: "from-violet to-info",
  },
} as const

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone,
  title,
}: {
  label: string
  value: number
  hint: string
  icon: React.ComponentType<{ className?: string }>
  tone: keyof typeof STAT_TONES
  title?: string
}) {
  const styles = STAT_TONES[tone]
  return (
    <div className="panel group relative overflow-hidden p-4 sm:p-5" title={title}>
      <div
        className={cn("absolute inset-x-0 top-0 h-px bg-gradient-to-r opacity-90", styles.bar)}
        aria-hidden="true"
      />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <p className="micro-label">{label}</p>
          <p className="tnum text-3xl font-semibold tracking-tight sm:text-[2rem] sm:leading-none">
            {formatNumber(value)}
          </p>
        </div>
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl border transition-transform duration-300 group-hover:scale-105",
            styles.icon,
          )}
        >
          <Icon className="size-[1.15rem]" />
        </span>
      </div>
      <p className="mt-3.5 text-xs leading-relaxed text-muted-foreground">{hint}</p>
    </div>
  )
}


function SecurityVisualPanel({
  total,
  low,
  suspicious,
  high,
  activity,
}: {
  total: number
  low: number
  suspicious: number
  high: number
  activity: { key: string; total: number }[]
}) {
  const peak = Math.max(1, ...activity.map((day) => day.total))
  const points = activity
    .map((day, index) => {
      const x = activity.length > 1 ? 10 + (index / (activity.length - 1)) * 280 : 150
      const y = 88 - (day.total / peak) * 68
      return `${x},${y}`
    })
    .join(" ")
  const lowPct = total ? (low / total) * 100 : 0
  const suspiciousPct = total ? (suspicious / total) * 100 : 0
  const highPct = total ? (high / total) * 100 : 0

  return (
    <Panel className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_10%_0%,var(--glow-cyan),transparent_52%),radial-gradient(ellipse_at_95%_100%,var(--glow-violet),transparent_45%)]" />
      <div className="relative grid gap-5 p-5 md:grid-cols-[minmax(230px,0.85fr)_1.15fr] md:items-center sm:p-6">
        <div className="flex items-center gap-5">
          <div className="relative grid size-36 shrink-0 place-items-center sm:size-40">
            <div className="absolute inset-0 rounded-full border border-primary/20" />
            <div className="absolute inset-[10px] rounded-full border border-dashed border-info/30" />
            <div className="absolute inset-[25px] rounded-full border border-primary/20" />
            <div className="absolute inset-[42px] rounded-full border border-risk-low/25 bg-risk-low/[0.04]" />
            <div className="radar-sweep absolute inset-0 rounded-full" aria-hidden="true" />
            <svg viewBox="0 0 160 160" className="absolute inset-0 size-full" role="img" aria-label="Decorative radar visualization of local scan activity">
              <path d="M80 5V155M5 80H155M27 27L133 133M133 27L27 133" stroke="currentColor" strokeOpacity=".08" strokeWidth="1" />
              <circle cx="80" cy="80" r="3" fill="var(--primary)" />
              {total > 0 ? (
                <>
                  <circle cx="112" cy="48" r="3.5" fill="var(--risk-high)" className="pulse-soft" />
                  <circle cx="49" cy="67" r="3" fill="var(--risk-suspicious)" className="pulse-soft" />
                  <circle cx="93" cy="112" r="2.8" fill="var(--risk-low)" />
                </>
              ) : null}
            </svg>
            <div className="relative z-10 flex flex-col items-center">
              <ShieldCheck className="size-7 text-primary sm:size-8" />
              <span className="tnum mt-1 text-2xl font-semibold tracking-tight">{formatNumber(total)}</span>
              <span className="font-mono text-[9px] tracking-[.16em] text-muted-foreground uppercase">scans</span>
            </div>
          </div>
          <div className="min-w-0">
            <p className="micro-label">NUVOR · signal overview</p>
            <h2 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">Your security activity</h2>
            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-muted-foreground">
              {total > 0 ? "A visual summary of the scans saved in this browser." : "Your visual security picture appears here after your first scan."}
            </p>
            <span className="mt-3 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-[10px] font-medium text-primary">
              <span className="size-1.5 rounded-full bg-primary" />
              Local scan intelligence
            </span>
          </div>
        </div>

        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <div className="inset-surface p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="micro-label">Risk profile</span>
              <span className="font-mono text-[10px] text-muted-foreground">{formatNumber(total)} total</span>
            </div>
            <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-muted/80" role="img" aria-label={`Risk profile: ${low} low, ${suspicious} suspicious, ${high} high`}>
              <span className="h-full bg-risk-low transition-all duration-700" style={{ width: `${lowPct}%` }} />
              <span className="h-full bg-risk-suspicious transition-all duration-700" style={{ width: `${suspiciousPct}%` }} />
              <span className="h-full bg-risk-high transition-all duration-700" style={{ width: `${highPct}%` }} />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                { label: "Low", value: low, color: "bg-risk-low" },
                { label: "Watch", value: suspicious, color: "bg-risk-suspicious" },
                { label: "High", value: high, color: "bg-risk-high" },
              ].map((item) => (
                <div key={item.label}>
                  <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                    <span className={`size-1.5 rounded-full ${item.color}`} />
                    {item.label}
                  </span>
                  <p className="tnum mt-1 text-lg font-semibold">{formatNumber(item.value)}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="inset-surface min-w-0 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="micro-label">Activity waveform</span>
              <span className="font-mono text-[10px] text-muted-foreground">14 days</span>
            </div>
            <svg viewBox="0 0 300 100" preserveAspectRatio="none" className="mt-3 h-[76px] w-full overflow-visible" role="img" aria-label="Daily scan activity waveform for the last 14 days">
              <defs>
                <linearGradient id="nuvor-wave-fill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="var(--primary)" stopOpacity=".32" />
                  <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[25, 55, 85].map((y) => <line key={y} x1="0" x2="300" y1={y} y2={y} stroke="currentColor" strokeOpacity=".1" strokeDasharray="3 5" />)}
              {total > 0 ? (
                <>
                  <polygon points={`10,96 ${points} 290,96`} fill="url(#nuvor-wave-fill)" />
                  <polyline points={points} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                  {activity.map((day, index) => {
                    const x = activity.length > 1 ? 10 + (index / (activity.length - 1)) * 280 : 150
                    const y = 88 - (day.total / peak) * 68
                    return day.total > 0 ? <circle key={day.key} cx={x} cy={y} r="2.8" fill="var(--info)" stroke="var(--card)" strokeWidth="1.5" /> : null
                  })}
                </>
              ) : (
                <line x1="10" x2="290" y1="88" y2="88" stroke="var(--chart-track)" strokeWidth="2" strokeDasharray="4 5" />
              )}
            </svg>
            <div className="mt-1 flex justify-between font-mono text-[9px] text-muted-foreground">
              <span>14 days ago</span><span>Today</span>
            </div>
          </div>
        </div>
      </div>
    </Panel>
  )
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

type CommunityState =
  | { status: "loading" }
  | { status: "ready"; data: ReportsListResponse }
  | { status: "error"; error: string }

function CommunityPulse() {
  const [state, setState] = useState<CommunityState>({ status: "loading" })

  const load = useCallback(async () => {
    setState({ status: "loading" })
    try {
      const data = await getReports()
      setState({ status: "ready", data })
    } catch (cause) {
      setState({
        status: "error",
        error:
          cause instanceof ApiError
            ? cause.message
            : "Community reports could not be loaded.",
      })
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const updatedAt = state.status === "ready" ? state.data.generatedAt : undefined

  return (
    <Panel>
      <PanelHeader
        icon={Users}
        title="Community reports"
        meta="Server-stored"
        description="Real public URL reports saved by the NUVOR API. No external feed is involved."
        action={
          <>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => void load()}
              disabled={state.status === "loading"}
              aria-label="Refresh community reports"
            >
              <RefreshCw className={cn(state.status === "loading" && "animate-spin")} />
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/community">
                Open reports
                <ArrowUpRight />
              </Link>
            </Button>
          </>
        }
      />

      <div className="p-5">
        {state.status === "loading" ? (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,25rem)_1fr]">
            <div className="grid grid-cols-2 gap-2.5">
              {[0, 1, 2, 3].map((item) => (
                <Skeleton key={item} className="h-[68px] rounded-xl" />
              ))}
            </div>
            <div className="space-y-2.5">
              <Skeleton className="h-11 rounded-xl" />
              <Skeleton className="h-11 rounded-xl" />
              <Skeleton className="h-11 rounded-xl" />
            </div>
          </div>
        ) : null}

        {state.status === "error" ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/25 bg-destructive/[0.07] px-4 py-3">
            <div className="flex items-start gap-2.5 text-xs leading-relaxed">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
              <div>
                <p className="font-medium text-foreground">
                  Community reports could not be loaded
                </p>
                <p className="mt-0.5 text-muted-foreground">{state.error}</p>
              </div>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => void load()}>
              <RefreshCw />
              Retry
            </Button>
          </div>
        ) : null}

        {state.status === "ready" ? (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,25rem)_1fr]">
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { label: "Total submitted", value: state.data.summary.total },
                  { label: "Pending review", value: state.data.summary.pending },
                  { label: "Verified", value: state.data.summary.verified },
                  { label: "Hidden (rejected)", value: state.data.summary.rejected },
                ].map((stat) => (
                  <div key={stat.label} className="inset-surface px-3.5 py-2.5">
                    <p className="micro-label">{stat.label}</p>
                    <p className="tnum mt-1 text-xl font-semibold tracking-tight">
                      {formatNumber(stat.value)}
                    </p>
                  </div>
                ))}
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Rejected reports are excluded from the public list.
                {updatedAt ? ` Updated ${relativeTime(updatedAt)}.` : ""}
              </p>
            </div>

            <div className="min-w-0">
              {state.data.reports.length > 0 ? (
                <ul className="space-y-2">
                  {state.data.reports.slice(0, 3).map((report) => {
                    const status = REPORT_STATUS_META[report.status]
                    return (
                      <li
                        key={report.id}
                        className="inset-surface flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-mono text-xs font-medium break-all">
                            {report.hostname}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {report.categoryLabel} · {relativeTime(report.updatedAt)}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium",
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
              ) : (
                <div className="flex h-full min-h-[92px] flex-col items-center justify-center rounded-xl border border-dashed border-border px-4 py-5 text-center">
                  <p className="text-xs font-medium">No community reports yet</p>
                  <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-muted-foreground">
                    Reports submitted here are public and stored on the server. Be the first to
                    flag a suspicious public URL.
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </Panel>
  )
}

export function DashboardPage() {
  const history = useHistory()
  const { showMessageExcerpt } = useSettings()
  const stats = useMemo(() => computeHistoryStats(history), [history])
  const counts = useMemo(() => computeRiskCounts(history), [history])
  const activity = useMemo(() => computeDailyActivity(history, 14), [history])
  const entries = useMemo(() => mergeHistoryEntries(history), [history])
  const highRiskEntries = useMemo(
    () =>
      entries
        .filter((entry) => entry.result.riskLevel === "high")
        .slice(0, 4),
    [entries],
  )

  const suspiciousHint =
    stats.flaggedUrls > 0
      ? `${stats.suspiciousUrls} suspicious · ${stats.highRiskUrls} high risk URL scan${stats.highRiskUrls === 1 ? "" : "s"}`
      : stats.urlCount > 0
        ? "No stored URL scan was flagged suspicious or high risk"
        : "No URL scans yet — nothing to flag"

  const highRiskHint =
    stats.highRiskTotal > 0
      ? `${stats.highRiskUrls} URL · ${stats.highRiskMessages} message result${stats.highRiskMessages === 1 ? "" : "s"}`
      : stats.total > 0
        ? "No stored results are rated High risk"
        : "No analyses stored yet"

  const messagesHint =
    stats.messageCount > 0
      ? `${stats.highRiskMessages} rated High risk · ${stats.messageCount - stats.highRiskMessages} below High`
      : "No messages analyzed yet"

  return (
    <>
      <PageHeader
        eyebrow="Overview · Local evidence"
        title="Security dashboard"
        description="Live counts and charts built from the analyses stored in this browser plus the public community reports saved on the NUVOR server. Nothing on this page is simulated."
        actions={
          <>
            <Button asChild>
              <Link to="/linkguard">
                <ScanSearch />
                Scan a URL
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/messageguard">
                <MessageSquareWarning />
                Analyze a message
              </Link>
            </Button>
          </>
        }
      />

      <SecurityVisualPanel
        total={stats.total}
        low={counts.low}
        suspicious={counts.suspicious}
        high={counts.high}
        activity={activity}
      />

      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total scans"
          value={stats.total}
          icon={Radar}
          tone="cyan"
          hint={
            stats.total > 0
              ? `${formatNumber(stats.urlCount)} URL · ${formatNumber(stats.messageCount)} message analyses`
              : "Run your first scan to start tracking activity"
          }
          title="All URL and message analyses saved in this browser"
        />
        <StatCard
          label="Suspicious URLs detected"
          value={stats.flaggedUrls}
          icon={TriangleAlert}
          tone="amber"
          hint={suspiciousHint}
          title="URL scans rated Suspicious or High risk by local heuristics"
        />
        <StatCard
          label="High-risk results"
          value={stats.highRiskTotal}
          icon={ShieldAlert}
          tone="red"
          hint={highRiskHint}
          title="URL and message results rated High risk"
        />
        <StatCard
          label="Messages analyzed"
          value={stats.messageCount}
          icon={MessageSquareWarning}
          tone="violet"
          hint={messagesHint}
          title="Message analyses saved in this browser"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <Panel className="lg:col-span-8">
          <PanelHeader
            icon={Activity}
            title="Scan activity"
            meta="Last 14 days"
            description="Real URL and message analyses from your local history, grouped by calendar day."
            action={
              <Button asChild variant="ghost" size="sm">
                <Link to="/history">
                  View history
                  <ChevronRight />
                </Link>
              </Button>
            }
          />
          <div className="p-5">
            <ActivityChart
              activity={activity}
              emptyAction={
                <Button asChild size="sm" variant="outline">
                  <Link to="/linkguard">
                    <ScanSearch />
                    Run a URL scan
                  </Link>
                </Button>
              }
            />
          </div>
        </Panel>

        <Panel className="lg:col-span-4">
          <PanelHeader
            icon={PieChart}
            title="Risk distribution"
            meta="Heuristic levels"
            description="All stored results grouped by heuristic risk level."
          />
          <div className="p-5">
            <RiskDonut
              counts={counts}
              emptyAction={
                <Button asChild size="sm" variant="outline">
                  <Link to="/linkguard">Start with a scan</Link>
                </Button>
              }
            />
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <Panel className="lg:col-span-7">
          <PanelHeader
            icon={Clock3}
            title="Recent scans"
            meta={entries.length > 0 ? `${entries.length} stored` : "Empty"}
            description="Your latest URL and message analyses, newest first."
            action={
              entries.length > 0 ? (
                <Button asChild variant="ghost" size="sm">
                  <Link to="/history">
                    View all
                    <ChevronRight />
                  </Link>
                </Button>
              ) : null
            }
          />
          {entries.length === 0 ? (
            <div className="p-4">
              <EmptyPanel
                compact
                icon={ScanSearch}
                title="No scans stored yet"
                description="Analyze a link or a message and it will appear here. Scan history lives only in this browser's local storage."
                action={
                  <>
                    <Button asChild size="sm">
                      <Link to="/linkguard">
                        <Link2 />
                        Open LinkGuard
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link to="/messageguard">
                        <MessageSquareWarning />
                        Open MessageGuard
                      </Link>
                    </Button>
                  </>
                }
              />
            </div>
          ) : (
            <ul className="divide-y divide-border/50">
              {entries.slice(0, 6).map((entry) => (
                <li key={entry.id}>
                  <Link
                    to={entryLink(entry)}
                    className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-muted/25"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40 text-muted-foreground">
                      {entry.kind === "url" ? (
                        <Link2 className="size-3.5" aria-hidden="true" />
                      ) : (
                        <MessageSquareWarning className="size-3.5" aria-hidden="true" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-mono text-xs font-medium sm:text-[0.8rem]">
                        {entryLabel(entry, showMessageExcerpt)}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-muted-foreground">
                        {entry.kind === "url" ? "URL scan" : "Message scan"} ·{" "}
                        {relativeTime(entry.createdAt)} ·{" "}
                        {entry.result.indicatorCount === 0
                          ? "no indicators"
                          : `${entry.result.indicatorCount} indicator${entry.result.indicatorCount === 1 ? "" : "s"}`}
                      </span>
                    </span>
                    <RiskBadge
                      level={entry.result.riskLevel}
                      label={entry.result.riskLabel}
                      size="sm"
                    />
                    <ChevronRight
                      className="size-3.5 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel className="lg:col-span-5">
          <PanelHeader
            icon={TriangleAlert}
            title="Needs attention"
            meta={
              stats.highRiskTotal > 0
                ? `${stats.highRiskTotal} high risk`
                : "No high-risk items"
            }
            description="High-risk heuristic results from your own history."
          />
          <div className="p-5">
            {highRiskEntries.length > 0 ? (
              <ul className="space-y-2.5">
                {highRiskEntries.map((entry) => (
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
                          {entry.kind === "url" ? "URL" : "Message"} · score{" "}
                          {entry.result.riskScore}/100 · {relativeTime(entry.createdAt)}
                        </span>
                      </span>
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
                  stats.total > 0
                    ? "None of the analyses stored in this browser are rated High risk. This reflects local heuristics only, not a reputation check."
                    : "Once you analyze URLs or messages, any High-risk heuristic result will be listed here."
                }
              />
            )}
          </div>
        </Panel>
      </div>

      <CommunityPulse />

      <p className="flex items-center gap-2 text-[11px] leading-relaxed text-muted-foreground">
        <Loader2 className="hidden" aria-hidden="true" />
        Counts are computed from this browser&rsquo;s stored scans. Clearing history in Settings
        resets the dashboard.
      </p>
    </>
  )
}
