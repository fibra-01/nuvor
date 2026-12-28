import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import {
  CheckCircle2,
  Clock3,
  Flag,
  Info,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  TriangleAlert,
  Users,
} from "lucide-react"
import { toast } from "sonner"

import { CopyButton } from "@/components/nuvor/copy-button"
import { EmptyPanel } from "@/components/nuvor/empty-panel"
import { PageHeader } from "@/components/nuvor/page-header"
import { Panel, PanelHeader } from "@/components/nuvor/panel"
import { ReportDialog } from "@/components/nuvor/report-dialog"
import { RiskBadge } from "@/components/nuvor/risk"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  ApiError,
  getMyReports,
  getReports,
  type OwnReport,
  type PublicReport,
  type ReportCategory,
  type ReportStatus,
  type ReportsListResponse,
} from "@/lib/api-client"
import {
  formatDateTime,
  formatNumber,
  formatShortDateTime,
  pluralize,
  relativeTime,
} from "@/lib/format"
import {
  REPORT_CATEGORY_LABELS,
  REPORT_CATEGORY_OPTIONS,
  REPORT_STATUS_META,
} from "@/lib/report-meta"
import {
  clearReportTokens,
  useReportTokens,
} from "@/lib/reports-store"
import { riskLabel as riskLevelLabel } from "@/lib/risk"
import { cn } from "@/lib/utils"

type CategoryFilter = "all" | ReportCategory
type ViewTab = "public" | "mine"

type PublicState =
  | { status: "loading" }
  | { status: "ready"; data: ReportsListResponse }
  | { status: "error"; error: string }

type MineState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; reports: OwnReport[] }
  | { status: "error"; error: string }

const CATEGORY_FILTER_LABELS: Record<CategoryFilter, string> = {
  all: "All categories",
  ...REPORT_CATEGORY_LABELS,
}

function errorMessage(cause: unknown, fallback: string): string {
  return cause instanceof ApiError ? cause.message : fallback
}

function StatusPill({ status }: { status: ReportStatus }) {
  const meta = REPORT_STATUS_META[status]
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
        meta.bg,
        meta.border,
        meta.text,
      )}
    >
      <span className={cn("size-1.5 rounded-full", meta.dot)} aria-hidden="true" />
      {meta.label}
    </span>
  )
}

function PublicReportCard({ report }: { report: PublicReport }) {
  return (
    <li className="inset-surface flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 flex-1 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-semibold tracking-tight break-all">
            {report.hostname}
          </span>
          <span
            title="Heuristic risk level of the URL when it was reported. This is not a moderation verdict."
            className="inline-flex"
          >
            <RiskBadge
              level={report.riskLevel}
              label={`${riskLevelLabel(report.riskLevel)} (heuristic)`}
              size="sm"
            />
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
            {report.categoryLabel}
          </span>
          <StatusPill status={report.status} />
          <span className="rounded-full border border-border bg-background/40 px-2.5 py-0.5 text-[11px] text-muted-foreground">
            {report.confirmations === 1
              ? "1 confirmation"
              : `${formatNumber(report.confirmations)} confirmations`}
          </span>
        </div>

        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Clock3 className="size-3" aria-hidden="true" />
            Reported {relativeTime(report.createdAt)}
          </span>
          <span aria-hidden="true">·</span>
          <span title={formatDateTime(report.updatedAt)}>
            Updated {formatShortDateTime(report.updatedAt)}
          </span>
        </p>
      </div>
    </li>
  )
}

function OwnReportCard({ report }: { report: OwnReport }) {
  return (
    <li className="inset-surface space-y-4 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-semibold tracking-tight break-all">
              {report.hostname}
            </span>
            <RiskBadge
              level={report.riskLevel}
              label={`${riskLevelLabel(report.riskLevel)} (heuristic)`}
              size="sm"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
              {report.categoryLabel}
            </span>
            <StatusPill status={report.status} />
            <span className="rounded-full border border-border bg-background/40 px-2.5 py-0.5 text-[11px] text-muted-foreground">
              {pluralize(report.confirmations, "confirmation")}
            </span>
          </div>
        </div>
        <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-violet/25 bg-violet/10 px-2.5 py-1 text-[10px] font-medium text-violet">
          <Lock className="size-3" aria-hidden="true" />
          Private to you
        </span>
      </div>

      <div className="rounded-lg border border-border/70 bg-background/35 p-3.5">
        <p className="micro-label">Full URL · not shown publicly · never opened</p>
        <p className="mt-1.5 font-mono text-xs leading-relaxed break-all text-foreground/90 select-all">
          {report.url}
        </p>
      </div>

      <div className="rounded-lg border border-border/70 bg-background/35 p-3.5">
        <p className="micro-label">Your private description</p>
        <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap text-foreground/85">
          {report.description.trim() || (
            <span className="text-muted-foreground">No description provided.</span>
          )}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span>
          Reported {formatDateTime(report.createdAt)} · Updated{" "}
          {formatDateTime(report.updatedAt)}
        </span>
        <CopyButton value={report.url} label="Copy URL" size="xs" variant="ghost" />
      </div>
    </li>
  )
}

export function CommunityPage() {
  const tokens = useReportTokens()
  const [activeTab, setActiveTab] = useState<ViewTab>("public")
  const [category, setCategory] = useState<CategoryFilter>("all")
  const [publicState, setPublicState] = useState<PublicState>({ status: "loading" })
  const [mineState, setMineState] = useState<MineState>({ status: "idle" })
  const [reportOpen, setReportOpen] = useState(false)
  const [forgetOpen, setForgetOpen] = useState(false)

  const publicSeq = useRef(0)
  const mineSeq = useRef(0)

  const loadPublic = useCallback(async () => {
    const seq = ++publicSeq.current
    setPublicState({ status: "loading" })
    try {
      const data = await getReports(
        category === "all" ? {} : { category },
      )
      if (seq !== publicSeq.current) return
      setPublicState({ status: "ready", data })
    } catch (cause) {
      if (seq !== publicSeq.current) return
      setPublicState({
        status: "error",
        error: errorMessage(cause, "Community reports could not be loaded."),
      })
    }
  }, [category])

  useEffect(() => {
    void loadPublic()
  }, [loadPublic])

  const loadMine = useCallback(async () => {
    const seq = ++mineSeq.current
    if (tokens.length === 0) {
      setMineState({ status: "idle" })
      return
    }
    setMineState({ status: "loading" })
    try {
      const reports = await getMyReports(tokens)
      if (seq !== mineSeq.current) return
      setMineState({ status: "ready", reports })
    } catch (cause) {
      if (seq !== mineSeq.current) return
      setMineState({
        status: "error",
        error: errorMessage(cause, "Your private reports could not be loaded."),
      })
    }
  }, [tokens])

  useEffect(() => {
    if (activeTab === "mine") void loadMine()
  }, [activeTab, loadMine])

  useEffect(
    () => () => {
      publicSeq.current += 1
      mineSeq.current += 1
    },
    [],
  )

  const handleSubmitted = () => {
    void loadPublic()
    if (activeTab === "mine") void loadMine()
  }

  const handleForgetTokens = () => {
    clearReportTokens()
    setMineState({ status: "idle" })
    setForgetOpen(false)
    toast.success("Saved report ownership tokens removed from this browser")
  }

  const summary =
    publicState.status === "ready"
      ? publicState.data.summary
      : null

  const publicReports = useMemo(
    () => (publicState.status === "ready" ? publicState.data.reports : []),
    [publicState],
  )

  const summaryTiles: Array<{
    label: string
    value: number | null
    hint: string
  }> = [
    {
      label: "Total reports",
      value: summary?.total ?? null,
      hint: "Submitted to this server",
    },
    {
      label: "Pending review",
      value: summary?.pending ?? null,
      hint: "Awaiting moderator",
    },
    {
      label: "Verified",
      value: summary?.verified ?? null,
      hint: "Checked by a moderator",
    },
    {
      label: "Hidden (rejected)",
      value: summary?.rejected ?? null,
      hint: "Excluded from public list",
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Community · Public reports"
        title="Community reports"
        description="Suspicious public URLs reported by people using this NUVOR server. Reports start as pending and may be reviewed by a moderator. Only hostname, category, status, confirmation count and timestamps are public — descriptions and full URLs stay private."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (activeTab === "mine") void loadMine()
                void loadPublic()
              }}
              disabled={
                publicState.status === "loading" ||
                (activeTab === "mine" && mineState.status === "loading")
              }
            >
              <RefreshCw
                className={cn(
                  (publicState.status === "loading" ||
                    (activeTab === "mine" && mineState.status === "loading")) &&
                    "animate-spin",
                )}
              />
              Refresh
            </Button>
            <Button type="button" onClick={() => setReportOpen(true)}>
              <Flag />
              Report a URL
            </Button>
          </>
        }
      />

      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {summaryTiles.map((tile) => (
          <div key={tile.label} className="panel p-4">
            <p className="micro-label">{tile.label}</p>
            {tile.value === null ? (
              publicState.status === "error" ? (
                <p className="tnum mt-2 text-2xl font-semibold text-muted-foreground">—</p>
              ) : (
                <Skeleton className="mt-2 h-8 w-16 rounded-md" />
              )
            ) : (
              <p className="tnum mt-1.5 text-2xl font-semibold tracking-tight sm:text-[1.7rem] sm:leading-tight">
                {formatNumber(tile.value)}
              </p>
            )}
            <p className="mt-1 text-[11px] text-muted-foreground">{tile.hint}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Community report views"
          className="inline-flex w-fit items-center gap-1 rounded-xl border border-border/70 bg-card/70 p-1"
        >
          <button
            type="button"
            aria-pressed={activeTab === "public"}
            onClick={() => setActiveTab("public")}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
              activeTab === "public"
                ? "bg-primary/12 text-primary ring-1 ring-primary/25"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Users className="size-3.5" aria-hidden="true" />
            Public reports
            {summary ? (
              <span className="tnum font-mono text-[10px] opacity-75">
                {formatNumber(summary.total)}
              </span>
            ) : null}
          </button>
          <button
            type="button"
            aria-pressed={activeTab === "mine"}
            onClick={() => setActiveTab("mine")}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
              activeTab === "mine"
                ? "bg-primary/12 text-primary ring-1 ring-primary/25"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Lock className="size-3.5" aria-hidden="true" />
            My reports
            {tokens.length > 0 ? (
              <span className="tnum rounded-full border border-violet/30 bg-violet/10 px-1.5 font-mono text-[10px] text-violet">
                {tokens.length}
              </span>
            ) : null}
          </button>
        </div>

        <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <ShieldCheck className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
          No external feed · reports stored on the NUVOR server
        </p>
      </div>

      {activeTab === "public" ? (
        <Panel>
          <PanelHeader
            icon={Users}
            title="Public reports"
            meta={
              publicState.status === "ready"
                ? `${formatNumber(publicReports.length)} shown`
                : publicState.status === "loading"
                  ? "Loading"
                  : "Unavailable"
            }
            description="Rejected reports are hidden from this list. Risk badges are the local URL heuristic score at submission time — not a moderation verdict or reputation check."
            action={
              <Select
                value={category}
                onValueChange={(value) => setCategory(value as CategoryFilter)}
              >
                <SelectTrigger
                  className="h-8 w-[176px] rounded-lg bg-background/50 text-xs dark:bg-background/50"
                  aria-label="Filter reports by category"
                  size="sm"
                >
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  {(["all", ...REPORT_CATEGORY_OPTIONS.map((option) => option.value)] as CategoryFilter[]).map(
                    (value) => (
                      <SelectItem key={value} value={value}>
                        {CATEGORY_FILTER_LABELS[value]}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            }
          />

          <div className="p-5">
            {publicState.status === "loading" ? (
              <div className="space-y-2.5">
                {[0, 1, 2, 3].map((item) => (
                  <Skeleton key={item} className="h-[108px] rounded-xl" />
                ))}
              </div>
            ) : null}

            {publicState.status === "error" ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/25 bg-destructive/[0.07] px-4 py-3.5">
                <div className="flex items-start gap-2.5 text-xs leading-relaxed">
                  <TriangleAlert
                    className="mt-0.5 size-4 shrink-0 text-destructive"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-medium text-foreground">
                      Community reports could not be loaded
                    </p>
                    <p className="mt-0.5 text-muted-foreground">{publicState.error}</p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void loadPublic()}
                >
                  <RefreshCw />
                  Retry
                </Button>
              </div>
            ) : null}

            {publicState.status === "ready" ? (
              publicReports.length > 0 ? (
                <ul className="space-y-2.5">
                  {publicReports.map((report) => (
                    <PublicReportCard key={report.id} report={report} />
                  ))}
                </ul>
              ) : category !== "all" ? (
                <EmptyPanel
                  compact
                  icon={Users}
                  title="No reports in this category"
                  description="No public reports match the selected category. Rejected reports are never listed publicly."
                  action={
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setCategory("all")}
                    >
                      Show all categories
                    </Button>
                  }
                />
              ) : (
                <EmptyPanel
                  icon={Users}
                  title="No community reports yet"
                  description="Nothing has been reported to this server yet. If you found a suspicious public URL, submit it with a category and optional private description."
                  action={
                    <Button type="button" size="sm" onClick={() => setReportOpen(true)}>
                      <Flag />
                      Report a URL
                    </Button>
                  }
                />
              )
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-muted/15 px-5 py-3 text-[11px] text-muted-foreground">
            <span className="inline-flex items-start gap-1.5">
              <Info className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
              Submitting the same URL and category again adds a confirmation instead of a
              duplicate.
            </span>
            {summary ? (
              <span>
                {formatNumber(summary.rejected)} rejected report
                {summary.rejected === 1 ? "" : "s"} hidden
              </span>
            ) : null}
          </div>
        </Panel>
      ) : (
        <Panel>
          <PanelHeader
            icon={Lock}
            title="My reports"
            meta={
              tokens.length > 0
                ? `${pluralize(tokens.length, "ownership token")} saved`
                : "No tokens saved"
            }
            description="Private owner view. Submitting a report stores an ownership token in this browser; the server returns your full URL and description only when that token is presented."
            action={
              tokens.length > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setForgetOpen(true)}
                >
                  <KeyRound />
                  Forget tokens
                </Button>
              ) : null
            }
          />

          <div className="p-5">
            {tokens.length === 0 ? (
              <EmptyPanel
                icon={KeyRound}
                title="No claimed reports in this browser"
                description="When you submit a report from this browser, an ownership token is saved locally so you can later read your full URL, private description and review status here. Reports submitted on another device or browser cannot be claimed without its token."
                action={
                  <Button type="button" size="sm" onClick={() => setReportOpen(true)}>
                    <Flag />
                    Report a URL
                  </Button>
                }
              />
            ) : null}

            {tokens.length > 0 && mineState.status === "loading" ? (
              <div className="space-y-3">
                {[0, 1].map((item) => (
                  <Skeleton key={item} className="h-[240px] rounded-xl" />
                ))}
              </div>
            ) : null}

            {tokens.length > 0 && mineState.status === "error" ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/25 bg-destructive/[0.07] px-4 py-3.5">
                <div className="flex items-start gap-2.5 text-xs leading-relaxed">
                  <TriangleAlert
                    className="mt-0.5 size-4 shrink-0 text-destructive"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-medium text-foreground">
                      Your private reports could not be loaded
                    </p>
                    <p className="mt-0.5 text-muted-foreground">{mineState.error}</p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void loadMine()}
                >
                  <RefreshCw />
                  Retry
                </Button>
              </div>
            ) : null}

            {tokens.length > 0 && mineState.status === "idle" ? (
              <div className="space-y-2.5">
                <Skeleton className="h-[240px] rounded-xl" />
              </div>
            ) : null}

            {tokens.length > 0 &&
            mineState.status === "ready" &&
            mineState.reports.length === 0 ? (
              <EmptyPanel
                compact
                icon={KeyRound}
                title="No saved reports matched your tokens"
                description={`The server did not find any reports for the ${pluralize(tokens.length, "ownership token")} stored in this browser. The server's data store may have been reset or the report may have been removed.`}
                action={
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setForgetOpen(true)}
                  >
                    Forget saved tokens
                  </Button>
                }
              />
            ) : null}

            {tokens.length > 0 &&
            mineState.status === "ready" &&
            mineState.reports.length > 0 ? (
              <ul className="space-y-3">
                {mineState.reports.map((report) => (
                  <OwnReportCard key={report.id} report={report} />
                ))}
              </ul>
            ) : null}
          </div>

          <div className="flex flex-wrap items-start gap-2 border-t border-border/60 bg-muted/15 px-5 py-3.5 text-[11px] leading-relaxed text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
            <p>
              Ownership tokens live only in this browser&rsquo;s local storage and are sent
              only to <span className="font-mono">/api/reports/mine</span> over this
              origin. Clearing browser data or pressing &ldquo;Forget tokens&rdquo; removes
              access to this private view; it does not delete the public report.
            </p>
          </div>
        </Panel>
      )}

      <div className="grid gap-3.5 md:grid-cols-3">
        <div className="panel flex items-start gap-3 p-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
            <ShieldCheck className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight">Public by design</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Other visitors see only hostname, category, status, confirmation count and
              timestamps. Never your description or full URL.
            </p>
          </div>
        </div>
        <div className="panel flex items-start gap-3 p-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
            <CheckCircle2 className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight">Moderator reviewed</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Reports start pending. A moderator can verify or reject them; rejected
              reports are hidden from the public list and labeled in your private view.
            </p>
          </div>
        </div>
        <div className="panel flex items-start gap-3 p-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
            <Info className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight">Not a verdict</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              A community report is a visitor-submitted signal. It is not a reputation
              score, and reported URLs are never opened or fetched by NUVOR.
            </p>
          </div>
        </div>
      </div>

      <ReportDialog
        open={reportOpen}
        onOpenChange={setReportOpen}
        onSubmitted={handleSubmitted}
      />

      <AlertDialog open={forgetOpen} onOpenChange={setForgetOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Forget saved report tokens?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes {pluralize(tokens.length, "ownership token")} from this
              browser. You will no longer be able to open your private report details
              here unless you have the tokens saved elsewhere. The public reports
              themselves are not deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleForgetTokens}>
              Forget tokens
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
