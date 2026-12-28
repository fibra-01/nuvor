import type { ReportCategory, ReportStatus } from "@/lib/api-client"

export const REPORT_CATEGORY_OPTIONS: Array<{
  value: ReportCategory
  label: string
  hint: string
}> = [
  {
    value: "phishing",
    label: "Phishing",
    hint: "Fake login or credential-harvesting page",
  },
  {
    value: "malware",
    label: "Malware or malicious download",
    hint: "Hosts or delivers malicious software",
  },
  {
    value: "scam_fraud",
    label: "Scam or fraud",
    hint: "Fake shops, advance-fee or payment fraud",
  },
  {
    value: "impersonation",
    label: "Brand impersonation",
    hint: "Pretends to be a brand or official body",
  },
  {
    value: "suspicious_redirect",
    label: "Suspicious redirect",
    hint: "Redirects through unexpected or deceptive pages",
  },
  {
    value: "other",
    label: "Other concern",
    hint: "Another suspicious behavior",
  },
]

export const REPORT_CATEGORY_LABELS = Object.fromEntries(
  REPORT_CATEGORY_OPTIONS.map((option) => [option.value, option.label]),
) as Record<ReportCategory, string>

export const REPORT_STATUS_META: Record<
  ReportStatus,
  { label: string; text: string; bg: string; border: string; dot: string }
> = {
  pending: {
    label: "Pending review",
    text: "text-risk-suspicious",
    bg: "bg-risk-suspicious/10",
    border: "border-risk-suspicious/30",
    dot: "bg-risk-suspicious",
  },
  verified: {
    label: "Verified by moderator",
    text: "text-risk-low",
    bg: "bg-risk-low/10",
    border: "border-risk-low/30",
    dot: "bg-risk-low",
  },
  rejected: {
    label: "Rejected",
    text: "text-muted-foreground",
    bg: "bg-muted/60",
    border: "border-border",
    dot: "bg-muted-foreground",
  },
}
