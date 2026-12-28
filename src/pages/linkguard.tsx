import { useEffect, useState, type FormEvent } from "react"
import {
  ChevronRight,
  Clock3,
  EyeOff,
  Link2,
  Loader2,
  ScanSearch,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react"
import { Link, useSearchParams } from "react-router"

import { CopyButton } from "@/components/nuvor/copy-button"
import { EmptyPanel } from "@/components/nuvor/empty-panel"
import { PageHeader } from "@/components/nuvor/page-header"
import { Panel, PanelHeader } from "@/components/nuvor/panel"
import { ReportDialog } from "@/components/nuvor/report-dialog"
import { RiskBadge } from "@/components/nuvor/risk"
import {
  UrlReport,
  type AiExplanationState,
} from "@/components/nuvor/url-report"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useHealth } from "@/hooks/use-health"
import {
  ApiError,
  explainScan,
  scanUrl,
  type ScanResult,
} from "@/lib/api-client"
import { relativeTime } from "@/lib/format"
import { addUrlScan, useHistory } from "@/lib/history-store"
import { cn } from "@/lib/utils"

const SYNTHETIC_EXAMPLES = [
  {
    label: "risky example",
    url: "http://paypal-secure-login.example/verify?session=%31%32%33",
  },
  {
    label: "plain example",
    url: "https://www.example.com/account?id=7",
  },
]

type ActiveScan = {
  id: string
  input: string
  result: ScanResult
}

function InfoTile({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="panel flex items-start gap-3 p-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold tracking-tight">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{children}</p>
      </div>
    </div>
  )
}

export function LinkGuardPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const history = useHistory()
  const { status: healthStatus, data: health } = useHealth()

  const [input, setInput] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [active, setActive] = useState<ActiveScan | null>(null)
  const [ai, setAi] = useState<AiExplanationState>({ status: "idle" })
  const [missingScan, setMissingScan] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)

  const scanParam = searchParams.get("scan")

  // Load a saved result when arriving from search, the dashboard or history.
  useEffect(() => {
    if (!scanParam) {
      setMissingScan(false)
      return
    }
    if (active?.id === scanParam) return
    const entry = history.urlScans.find((item) => item.id === scanParam)
    if (entry) {
      setActive({ id: entry.id, input: entry.input, result: entry.result })
      setAi({ status: "idle" })
      setMissingScan(false)
    } else {
      setMissingScan(true)
    }
  }, [scanParam, history.urlScans, active?.id])

  const aiFeature = health?.features?.aiExplanation
  const aiEnabled =
    healthStatus === "online" ? Boolean(aiFeature?.enabled) : undefined
  const aiModel = aiFeature?.model ?? null

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting) return
    const trimmed = input.trim()
    if (!trimmed) {
      setFormError("Enter a URL or domain name to inspect.")
      return
    }
    if (trimmed.length > 2048) {
      setFormError("That URL is too long. The maximum length is 2,048 characters.")
      return
    }

    setSubmitting(true)
    setFormError(null)
    setMissingScan(false)
    try {
      const result = await scanUrl(trimmed)
      const entry = addUrlScan(trimmed, result)
      setActive({ id: entry.id, input: trimmed, result })
      setAi({ status: "idle" })
      setSearchParams({ scan: entry.id }, { replace: true })
    } catch (cause) {
      setFormError(
        cause instanceof ApiError
          ? cause.message
          : "The URL could not be analyzed. Please try again.",
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleExplain = async () => {
    if (!active || ai.status === "loading") return
    setAi({ status: "loading" })
    try {
      const protocol =
        active.result.protocol === "http:" ? "http:" : "https:"
      const explanation = await explainScan({
        hostname: active.result.hostname,
        protocol,
        indicators: active.result.indicators,
        assessment: active.result.assessment,
      })
      setAi({ status: "success", text: explanation })
    } catch (cause) {
      setAi({
        status: "error",
        error:
          cause instanceof ApiError
            ? cause.message
            : "The AI explanation request failed. Please try again.",
      })
    }
  }

  const handleExample = (url: string) => {
    setInput(url)
    setFormError(null)
    setMissingScan(false)
  }

  const recentScans = history.urlScans.slice(0, 5)

  return (
    <>
      <PageHeader
        eyebrow="LinkGuard · URL inspection"
        title="Inspect a suspicious link"
        description="Local heuristics highlight structural warning signs in a URL. NUVOR never opens the submitted link and no reputation feed is connected — a low score is not a safety verdict."
      />

      <Panel className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute -top-24 right-0 h-56 w-[28rem] bg-[radial-gradient(ellipse_at_top_right,var(--glow-cyan),transparent_68%)]"
          aria-hidden="true"
        />
        <div className="accent-rule h-px w-full opacity-80" aria-hidden="true" />
        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="relative space-y-4 p-5 sm:p-6"
          noValidate
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="linkguard-url" className="micro-label text-primary">
              URL or domain to analyze
            </label>
            <span className="font-mono text-[10px] tracking-wide text-muted-foreground">
              HTTP / HTTPS only · max 2,048 characters
            </span>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative min-w-0 flex-1">
              <Link2
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="linkguard-url"
                value={input}
                onChange={(event) => {
                  setInput(event.target.value)
                  if (formError) setFormError(null)
                }}
                placeholder="https://example.com/login?id=..."
                className="h-11 w-full rounded-xl border-border/80 bg-background/50 pr-3.5 pl-10 font-mono text-sm shadow-inner placeholder:font-sans placeholder:text-muted-foreground/80 focus-visible:border-primary/60 focus-visible:ring-primary/25 dark:bg-background/50"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                inputMode="url"
                maxLength={2048}
                disabled={submitting}
                aria-invalid={formError ? true : undefined}
                aria-describedby={formError ? "linkguard-error" : undefined}
              />
            </div>
            <Button
              type="submit"
              size="lg"
              className="h-11 shrink-0 rounded-xl px-5 shadow-[0_0_28px_-10px_var(--primary)]"
              disabled={submitting}
            >
              {submitting ? (
                <Loader2 className="animate-spin" />
              ) : (
                <ScanSearch />
              )}
              {submitting ? "Analyzing…" : "Analyze URL"}
            </Button>
          </div>

          {formError ? (
            <div
              id="linkguard-error"
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs leading-relaxed text-destructive"
            >
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
              Never opened · deterministic heuristics · reputation not checked
            </span>
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] tracking-wider uppercase">
                Synthetic examples
              </span>
              {SYNTHETIC_EXAMPLES.map((example) => (
                <button
                  key={example.url}
                  type="button"
                  onClick={() => handleExample(example.url)}
                  disabled={submitting}
                  className="rounded-full border border-border/70 bg-muted/30 px-2.5 py-1 font-mono text-[10px] text-muted-foreground transition-colors outline-none hover:border-primary/35 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 disabled:opacity-50"
                  title={example.url}
                >
                  {example.label}
                </button>
              ))}
            </span>
          </div>
        </form>
      </Panel>

      {missingScan && !active ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-risk-suspicious/30 bg-risk-suspicious/[0.07] px-4 py-3 text-xs leading-relaxed text-muted-foreground"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-risk-suspicious" aria-hidden="true" />
          <p>
            The requested saved scan was not found in this browser&rsquo;s history. It may have
            been removed or created in a different browser.
          </p>
        </div>
      ) : null}

      {active ? (
        <UrlReport
          key={active.id}
          result={active.result}
          input={active.input}
          ai={ai}
          aiEnabled={aiEnabled}
          aiModel={aiModel}
          onExplain={() => void handleExplain()}
          onReport={() => setReportOpen(true)}
        />
      ) : (
        <>
          <div className="grid gap-3.5 md:grid-cols-3">
            <InfoTile icon={ShieldCheck} title="Heuristic only">
              Scores come from deterministic URL rules. No external reputation or blocklist
              feed is connected, so a low score never proves a site is safe.
            </InfoTile>
            <InfoTile icon={EyeOff} title="Nothing is opened">
              NUVOR never requests the submitted URL, loads its content or follows redirects.
              You can inspect a link without visiting it.
            </InfoTile>
            <InfoTile icon={Clock3} title="Saved in this browser">
              Each analysis is stored in local history so you can reopen it, compare results
              and export your data at any time.
            </InfoTile>
          </div>

          <Panel>
            <PanelHeader
              icon={Clock3}
              title="Recent URL scans"
              meta={
                history.urlScans.length > 0
                  ? `${history.urlScans.length} saved`
                  : "Empty"
              }
              description="Stored only in this browser. Select a row to reopen its saved result."
            />
            {recentScans.length === 0 ? (
              <div className="p-4">
                <EmptyPanel
                  compact
                  icon={ScanSearch}
                  title="No URL scans yet"
                  description="Paste a link in the field above and run an analysis. Results will stay available here in your local history."
                />
              </div>
            ) : (
              <ul className="divide-y divide-border/50">
                {recentScans.map((entry) => (
                  <li key={entry.id}>
                    <Link
                      to={`/linkguard?scan=${encodeURIComponent(entry.id)}`}
                      className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-muted/25"
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40 text-muted-foreground">
                        <Link2 className="size-3.5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-mono text-xs font-medium">
                          {entry.result.hostname}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                          {entry.input} · {relativeTime(entry.createdAt)}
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
        </>
      )}

      {active ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span>
            Result {active.id} · also available under{" "}
            <Link to="/history" className="text-primary underline-offset-4 hover:underline">
              Scan History
            </Link>
          </span>
          <CopyButton
            value={active.result.normalizedUrl}
            label="Copy normalized URL"
            variant="ghost"
            size="xs"
          />
        </div>
      ) : null}

      <ReportDialog
        open={reportOpen}
        onOpenChange={setReportOpen}
        defaultUrl={active?.result.normalizedUrl}
      />
    </>
  )
}
