import {
  CircleSlash2,
  Info,
  Link2,
  ListChecks,
  MessageSquareText,
  TriangleAlert,
} from "lucide-react"

import { IndicatorList, type IndicatorView } from "@/components/nuvor/indicators"
import { Panel, PanelHeader } from "@/components/nuvor/panel"
import { RiskBadge, RiskGauge } from "@/components/nuvor/risk"
import type { MessageScanResult } from "@/lib/api-client"
import { formatDateTime, formatNumber } from "@/lib/format"
import { RISK_TONES } from "@/lib/risk"
import { cn } from "@/lib/utils"

function toIndicatorViews(result: MessageScanResult): IndicatorView[] {
  return result.indicators.map((indicator) => ({
    key: indicator.code,
    title: indicator.title,
    severity: indicator.severity,
    explanation: indicator.explanation,
    categoryLabel: indicator.categoryLabel,
    weight: indicator.weight,
    evidence: indicator.evidence,
  }))
}

type MessageReportProps = {
  result: MessageScanResult
  excerpt?: string
  className?: string
}

export function MessageReport({ result, excerpt, className }: MessageReportProps) {
  const indicators = toIndicatorViews(result)
  const hasIndicators = indicators.length > 0
  const hasUrls = result.extractedUrls.length > 0

  return (
    <div className={cn("space-y-4", className)}>
      <Panel>
        <div className="accent-rule h-px w-full opacity-80" aria-hidden="true" />
        <div className="p-5 sm:p-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="micro-label text-primary">Message analysis result</span>
                <RiskBadge level={result.riskLevel} label={result.riskLabel} />
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] text-muted-foreground">
                  <CircleSlash2 className="size-3" aria-hidden="true" />
                  Local heuristics · AI not used
                </span>
              </div>

              <p className="max-w-2xl text-sm leading-relaxed text-foreground/90">
                {result.assessment}
              </p>

              <div className="grid max-w-md grid-cols-3 gap-2.5">
                {[
                  { label: "Characters", value: result.stats.characters },
                  { label: "Words", value: result.stats.words },
                  { label: "Links found", value: result.stats.links },
                ].map((stat) => (
                  <div key={stat.label} className="inset-surface px-3 py-2">
                    <p className="micro-label">{stat.label}</p>
                    <p className="tnum mt-1 text-base font-semibold tracking-tight">
                      {formatNumber(stat.value)}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-border/70 bg-muted/30 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                <p>
                  Rule-based result only. No AI provider was contacted and links in the message
                  were not opened. Patterns can be missed or appear in legitimate messages — a
                  low score does not guarantee the message is safe.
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

          {excerpt ? (
            <div className="inset-surface mt-5 p-3.5">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <p className="micro-label">Message excerpt</p>
                <span className="text-[10px] text-muted-foreground">
                  Excerpt only — full message text is not saved
                </span>
              </div>
              <p className="text-sm leading-relaxed break-words text-foreground/85">
                &ldquo;{excerpt}&rdquo;
              </p>
            </div>
          ) : null}

          {result.categories.length > 0 ? (
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              <span className="micro-label mr-1">Signals by category</span>
              {result.categories.map((category) => (
                <span
                  key={category.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-0.5 text-[11px] text-foreground/85"
                >
                  {category.label}
                  <span className="tnum font-mono text-[10px] text-primary">{category.count}</span>
                </span>
              ))}
            </div>
          ) : null}

          <p className="mt-4 text-[11px] text-muted-foreground">
            Analyzed {formatDateTime(result.analyzedAt)} · MessageGuard heuristic rules · method:{" "}
            {result.method}
          </p>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-12">
        <Panel className="lg:col-span-7">
          <PanelHeader
            icon={TriangleAlert}
            title="Matched scam patterns"
            meta={hasIndicators ? `${indicators.length} matched` : "No matches"}
            description="Patterns matched locally in the message text. Each match shows a short excerpt as evidence."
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
                      No common scam patterns matched
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      The message did not match any of MessageGuard&rsquo;s heuristic rules. That
                      does not guarantee it is legitimate — novel wording, images or links
                      without a full URL can still be risky. Verify unexpected requests through
                      an official channel.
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
              icon={Link2}
              title="Links in the message"
              meta={hasUrls ? `${result.extractedUrls.length} found` : "None found"}
              description="Displayed as plain text only. NUVOR did not open or follow them."
            />
            <div className="p-5">
              {hasUrls ? (
                <ul className="space-y-3">
                  {result.extractedUrls.map((entry, index) => (
                    <li key={`${entry.url}-${index}`} className="inset-surface p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold break-all">
                          {entry.hostname}
                        </span>
                        <RiskBadge level={entry.riskLevel} label={entry.riskLabel} size="sm" />
                      </div>
                      <p className="mt-1.5 font-mono text-[11px] leading-relaxed break-all text-muted-foreground select-all">
                        {entry.url}
                      </p>
                      {entry.indicatorTitles.length > 0 ? (
                        <ul className="mt-2.5 space-y-1">
                          {entry.indicatorTitles.map((title) => (
                            <li
                              key={title}
                              className="flex items-start gap-2 text-xs leading-relaxed text-foreground/80"
                            >
                              <span
                                className="mt-1.5 size-1 shrink-0 rounded-full"
                                style={{
                                  backgroundColor: RISK_TONES[entry.riskLevel].color,
                                }}
                                aria-hidden="true"
                              />
                              {title}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-xs text-muted-foreground">
                          No local warning signs found in this URL. It was not opened.
                        </p>
                      )}
                      <p className="mt-2 font-mono text-[10px] text-muted-foreground">
                        Not opened · heuristic score {entry.riskScore}/100
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  No full <span className="font-mono text-xs">http(s)://</span> or{" "}
                  <span className="font-mono text-xs">www.</span> links were detected in the
                  message text. Bare domains or obfuscated links may not be extracted.
                </p>
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              icon={ListChecks}
              title="Recommended actions"
              meta="Defensive steps"
            />
            <ol className="space-y-3 p-5">
              {result.recommendations.map((action, index) => (
                <li
                  key={action}
                  className="flex items-start gap-3 text-sm leading-relaxed text-foreground/90"
                >
                  <span className="tnum mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border border-primary/25 bg-primary/10 font-mono text-[10px] font-semibold text-primary">
                    {index + 1}
                  </span>
                  <span>{action}</span>
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </div>
  )
}

export function MessageGuardIcon({ className }: { className?: string }) {
  return <MessageSquareText className={className} />
}
