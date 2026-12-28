import { useEffect, useMemo, useState } from "react"
import {
  Clock3,
  Download,
  ExternalLink,
  History as HistoryIcon,
  Link2,
  MessageSquareWarning,
  Search,
  ShieldAlert,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react"
import { Link, useSearchParams } from "react-router"
import { toast } from "sonner"

import { EmptyPanel } from "@/components/nuvor/empty-panel"
import { MessageReport } from "@/components/nuvor/message-report"
import { PageHeader } from "@/components/nuvor/page-header"
import { Panel } from "@/components/nuvor/panel"
import { RiskBadge } from "@/components/nuvor/risk"
import { UrlReport } from "@/components/nuvor/url-report"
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { RiskLevel } from "@/lib/api-client"
import {
  formatDateTime,
  formatNumber,
  formatShortDateTime,
  relativeTime,
} from "@/lib/format"
import {
  clearHistory,
  computeHistoryStats,
  exportHistoryJson,
  mergeHistoryEntries,
  removeHistoryEntry,
  useHistory,
  type HistoryEntry,
  type HistoryState,
} from "@/lib/history-store"
import { useSettings } from "@/lib/settings-store"
import { cn } from "@/lib/utils"

type KindFilter = "all" | "url" | "message"
type RiskFilter = "all" | RiskLevel

const RISK_FILTER_LABELS: Record<RiskFilter, string> = {
  all: "All risk levels",
  high: "High risk",
  suspicious: "Suspicious",
  low: "Low risk",
}

function entryTitle(entry: HistoryEntry, showExcerpt: boolean): string {
  if (entry.kind === "url") return entry.result.hostname
  return showExcerpt ? entry.excerpt : "Message excerpt hidden in settings"
}

function entryToolPath(entry: HistoryEntry): string {
  return entry.kind === "url"
    ? `/linkguard?scan=${encodeURIComponent(entry.id)}`
    : `/messageguard?scan=${encodeURIComponent(entry.id)}`
}

function matchesQuery(
  entry: HistoryEntry,
  query: string,
  showExcerpt: boolean,
): boolean {
  if (!query) return true
  const haystack =
    entry.kind === "url"
      ? [
          entry.input,
          entry.result.hostname,
          entry.result.normalizedUrl,
          entry.result.riskLabel,
          ...entry.result.indicators,
          ...entry.result.indicatorDetails.map((item) => item.title),
        ].join(" ")
      : [
          showExcerpt ? entry.excerpt : "",
          entry.result.riskLabel,
          ...entry.result.indicators.map((item) => item.title),
          ...entry.result.indicators.map((item) => item.categoryLabel),
          ...entry.result.categories.map((item) => item.label),
          ...entry.result.extractedUrls.map((item) => item.hostname),
        ].join(" ")
  const lower = haystack.toLowerCase()
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => lower.includes(term))
}

function downloadFile(filename: string, content: string) {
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

function buildHistoryExport(
  state: HistoryState,
  includeExcerpts: boolean,
): string {
  if (includeExcerpts) return exportHistoryJson(state)
  const parsed = JSON.parse(exportHistoryJson(state)) as {
    messageScans: Array<{ excerpt: string; excerptRedacted?: boolean }>
  }
  parsed.messageScans = parsed.messageScans.map((entry) => ({
    ...entry,
    excerpt: "[redacted by privacy setting]",
    excerptRedacted: true,
  }))
  return JSON.stringify(parsed, null, 2)
}

function SummaryTile({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string
  value: string
  icon: React.ComponentType<{ className?: string }>
  tone: "cyan" | "violet" | "amber" | "red"
}) {
  const tones = {
    cyan: "border-primary/25 bg-primary/10 text-primary",
    violet: "border-violet/25 bg-violet/10 text-violet",
    amber: "border-risk-suspicious/25 bg-risk-suspicious/10 text-risk-suspicious",
    red: "border-risk-high/25 bg-risk-high/10 text-risk-high",
  }
  return (
    <div className="panel flex items-center justify-between gap-3 p-4">
      <div className="min-w-0">
        <p className="micro-label">{label}</p>
        <p className="tnum mt-1.5 text-2xl font-semibold tracking-tight">{value}</p>
      </div>
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-xl border",
          tones[tone],
        )}
      >
        <Icon className="size-4" aria-hidden="true" />
      </span>
    </div>
  )
}

function KindFilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-medium whitespace-nowrap transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
        active
          ? "bg-card text-foreground shadow-sm ring-1 ring-border"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  )
}

export function HistoryPage() {
  const history = useHistory()
  const { showMessageExcerpt } = useSettings()
  const [searchParams, setSearchParams] = useSearchParams()

  const [kind, setKind] = useState<KindFilter>("all")
  const [riskFilter, setRiskFilter] = useState<RiskFilter>("all")
  const [query, setQuery] = useState("")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [missingScan, setMissingScan] = useState(false)
  const [clearOpen, setClearOpen] = useState(false)

  const entries = useMemo(() => mergeHistoryEntries(history), [history])
  const stats = useMemo(() => computeHistoryStats(history), [history])

  const scanParam = searchParams.get("scan")

  useEffect(() => {
    if (!scanParam) {
      setMissingScan(false)
      return
    }
    const found = mergeHistoryEntries(history).find(
      (entry) => entry.id === scanParam,
    )
    if (found) {
      setSelectedId(found.id)
      setMissingScan(false)
    } else {
      setSelectedId(null)
      setMissingScan(true)
    }
  }, [scanParam, history])

  const filtered = useMemo(
    () =>
      entries.filter((entry) => {
        if (kind !== "all" && entry.kind !== kind) return false
        if (riskFilter !== "all" && entry.result.riskLevel !== riskFilter) {
          return false
        }
        return matchesQuery(entry, query.trim(), showMessageExcerpt)
      }),
    [entries, kind, riskFilter, query, showMessageExcerpt],
  )

  const selectedEntry =
    (selectedId ? entries.find((entry) => entry.id === selectedId) : undefined) ??
    null

  const filtersActive =
    kind !== "all" || riskFilter !== "all" || query.trim().length > 0

  const writeScanParam = (value: string | null) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set("scan", value)
    else next.delete("scan")
    setSearchParams(next, { replace: true })
  }

  const openDetail = (entry: HistoryEntry) => {
    setSelectedId(entry.id)
    setMissingScan(false)
    writeScanParam(entry.id)
  }

  const closeDetail = () => {
    setSelectedId(null)
    if (searchParams.has("scan")) writeScanParam(null)
  }

  const handleDelete = (entry: HistoryEntry) => {
    removeHistoryEntry(entry.kind, entry.id)
    if (selectedId === entry.id) closeDetail()
    toast.success("Removed from scan history")
  }

  const handleClearAll = () => {
    clearHistory()
    setSelectedId(null)
    setClearOpen(false)
    if (searchParams.has("scan")) writeScanParam(null)
    setMissingScan(false)
    toast.success("Scan history cleared")
  }

  const handleExport = () => {
    const content = buildHistoryExport(history, showMessageExcerpt)
    downloadFile(
      `nuvor-scan-history-${new Date().toISOString().slice(0, 10)}.json`,
      content,
    )
    toast.success("History exported as JSON", {
      description: showMessageExcerpt
        ? undefined
        : "Message excerpts were redacted because of your privacy setting.",
    })
  }

  const clearFilters = () => {
    setKind("all")
    setRiskFilter("all")
    setQuery("")
  }

  return (
    <>
      <PageHeader
        eyebrow="Scan History · Stored in this browser"
        title="Scan history"
        description="Every URL and message analysis you run is saved locally in this browser so you can reopen, filter and export it. Full message text is never stored — only a short excerpt. Nothing here is synced to the server."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={handleExport}
              disabled={entries.length === 0}
            >
              <Download />
              Export JSON
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => setClearOpen(true)}
              disabled={entries.length === 0}
            >
              <Trash2 />
              Clear all
            </Button>
          </>
        }
      />

      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryTile
          label="Total saved"
          value={formatNumber(stats.total)}
          icon={HistoryIcon}
          tone="cyan"
        />
        <SummaryTile
          label="URL scans"
          value={formatNumber(stats.urlCount)}
          icon={Link2}
          tone="violet"
        />
        <SummaryTile
          label="Messages analyzed"
          value={formatNumber(stats.messageCount)}
          icon={MessageSquareWarning}
          tone="amber"
        />
        <SummaryTile
          label="High-risk results"
          value={formatNumber(stats.highRiskTotal)}
          icon={ShieldAlert}
          tone="red"
        />
      </div>

      {missingScan && scanParam ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-risk-suspicious/30 bg-risk-suspicious/[0.07] px-4 py-3 text-xs leading-relaxed text-muted-foreground"
        >
          <span className="flex items-start gap-2">
            <TriangleAlert
              className="mt-0.5 size-4 shrink-0 text-risk-suspicious"
              aria-hidden="true"
            />
            <span>
              The saved scan <span className="font-mono">{scanParam}</span> was not
              found in this browser&rsquo;s history. It may have been deleted or
              created in a different browser.
            </span>
          </span>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => writeScanParam(null)}
          >
            Dismiss
          </Button>
        </div>
      ) : null}

      <Panel>
        <div className="flex flex-col gap-3 border-b border-border/60 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Filter by scan type"
              className="inline-flex h-9 w-fit items-center gap-0.5 rounded-lg bg-muted/60 p-[3px]"
            >
              <KindFilterButton active={kind === "all"} onClick={() => setKind("all")}>
                All
                <span className="tnum font-mono text-[10px] text-muted-foreground">
                  {entries.length}
                </span>
              </KindFilterButton>
              <KindFilterButton active={kind === "url"} onClick={() => setKind("url")}>
                URL scans
                <span className="tnum font-mono text-[10px] text-muted-foreground">
                  {stats.urlCount}
                </span>
              </KindFilterButton>
              <KindFilterButton
                active={kind === "message"}
                onClick={() => setKind("message")}
              >
                Messages
                <span className="tnum font-mono text-[10px] text-muted-foreground">
                  {stats.messageCount}
                </span>
              </KindFilterButton>
            </div>

            <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2">
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search hostname, URL or pattern…"
                  aria-label="Search saved scans"
                  className="h-9 w-full rounded-lg bg-background/50 pr-3 pl-8.5 text-xs dark:bg-background/50"
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>
              <Select
                value={riskFilter}
                onValueChange={(value) => setRiskFilter(value as RiskFilter)}
              >
                <SelectTrigger
                  className="h-9 w-[158px] rounded-lg bg-background/50 text-xs dark:bg-background/50"
                  aria-label="Filter by risk level"
                >
                  <SelectValue placeholder="Risk level" />
                </SelectTrigger>
                <SelectContent>
                  {(["all", "high", "suspicious", "low"] as RiskFilter[]).map(
                    (value) => (
                      <SelectItem key={value} value={value}>
                        {RISK_FILTER_LABELS[value]}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>
              Showing{" "}
              <span className="tnum font-medium text-foreground/90">
                {formatNumber(filtered.length)}
              </span>{" "}
              of <span className="tnum">{formatNumber(entries.length)}</span> stored
              analyses
              {!showMessageExcerpt && stats.messageCount > 0 ? (
                <span className="ml-2 rounded-full border border-border bg-muted/40 px-2 py-0.5 font-mono text-[10px]">
                  Message excerpts hidden
                </span>
              ) : null}
            </span>
            {filtersActive ? (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={clearFilters}
              >
                <X />
                Clear filters
              </Button>
            ) : null}
          </div>
        </div>

        {entries.length === 0 ? (
          <div className="p-4 sm:p-5">
            <EmptyPanel
              icon={HistoryIcon}
              title="No scan history yet"
              description="Analyses you run in LinkGuard and MessageGuard will appear here, saved only in this browser. Reopen any result, filter it by risk, or export your history as JSON."
              action={
                <>
                  <Button asChild size="sm">
                    <Link to="/linkguard">
                      <Link2 />
                      Scan a URL
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link to="/messageguard">
                      <MessageSquareWarning />
                      Analyze a message
                    </Link>
                  </Button>
                </>
              }
            />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-4 sm:p-5">
            <EmptyPanel
              compact
              icon={Search}
              title="No saved scans match these filters"
              description="Try a different search term, risk level or scan type. Your saved analyses are still in local history."
              action={
                <Button type="button" size="sm" variant="outline" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          </div>
        ) : (
          <ul className="divide-y divide-border/50">
            {filtered.map((entry) => (
              <li
                key={entry.id}
                className="group flex items-center gap-2 px-3 py-3 transition-colors hover:bg-muted/20 sm:gap-3 sm:px-5 sm:py-3.5"
              >
                <button
                  type="button"
                  onClick={() => openDetail(entry)}
                  aria-label={`View saved ${entry.kind === "url" ? "URL" : "message"} analysis for ${entryTitle(entry, showMessageExcerpt)}`}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40 text-muted-foreground transition-colors group-hover:border-primary/25 group-hover:text-primary">
                    {entry.kind === "url" ? (
                      <Link2 className="size-4" aria-hidden="true" />
                    ) : (
                      <MessageSquareWarning className="size-4" aria-hidden="true" />
                    )}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium sm:text-sm">
                      {entryTitle(entry, showMessageExcerpt)}
                    </span>
                    <span className="mt-0.5 block truncate font-mono text-[11px] text-muted-foreground">
                      {entry.kind === "url"
                        ? entry.result.normalizedUrl
                        : `${entry.result.indicatorCount === 0 ? "No patterns matched" : `${entry.result.indicatorCount} pattern${entry.result.indicatorCount === 1 ? "" : "s"} matched`} · ${formatNumber(entry.characterCount)} chars`}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Clock3 className="size-3" aria-hidden="true" />
                        {relativeTime(entry.createdAt)}
                      </span>
                      <span className="hidden text-muted-foreground/50 sm:inline" aria-hidden="true">
                        ·
                      </span>
                      <span className="hidden sm:inline">
                        {formatShortDateTime(entry.createdAt)}
                      </span>
                    </span>
                  </span>

                  <span className="flex shrink-0 flex-col items-end gap-1.5">
                    <RiskBadge
                      level={entry.result.riskLevel}
                      label={entry.result.riskLabel}
                      size="sm"
                    />
                    <span className="tnum hidden font-mono text-[10px] text-muted-foreground sm:inline">
                      {entry.result.riskScore}/100
                    </span>
                  </span>
                </button>

                <div className="flex shrink-0 items-center gap-0.5 sm:ml-1">
                  <Button
                    asChild
                    variant="ghost"
                    size="icon-sm"
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <Link
                      to={entryToolPath(entry)}
                      aria-label={`Open in ${entry.kind === "url" ? "LinkGuard" : "MessageGuard"}`}
                      title={`Open in ${entry.kind === "url" ? "LinkGuard" : "MessageGuard"}`}
                    >
                      <ExternalLink />
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => handleDelete(entry)}
                    aria-label={`Delete saved ${entry.kind === "url" ? "URL" : "message"} analysis`}
                    title="Delete from history"
                    className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-muted/15 px-5 py-3 text-[11px] text-muted-foreground">
          <span>
            History is capped at 50 URL scans and 50 message analyses in this browser.
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldAlert className="size-3" aria-hidden="true" />
            Heuristic results are not safety verdicts
          </span>
        </div>
      </Panel>

      <Dialog
        open={Boolean(selectedEntry)}
        onOpenChange={(open) => {
          if (!open) closeDetail()
        }}
      >
        <DialogContent className="max-h-[92svh] gap-4 overflow-y-auto p-4 sm:max-w-4xl sm:p-6">
          {selectedEntry ? (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2 pr-8">
                  <span className="micro-label text-primary">Saved analysis</span>
                  <RiskBadge
                    level={selectedEntry.result.riskLevel}
                    label={selectedEntry.result.riskLabel}
                    size="sm"
                  />
                </div>
                <DialogTitle className="text-base font-semibold tracking-tight sm:text-lg">
                  {selectedEntry.kind === "url"
                    ? `URL scan · ${selectedEntry.result.hostname}`
                    : "Message analysis"}
                </DialogTitle>
                <DialogDescription className="text-xs leading-relaxed">
                  Saved {formatDateTime(selectedEntry.createdAt)} in this browser
                  {selectedEntry.kind === "message"
                    ? showMessageExcerpt
                      ? " · excerpt only, full message text was not stored"
                      : " · excerpt hidden by your Settings preference"
                    : ""}
                  .
                </DialogDescription>
              </DialogHeader>

              {selectedEntry.kind === "url" ? (
                <UrlReport
                  result={selectedEntry.result}
                  input={selectedEntry.input}
                />
              ) : (
                <MessageReport
                  result={selectedEntry.result}
                  excerpt={
                    showMessageExcerpt ? selectedEntry.excerpt : undefined
                  }
                />
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => handleDelete(selectedEntry)}
                >
                  <Trash2 />
                  Delete from history
                </Button>
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" variant="outline" size="sm" asChild>
                    <Link to={entryToolPath(selectedEntry)}>
                      <ExternalLink />
                      Open in{" "}
                      {selectedEntry.kind === "url" ? "LinkGuard" : "MessageGuard"}
                    </Link>
                  </Button>
                  <Button type="button" size="sm" onClick={closeDetail}>
                    Close
                  </Button>
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <AlertDialog open={clearOpen} onOpenChange={setClearOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear all scan history?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes{" "}
              <span className="font-medium text-foreground">
                {formatNumber(stats.total)}
              </span>{" "}
              saved analyses ({formatNumber(stats.urlCount)} URL,{" "}
              {formatNumber(stats.messageCount)} message) from this browser. Your
              settings and community report ownership tokens are kept separately and
              are not affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleClearAll}>
              <Trash2 />
              Clear history
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Tip: press{" "}
        <kbd className="rounded border border-border bg-muted/50 px-1.5 py-0.5 font-mono text-[10px]">
          Ctrl K
        </kbd>{" "}
        anywhere in NUVOR to jump to a page or reopen a stored scan. Opening a
        message analysis never follows links found inside it.
      </p>
    </>
  )
}
