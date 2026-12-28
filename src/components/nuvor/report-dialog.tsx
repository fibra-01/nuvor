import { useEffect, useState, type FormEvent } from "react"
import { CheckCircle2, Flag, Loader2, ShieldCheck, TriangleAlert } from "lucide-react"
import { useNavigate } from "react-router"
import { toast } from "sonner"

import { RiskBadge } from "@/components/nuvor/risk"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  ApiError,
  submitReport,
  type PublicReport,
  type ReportCategory,
} from "@/lib/api-client"
import {
  REPORT_CATEGORY_LABELS,
  REPORT_CATEGORY_OPTIONS,
} from "@/lib/report-meta"
import { addReportToken } from "@/lib/reports-store"

const MAX_DESCRIPTION = 500

type SubmitResult = {
  message: string
  report: PublicReport
  duplicate: boolean
  tokenSaved: boolean
}

type ReportDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultUrl?: string
  defaultCategory?: ReportCategory
  /** Called after the server accepts or confirms a report. */
  onSubmitted?: () => void
}

export function ReportDialog({
  open,
  onOpenChange,
  defaultUrl,
  defaultCategory,
  onSubmitted,
}: ReportDialogProps) {
  const navigate = useNavigate()
  const [url, setUrl] = useState(defaultUrl ?? "")
  const [category, setCategory] = useState<ReportCategory>(defaultCategory ?? "phishing")
  const [description, setDescription] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<SubmitResult | null>(null)

  // Reset whenever the dialog opens so stale input or results never leak across opens.
  useEffect(() => {
    if (!open) return
    setUrl(defaultUrl ?? "")
    setCategory(defaultCategory ?? "phishing")
    setDescription("")
    setSubmitting(false)
    setError(null)
    setResult(null)
  }, [open, defaultUrl, defaultCategory])

  const selectedOption = REPORT_CATEGORY_OPTIONS.find(
    (option) => option.value === category,
  )
  const trimmedDescription = description.trim()

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting) return
    setError(null)

    const trimmedUrl = url.trim()
    if (!trimmedUrl) {
      setError("Enter the URL you want to report.")
      return
    }
    if (trimmedDescription.length > 0 && trimmedDescription.length < 10) {
      setError(
        "Add at least 10 characters of description, or leave the description blank.",
      )
      return
    }

    setSubmitting(true)
    try {
      const response = await submitReport({
        url: trimmedUrl,
        category,
        ...(trimmedDescription ? { description: trimmedDescription } : {}),
      })

      let tokenSaved = false
      if (response.ownershipToken) {
        addReportToken(response.ownershipToken)
        tokenSaved = true
      }
      setResult({
        message: response.message,
        report: response.report,
        duplicate: response.duplicate,
        tokenSaved,
      })
      toast.success(
        response.duplicate
          ? "Confirmation added to an existing report"
          : "Report submitted to the server",
      )
      onSubmitted?.()
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : "The report could not be submitted. Please try again.",
      )
    } finally {
      setSubmitting(false)
    }
  }

  const goToCommunity = () => {
    onOpenChange(false)
    navigate("/community")
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg" data-report-dialog>
        {result ? (
          <>
            <DialogHeader>
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-xl border border-risk-low/25 bg-risk-low/10 text-risk-low">
                  <CheckCircle2 className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <DialogTitle className="text-base font-semibold">
                    {result.duplicate ? "Confirmation recorded" : "Report submitted"}
                  </DialogTitle>
                  <DialogDescription className="mt-1 text-xs">
                    {result.duplicate
                      ? "An active report already existed for this URL and category."
                      : "Saved to the server's community report store."}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="space-y-3">
              <div className="inset-surface space-y-2.5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold break-all">
                    {result.report.hostname}
                  </span>
                  <RiskBadge level={result.report.riskLevel} size="sm" />
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="rounded-full border border-border bg-muted/40 px-2.5 py-0.5">
                    {result.report.categoryLabel}
                  </span>
                  <span className="rounded-full border border-risk-suspicious/30 bg-risk-suspicious/10 px-2.5 py-0.5 text-risk-suspicious">
                    {result.report.statusLabel}
                  </span>
                  <span className="rounded-full border border-border bg-muted/40 px-2.5 py-0.5 text-muted-foreground">
                    {result.report.confirmations === 1
                      ? "1 confirmation"
                      : `${result.report.confirmations} confirmations`}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {result.message}
                </p>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-border/70 bg-muted/30 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
                <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                <p>
                  Only the hostname, category, status and confirmation count are shown publicly.
                  Your description and full URL remain private.
                  {result.tokenSaved
                    ? " An ownership token was saved in this browser so you can read your private report under Community → My reports."
                    : ""}
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Close
              </Button>
              <Button type="button" onClick={goToCommunity}>
                Open community reports
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={(event) => void handleSubmit(event)} noValidate>
            <DialogHeader>
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
                  <Flag className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <DialogTitle className="text-base font-semibold">Report a URL</DialogTitle>
                  <DialogDescription className="mt-1 text-xs">
                    Share a suspicious public URL with the NUVOR community. Reports are reviewed
                    by a moderator and start as pending.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="report-url">URL or domain</Label>
                <Input
                  id="report-url"
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder="https://example.com/login"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={2048}
                  disabled={submitting}
                />
                <p className="text-[11px] text-muted-foreground">
                  Public websites only. Localhost, private-network addresses and raw private IPs
                  are rejected. The URL is not opened.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="report-category">Category</Label>
                <Select
                  value={category}
                  onValueChange={(value) => setCategory(value as ReportCategory)}
                  disabled={submitting}
                >
                  <SelectTrigger id="report-category" className="w-full">
                    <SelectValue placeholder="Choose a category" />
                  </SelectTrigger>
                  <SelectContent>
                    {REPORT_CATEGORY_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedOption ? (
                  <p className="text-[11px] text-muted-foreground">{selectedOption.hint}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="report-description">
                    Description <span className="font-normal text-muted-foreground">(optional, private)</span>
                  </Label>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {trimmedDescription.length}/{MAX_DESCRIPTION}
                  </span>
                </div>
                <Textarea
                  id="report-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="What did you notice? For example: a fake login page that asked for card details."
                  rows={4}
                  maxLength={MAX_DESCRIPTION}
                  disabled={submitting}
                  className="resize-y"
                />
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  Private: your description is not shown in the public listing. Leave blank or
                  write at least 10 characters. It stays readable only from this browser with
                  the ownership token saved on submit.
                </p>
              </div>

              <div className="inset-surface px-3 py-2.5 text-[11px] leading-relaxed text-muted-foreground">
                Public listing shows only hostname, category, status, confirmation count and
                timestamps. Submitting the same URL and category again adds a confirmation
                instead of creating a duplicate.
              </div>

              {error ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs leading-relaxed text-destructive"
                >
                  <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              ) : null}
            </div>

            <DialogFooter className="mt-5">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Flag />
                )}
                {submitting ? "Submitting…" : "Submit report"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
