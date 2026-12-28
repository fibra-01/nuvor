import {
  CircleSlash2,
  Globe2,
  Info,
  ListChecks,
  Loader2,
  Sparkles,
  TriangleAlert,
} from "lucide-react"

import { CopyButton } from "@/components/nuvor/copy-button"
import { IndicatorList, type IndicatorView } from "@/components/nuvor/indicators"
import { Panel, PanelHeader } from "@/components/nuvor/panel"
import { RiskBadge, RiskGauge } from "@/components/nuvor/risk"
import { Button } from "@/components/ui/button"
import type { ScanIndicator, ScanResult } from "@/lib/api-client"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"

export type AiExplanationState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; text: string }
  | { status: "error"; error: string }

const INDICATOR_CATEGORY_LABELS: Record<ScanIndicator["category"], string> = {
  transport: "Transport",
  domain: "Domain",
  structure: "URL structure",
  redirect: "Redirect",
}

function toIndicatorViews(details: ScanIndicator[]): IndicatorView[] {
  return details.map((indicator) => ({
    key: indicator.code,
    title: indicator.title,
    severity: indicator.severity,
    explanation: indicator.explanation,
    recommendation: indicator.recommendation,
    weight: indicator.weight,
    categoryLabel: INDICATOR_CATEGORY_LABELS[indicator.category] ?? indicator.category,
  }))
}

type UrlReportProps = {
  result: ScanResult
  /** The raw text the visitor submitted, when different from the normalized URL. */
  input?: string
  ai?: AiExplanationState
  aiEnabled?: boolean
  aiModel?: string | null
  onExplain?: () => void
  onReport?: () => void
  className?: string
}

export function UrlReport({
  result,
  input,
  ai,
  aiEnabled,
  aiModel,
  onExplain,
  onReport,
  className,
}: UrlReportProps) {
  const domain = result.domain
  const indicators = toIndicatorViews(result.indicatorDetails)
  const hasIndicators = indicators.length > 0

  const structureRows: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: "Root domain", value: domain.rootDomain || "None", mono: true },
    { label: "Subdomain", value: domain.subdomain || "None", mono: Boolean(domain.subdomain) },
    { label: "TLD", value: domain.tld ? `.${domain.tld}` : "None", mono: Boolean(domain.tld) },
    {
      label: "Scheme",
      value: domain.isHttps ? "HTTPS" : "HTTP (not encrypted)",
      mono: true,
    },
    { label: "Port", value: domain.port || "Default", mono: true },
    { label: "Hostname labels", value: domain.isIpAddress ? "IP literal" : `${domain.hostname.split(".").length}`, mono: true },
    { label: "URL length", value: `${domain.urlLength} chars`, mono: true },
    { label: "Query string", value: domain.hasQuery ? "Present" : "None" },
    { label: "Fragment", value: domain.hasFragment ? "Present" : "None" },
    { label: "Punycode", value: domain.isPunycode ? "Detected" : "Not detected" },
  ]

  return (
    <div className={cn("space-y-4", className)}>
      <Panel>
        <div className="accent-rule h-px w-full opacity-80" aria-hidden="true" />
        <div className="p-5 sm:p-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="micro-label text-primary">URL analysis result</span>
                <RiskBadge level={result.riskLevel} label={result.riskLabel} />
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] text-muted-foreground">
                  <CircleSlash2 className="size-3" aria-hidden="true" />
                  Reputation not checked
                </span>
              </div>

              <div>
                <p className="font-mono text-lg font-semibold tracking-tight break-all sm:text-xl">
                  {result.hostname}
                </p>
                {input && input !== result.normalizedUrl ? (
                  <p className="mt-1 font-mono text-[11px] break-all text-muted-foreground">
                    Submitted: {input}
                  </p>
                ) : null}
              </div>

              <p className="max-w-2xl text-sm leading-relaxed text-foreground/90">
                {result.assessment}
              </p>

              <div className="flex items-start gap-2.5 rounded-lg border border-border/70 bg-muted/30 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                <p>
                  Heuristic result only. NUVOR did not open this URL, did not inspect the page
                  and did not check an external reputation feed. A low score does not establish
                  that the site is safe.
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-col items-center gap-2 self-center md:self-start md:pl-4">
              <RiskGauge
                score={result.riskScore}
                level={result.riskLevel}
                label={result.riskLabel}
              />
              <span className="micro-label">Heuristic score</span>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <CopyButton value={result.normalizedUrl} label="Copy URL" />
            {onExplain ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onExplain}
                disabled={aiEnabled === false || ai?.status === "loading"}
              >
                {ai?.status === "loading" ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Sparkles />
                )}
                {ai?.status === "loading" ? "Generating explanation…" : "Explain with AI"}
              </Button>
            ) : null}
            {onReport ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onReport}
                className="text-muted-foreground hover:text-foreground"
              >
                <TriangleAlert />
                Report URL
              </Button>
            ) : null}
            {onExplain && aiEnabled === false ? (
              <span className="text-[11px] text-muted-foreground">
                AI explanations are disabled on this server.
              </span>
            ) : null}
          </div>

          {ai?.status === "error" ? (
            <div
              role="alert"
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
            >
              <span className="flex items-start gap-2">
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span>
                  <span className="font-medium">AI explanation failed. </span>
                  {ai.error}
                </span>
              </span>
              <Button type="button" variant="outline" size="xs" onClick={onExplain}>
                Try again
              </Button>
            </div>
          ) : null}

          {ai?.status === "success" ? (
            <div
              className="mt-4 rounded-xl border border-primary/25 bg-primary/[0.045] p-4"
              data-ai-explanation
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-md bg-primary/15 text-primary">
                  <Sparkles className="size-3.5" aria-hidden="true" />
                </span>
                <p className="text-xs font-semibold tracking-tight">AI-generated explanation</p>
                <span className="micro-label">
                  {aiModel ? `Nebius Token Factory · ${aiModel}` : "Nebius Token Factory"}
                </span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                Generated by the configured AI provider from this scan&rsquo;s indicators.
                Explanatory text only — it does not verify reputation or turn this heuristic
                result into a safety verdict.
              </p>
              <div className="mt-3 space-y-2 text-sm leading-relaxed whitespace-pre-wrap text-foreground/90">
                {ai.text}
              </div>
            </div>
          ) : null}

          <div className="inset-surface mt-5 p-3.5">
            <p className="micro-label mb-1.5">Normalized URL · not opened</p>
            <p className="font-mono text-xs leading-relaxed break-all text-foreground/85 select-all">
              {result.normalizedUrl}
            </p>
          </div>

          <p className="mt-3 text-[11px] text-muted-foreground">
            Scanned {formatDateTime(result.scannedAt)} · LinkGuard local heuristics · no page
            content or TLS certificate was inspected
          </p>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-12">
        <Panel className="lg:col-span-7">
          <PanelHeader
            icon={TriangleAlert}
            title="Warning signs"
            meta={hasIndicators ? `${indicators.length} matched` : "No matches"}
            description="Each pattern below was matched against the URL text itself using deterministic rules."
          />
          <div className="p-5">
            {hasIndicators ? (
              <IndicatorList indicators={indicators} />
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-muted/20 p-5">
                <div className="flex items-start gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-risk-low/25 bg-risk-low/10 text-risk-low">
                    <CircleSlash2 className="size-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold tracking-tight">
                      No local warning signs matched
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      Nothing in the URL structure matched LinkGuard&rsquo;s heuristics. This is
                      not a safety verdict: the site&rsquo;s reputation was not checked, its
                      contents were not inspected and it was not opened. Treat unsolicited
                      links with caution.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </Panel>

        <div className="space-y-4 lg:col-span-5">
          <Panel>
            <PanelHeader
              icon={ListChecks}
              title="Recommended actions"
              meta="Defensive steps"
            />
            <ol className="space-y-3 p-5">
              {result.recommendedActions.map((action, index) => (
                <li key={action} className="flex items-start gap-3 text-sm leading-relaxed text-foreground/90">
                  <span className="tnum mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border border-primary/25 bg-primary/10 font-mono text-[10px] font-semibold text-primary">
                    {index + 1}
                  </span>
                  <span>{action}</span>
                </li>
              ))}
            </ol>
          </Panel>

          <Panel>
            <PanelHeader
              icon={Globe2}
              title="URL structure"
              meta="Parsed locally"
            />
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 p-5">
              {structureRows.map((row) => (
                <div key={row.label} className="min-w-0 space-y-0.5">
                  <dt className="micro-label">{row.label}</dt>
                  <dd
                    className={cn(
                      "truncate text-sm text-foreground/90",
                      row.mono && "font-mono text-xs",
                    )}
                    title={row.value}
                  >
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="border-t border-border/60 px-5 py-3">
              <p className="truncate font-mono text-[11px] text-muted-foreground" title={domain.path}>
                Path: {domain.path}
              </p>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}
