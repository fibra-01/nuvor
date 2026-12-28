import { useEffect, useState, type FormEvent } from "react"
import {
  ChevronRight,
  Clock3,
  EyeOff,
  Loader2,
  Lock,
  MessageSquareText,
  MessageSquareWarning,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react"
import { Link, useSearchParams } from "react-router"

import { EmptyPanel } from "@/components/nuvor/empty-panel"
import { MessageReport } from "@/components/nuvor/message-report"
import { PageHeader } from "@/components/nuvor/page-header"
import { Panel, PanelHeader } from "@/components/nuvor/panel"
import { RiskBadge } from "@/components/nuvor/risk"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { ApiError, analyzeMessage, type MessageScanResult } from "@/lib/api-client"
import { formatNumber, relativeTime } from "@/lib/format"
import { addMessageScan, useHistory } from "@/lib/history-store"
import { useSettings } from "@/lib/settings-store"

const MAX_MESSAGE_LENGTH = 8000

const SYNTHETIC_SAMPLES = [
  {
    label: "scam example",
    text: "URGENT: Your bank account will be suspended within 24 hours. Verify your account at http://paypal-secure-login.example/verify and share the one-time code we sent. Do not tell anyone. Reply with YES.",
  },
  {
    label: "ordinary example",
    text: "Hi, I'll be home around 7. Could you pick up some milk on your way back? Thanks!",
  },
]

type ActiveMessage = {
  id: string
  result: MessageScanResult
  excerpt: string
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

export function MessageGuardPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const history = useHistory()
  const { showMessageExcerpt } = useSettings()

  const [text, setText] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [active, setActive] = useState<ActiveMessage | null>(null)
  const [missingScan, setMissingScan] = useState(false)

  const scanParam = searchParams.get("scan")

  useEffect(() => {
    if (!scanParam) {
      setMissingScan(false)
      return
    }
    if (active?.id === scanParam) return
    const entry = history.messageScans.find((item) => item.id === scanParam)
    if (entry) {
      setActive({ id: entry.id, result: entry.result, excerpt: entry.excerpt })
      setMissingScan(false)
    } else {
      setMissingScan(true)
    }
  }, [scanParam, history.messageScans, active?.id])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting) return
    const trimmed = text.trim()
    if (!trimmed) {
      setFormError("Paste a message to analyze.")
      return
    }
    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      setFormError(
        `Message is too long. The maximum is ${formatNumber(MAX_MESSAGE_LENGTH)} characters.`,
      )
      return
    }

    setSubmitting(true)
    setFormError(null)
    setMissingScan(false)
    try {
      const result = await analyzeMessage(trimmed)
      const entry = addMessageScan(trimmed, result)
      setActive({ id: entry.id, result, excerpt: entry.excerpt })
      setSearchParams({ scan: entry.id }, { replace: true })
    } catch (cause) {
      setFormError(
        cause instanceof ApiError
          ? cause.message
          : "The message could not be analyzed. Please try again.",
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleSample = (sample: string) => {
    setText(sample)
    setFormError(null)
    setMissingScan(false)
  }

  const handleNew = () => {
    setActive(null)
    setText("")
    setFormError(null)
    setMissingScan(false)
    setSearchParams({}, { replace: true })
  }

  const recentScans = history.messageScans.slice(0, 5)

  return (
    <>
      <PageHeader
        eyebrow="MessageGuard · Message analysis"
        title="Analyze a suspicious message"
        description="Paste an email, SMS or chat message. A local rule engine looks for common scam patterns such as urgency, secrecy, payment demands and credential requests. AI is not used and links are never opened."
      />

      <Panel className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute -top-24 right-0 h-56 w-[28rem] bg-[radial-gradient(ellipse_at_top_right,var(--glow-violet),transparent_68%)]"
          aria-hidden="true"
        />
        <div className="accent-rule h-px w-full opacity-80" aria-hidden="true" />
        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="relative space-y-4 p-5 sm:p-6"
          noValidate
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="messageguard-text" className="micro-label text-primary">
              Message text
            </label>
            <span
              className={
                text.length > MAX_MESSAGE_LENGTH
                  ? "font-mono text-[10px] text-destructive"
                  : "font-mono text-[10px] tracking-wide text-muted-foreground"
              }
            >
              {formatNumber(text.length)} / {formatNumber(MAX_MESSAGE_LENGTH)} characters
            </span>
          </div>

          <Textarea
            id="messageguard-text"
            value={text}
            onChange={(event) => {
              setText(event.target.value)
              if (formError) setFormError(null)
            }}
            placeholder="Paste the full message here, including any sender wording, links or requests for payment or codes…"
            rows={7}
            maxLength={MAX_MESSAGE_LENGTH}
            disabled={submitting}
            aria-invalid={formError ? true : undefined}
            aria-describedby={formError ? "messageguard-error" : undefined}
            className="min-h-[176px] resize-y rounded-xl border-border/80 bg-background/50 p-3.5 text-sm leading-relaxed shadow-inner placeholder:text-muted-foreground/80 focus-visible:border-primary/60 focus-visible:ring-primary/25 dark:bg-background/50"
          />

          {formError ? (
            <div
              id="messageguard-error"
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs leading-relaxed text-destructive"
            >
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="submit"
                size="lg"
                className="h-10 rounded-xl px-5 shadow-[0_0_28px_-10px_var(--primary)]"
                disabled={submitting}
              >
                {submitting ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <MessageSquareText />
                )}
                {submitting ? "Analyzing…" : "Analyze message"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setText("")
                  setFormError(null)
                }}
                disabled={submitting || text.length === 0}
              >
                Clear text
              </Button>
            </div>

            <span className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
                Synthetic examples
              </span>
              {SYNTHETIC_SAMPLES.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => handleSample(sample.text)}
                  disabled={submitting}
                  className="rounded-full border border-border/70 bg-muted/30 px-2.5 py-1 font-mono text-[10px] text-muted-foreground transition-colors outline-none hover:border-primary/35 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 disabled:opacity-50"
                >
                  {sample.label}
                </button>
              ))}
            </span>
          </div>

          <p className="text-[11px] leading-relaxed text-muted-foreground">
            The message is analyzed in memory by the local API and is not saved on the server.
            Only a short excerpt is kept in this browser&rsquo;s history.
          </p>
        </form>
      </Panel>

      {missingScan && !active ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-risk-suspicious/30 bg-risk-suspicious/[0.07] px-4 py-3 text-xs leading-relaxed text-muted-foreground"
        >
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-risk-suspicious" aria-hidden="true" />
          <p>
            The requested saved message analysis was not found in this browser&rsquo;s history.
            It may have been removed or created in a different browser.
          </p>
        </div>
      ) : null}

      {active ? (
        <>
          <MessageReport
            key={active.id}
            result={active.result}
            excerpt={active.excerpt}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>Analysis {active.id} · saved to your local history</span>
            <Button type="button" variant="ghost" size="xs" onClick={handleNew}>
              Start a new message analysis
            </Button>
          </div>
        </>
      ) : (
        <>
          <div className="grid gap-3.5 md:grid-cols-3">
            <InfoTile icon={ShieldCheck} title="Rule-based and local">
              A deterministic rule engine matches pressure, secrecy, impersonation, payment,
              credential and link patterns. No AI provider is contacted.
            </InfoTile>
            <InfoTile icon={EyeOff} title="Links are never opened">
              Full links found in the message are extracted as plain text and checked with the
              same local heuristics as LinkGuard — never requested or followed.
            </InfoTile>
            <InfoTile icon={Lock} title="Private by design">
              Your message is analyzed in memory and not stored on the server. History keeps
              only a short excerpt in this browser.
            </InfoTile>
          </div>

          <Panel>
            <PanelHeader
              icon={Clock3}
              title="Recent message analyses"
              meta={
                history.messageScans.length > 0
                  ? `${history.messageScans.length} saved`
                  : "Empty"
              }
              description={
                showMessageExcerpt
                  ? "Stored only in this browser. Select a row to reopen its saved result."
                  : "Message excerpts are hidden by your Settings preference. Select a row to reopen its saved result."
              }
            />
            {recentScans.length === 0 ? (
              <div className="p-4">
                <EmptyPanel
                  compact
                  icon={MessageSquareWarning}
                  title="No messages analyzed yet"
                  description="Paste an SMS, email or chat message above and run an analysis. Results stay in your local history."
                />
              </div>
            ) : (
              <ul className="divide-y divide-border/50">
                {recentScans.map((entry) => (
                  <li key={entry.id}>
                    <Link
                      to={`/messageguard?scan=${encodeURIComponent(entry.id)}`}
                      className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-muted/25"
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40 text-muted-foreground">
                        <MessageSquareText className="size-3.5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium sm:text-[0.8rem]">
                          {showMessageExcerpt
                            ? entry.excerpt
                            : "Message excerpt hidden in settings"}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-muted-foreground">
                          {entry.result.indicatorCount === 0
                            ? "No patterns matched"
                            : `${entry.result.indicatorCount} pattern${entry.result.indicatorCount === 1 ? "" : "s"} matched`}{" "}
                          · {relativeTime(entry.createdAt)}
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
    </>
  )
}
