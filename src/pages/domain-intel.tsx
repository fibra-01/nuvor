import { useState, type FormEvent } from "react"
import {
  CircleSlash2,
  Clock3,
  Copy as CopyIcon,
  Database,
  EyeOff,
  Globe2,
  Info,
  Loader2,
  Lock,
  Network,
  Search,
  ShieldAlert,
  TriangleAlert,
} from "lucide-react"

import { CopyButton } from "@/components/nuvor/copy-button"
import { EmptyPanel } from "@/components/nuvor/empty-panel"
import { PageHeader } from "@/components/nuvor/page-header"
import { Panel, PanelHeader } from "@/components/nuvor/panel"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  ApiError,
  lookupDomain,
  type DnsRecords,
  type DnsSection,
  type DomainLookupResult,
  type DomainProviderStatus,
} from "@/lib/api-client"
import { formatDateTime, formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"

const EXAMPLES = ["example.com", "https://www.iana.org/domains/root"]

const DNS_SECTIONS: Array<{
  key: keyof DnsRecords
  label: string
  hint: string
}> = [
  { key: "a", label: "A", hint: "IPv4 addresses" },
  { key: "aaaa", label: "AAAA", hint: "IPv6 addresses" },
  { key: "cname", label: "CNAME", hint: "Canonical aliases" },
  { key: "mx", label: "MX", hint: "Mail servers (priority first)" },
  { key: "ns", label: "NS", hint: "Authoritative name servers" },
  { key: "txt", label: "TXT", hint: "Text records (max 255 chars)" },
]

const DNS_STATUS_META: Record<
  DomainLookupResult["dns"]["status"],
  { label: string; className: string; dot: string; hint: string }
> = {
  resolved: {
    label: "DNS resolved",
    className: "border-risk-low/30 bg-risk-low/10 text-risk-low",
    dot: "bg-risk-low",
    hint: "At least one record type returned answers from the server's resolver.",
  },
  no_records: {
    label: "No DNS records",
    className: "border-border bg-muted/40 text-muted-foreground",
    dot: "bg-muted-foreground",
    hint: "The resolver responded, but none of the queried record types exist.",
  },
  partial: {
    label: "Partial DNS answers",
    className: "border-risk-suspicious/30 bg-risk-suspicious/10 text-risk-suspicious",
    dot: "bg-risk-suspicious",
    hint: "Some DNS queries returned answers while others failed or timed out.",
  },
  unavailable: {
    label: "DNS unavailable",
    className: "border-risk-high/30 bg-risk-high/10 text-risk-high",
    dot: "bg-risk-high",
    hint: "The server's resolver could not complete the DNS queries.",
  },
  not_applicable: {
    label: "IP literal · DNS skipped",
    className: "border-border bg-muted/40 text-muted-foreground",
    dot: "bg-muted-foreground",
    hint: "The input is an IP address literal, so DNS records were not queried.",
  },
}

const SECTION_STATUS_META: Record<
  DnsSection["status"],
  { label: string; className: string }
> = {
  ok: { label: "Resolved", className: "border-risk-low/30 bg-risk-low/10 text-risk-low" },
  no_records: { label: "No records", className: "border-border bg-muted/40 text-muted-foreground" },
  timeout: {
    label: "Timed out",
    className: "border-risk-suspicious/30 bg-risk-suspicious/10 text-risk-suspicious",
  },
  error: {
    label: "Lookup error",
    className: "border-risk-high/30 bg-risk-high/10 text-risk-high",
  },
  not_applicable: {
    label: "Not applicable",
    className: "border-border bg-muted/40 text-muted-foreground",
  },
}

const PROVIDER_STATUS_META: Record<
  DomainProviderStatus["status"],
  { label: string; className: string; dot: string }
> = {
  connected: {
    label: "Active",
    className: "border-risk-low/30 bg-risk-low/10 text-risk-low",
    dot: "bg-risk-low",
  },
  unavailable: {
    label: "Unavailable",
    className: "border-risk-high/30 bg-risk-high/10 text-risk-high",
    dot: "bg-risk-high",
  },
  not_connected: {
    label: "Not connected",
    className: "border-border bg-muted/40 text-muted-foreground",
    dot: "bg-muted-foreground",
  },
  not_applicable: {
    label: "Not applicable",
    className: "border-border bg-muted/40 text-muted-foreground",
    dot: "bg-muted-foreground",
  },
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

function StatusPill({
  className,
  dot,
  children,
}: {
  className: string
  dot?: string
  children: React.ReactNode
}) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium whitespace-nowrap",
        className,
      )}
    >
      {dot ? <span className={cn("size-1.5 rounded-full", dot)} aria-hidden="true" /> : null}
      {children}
    </span>
  )
}

function DnsRecordCard({
  label,
  hint,
  section,
}: {
  label: string
  hint: string
  section: DnsSection
}) {
  const meta = SECTION_STATUS_META[section.status]
  return (
    <div className="inset-surface flex flex-col p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-mono text-xs font-semibold tracking-wider text-foreground">
            {label}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>
        </div>
        <span
          className={cn(
            "inline-flex w-fit items-center rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium whitespace-nowrap",
            meta.className,
          )}
        >
          {meta.label}
        </span>
      </div>

      <div className="mt-3 min-h-11 flex-1">
        {section.records.length > 0 ? (
          <ul className="space-y-1.5">
            {section.records.map((record, index) => (
              <li
                key={`${record}-${index}`}
                className="rounded-md border border-border/60 bg-background/40 px-2.5 py-1.5 font-mono text-[11px] leading-relaxed break-all text-foreground/90 select-all"
              >
                {record}
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-md border border-dashed border-border/70 px-2.5 py-2 text-[11px] leading-relaxed text-muted-foreground">
            {section.note ?? "No records returned for this type."}
          </p>
        )}
      </div>
    </div>
  )
}

function DomainSummary({ result }: { result: DomainLookupResult }) {
  const dnsMeta = DNS_STATUS_META[result.dns.status]
  const facts = [
    { label: "DNS status", value: dnsMeta.label },
    {
      label: "IP addresses",
      value:
        result.ip.addresses.length > 0
          ? formatNumber(result.ip.addresses.length)
          : "None returned",
    },
    { label: "TLS certificate", value: "Not inspected" },
    { label: "Reputation", value: result.reputation.status === "checked" ? "AbuseIPDB checked" : "Unavailable" },
  ]

  return (
    <Panel>
      <div className="accent-rule h-px w-full opacity-80" aria-hidden="true" />
      <div className="p-5 sm:p-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="micro-label text-primary">Domain lookup result</span>
              <StatusPill className={dnsMeta.className} dot={dnsMeta.dot}>
                {dnsMeta.label}
              </StatusPill>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] text-muted-foreground">
                <CircleSlash2 className="size-3" aria-hidden="true" />
                TLS not inspected
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[11px] text-muted-foreground">
                <CircleSlash2 className="size-3" aria-hidden="true" />
                {result.reputation.status === "checked" ? "AbuseIPDB checked" : "Reputation unavailable"}
              </span>
            </div>

            <div>
              <p className="font-mono text-lg font-semibold tracking-tight break-all sm:text-xl">
                {result.hostname}
              </p>
              {result.input.trim() !== result.normalizedUrl ? (
                <p className="mt-1 font-mono text-[11px] break-all text-muted-foreground">
                  Submitted: {result.input.trim()}
                </p>
              ) : null}
            </div>

            <div className="flex items-start gap-2.5 rounded-lg border border-border/70 bg-muted/30 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
              <div className="space-y-1">
                <p>{result.https.note}</p>
                <p>{dnsMeta.hint}</p>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2 md:flex-col">
            <CopyButton value={result.normalizedUrl} label="Copy URL" />
          </div>
        </div>

        <div className="inset-surface mt-5 flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-2.5">
          <span className="micro-label">Normalized URL · not opened</span>
          <span className="min-w-0 flex-1 font-mono text-xs break-all text-foreground/85 select-all">
            {result.normalizedUrl}
          </span>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border/70 bg-border/50 lg:grid-cols-4">
          {facts.map((fact) => (
            <div key={fact.label} className="bg-card px-4 py-3.5">
              <dt className="micro-label">{fact.label}</dt>
              <dd className="tnum mt-1.5 text-sm font-semibold tracking-tight break-words">
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>

        <p className="mt-3 flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted-foreground">
          <Clock3 className="size-3" aria-hidden="true" />
          Looked up {formatDateTime(result.checkedAt)} · {formatNumber(result.lookupMs)} ms ·
          resolver: {result.dns.resolver}
        </p>
      </div>
    </Panel>
  )
}

function NetworkPanel({ result }: { result: DomainLookupResult }) {
  const unavailable = [
    { label: "Geolocation", value: "Not connected" },
    { label: "ASN / network", value: "Not connected" },
    { label: "IP ownership", value: "Not connected" },
  ]

  return (
    <Panel>
      <PanelHeader
        icon={Network}
        title="IP addresses & network data"
        meta={result.ip.addresses.length > 0 ? `${result.ip.addresses.length} found` : "None found"}
        description={result.ip.note}
      />
      <div className="space-y-4 p-5">
        {result.ip.addresses.length > 0 ? (
          <ul className="space-y-2">
            {result.ip.addresses.map((entry) => (
              <li
                key={`${entry.source}-${entry.address}`}
                className="inset-surface flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
              >
                <span className="font-mono text-xs break-all text-foreground/90 select-all">
                  {entry.address}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="rounded-full border border-border bg-background/40 px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                    {entry.family}
                  </span>
                  <span className="rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 font-mono text-[10px] text-primary">
                    {entry.source === "dns" ? "from DNS" : "from input"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-lg border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">
            No A or AAAA answers were returned, so no IP addresses are available to list.
          </p>
        )}

        <div className="grid gap-2 sm:grid-cols-3">
          {unavailable.map((item) => (
            <div
              key={item.label}
              className="rounded-lg border border-dashed border-border bg-muted/20 px-3 py-2.5"
            >
              <p className="micro-label flex items-center gap-1.5">
                <Lock className="size-3" aria-hidden="true" />
                {item.label}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{item.value}</p>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  )
}

function ProvidersPanel({ providers }: { providers: DomainProviderStatus[] }) {
  return (
    <Panel>
      <PanelHeader
        icon={Database}
        title="Data sources"
        meta="Honest status"
        description="Which providers answered this lookup and which are not connected."
      />
      <ul className="divide-y divide-border/50">
        {providers.map((provider) => {
          const meta = PROVIDER_STATUS_META[provider.status]
          return (
            <li key={provider.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
              <div className="min-w-0">
                <p className="text-xs font-semibold tracking-tight sm:text-sm">
                  {provider.name}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  {provider.detail}
                </p>
              </div>
              <StatusPill className={cn("shrink-0 px-2 py-0.5 text-[10px]", meta.className)} dot={meta.dot}>
                {meta.label}
              </StatusPill>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

function StructurePanel({ result }: { result: DomainLookupResult }) {
  const domain = result.domain
  const rows: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: "Root domain", value: domain.rootDomain || "None", mono: true },
    { label: "Subdomain", value: domain.subdomain || "None", mono: Boolean(domain.subdomain) },
    { label: "TLD", value: domain.tld ? `.${domain.tld}` : "None", mono: Boolean(domain.tld) },
    { label: "Scheme", value: result.https.usesHttpsScheme ? "HTTPS" : "HTTP (not encrypted)", mono: true },
    { label: "Port", value: domain.port || "Default", mono: true },
    { label: "Hostname kind", value: domain.isIpAddress ? "IP literal" : "Domain name" },
    { label: "URL length", value: `${formatNumber(domain.urlLength)} chars`, mono: true },
    { label: "Query string", value: domain.hasQuery ? "Present" : "None" },
    { label: "Fragment", value: domain.hasFragment ? "Present" : "None" },
    { label: "Punycode", value: domain.isPunycode ? "Detected" : "Not detected" },
    { label: "Path", value: domain.path, mono: true },
    { label: "Input scheme assumed", value: result.https.schemeAssumed ? "Yes — HTTPS assumed" : "No — scheme supplied" },
  ]

  return (
    <Panel>
      <PanelHeader
        icon={Globe2}
        title="URL structure"
        meta="Parsed locally"
        description="How NUVOR broke down the input. Parsing is local string analysis and does not contact the host."
      />
      <dl className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {rows.map((row) => (
          <div key={row.label} className="min-w-0 space-y-1">
            <dt className="micro-label">{row.label}</dt>
            <dd
              className={cn(
                "break-words text-sm text-foreground/90",
                row.mono && "font-mono text-xs",
              )}
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}

export function DomainIntelPage() {
  const [input, setInput] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<DomainLookupResult | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting) return
    const trimmed = input.trim()
    if (!trimmed) {
      setError("Enter a URL or domain name to look up.")
      return
    }
    if (trimmed.length > 2048) {
      setError("That input is too long. The maximum length is 2,048 characters.")
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      const next = await lookupDomain(trimmed)
      setResult(next)
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : "The domain lookup failed. Please try again.",
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Domain Intel · DNS & structure"
        title="Look up a domain"
        description="Inspect URL structure and DNS records. If the server owner configures AbuseIPDB, NUVOR can also check up to two resolved public IP addresses. Those IP addresses are sent to AbuseIPDB; the full URL is not submitted."
      />

      <Panel className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute -top-24 right-0 h-56 w-[28rem] bg-[radial-gradient(ellipse_at_top_right,var(--glow-blue),transparent_68%)]"
          aria-hidden="true"
        />
        <div className="accent-rule h-px w-full opacity-80" aria-hidden="true" />
        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="relative space-y-4 p-5 sm:p-6"
          noValidate
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="domain-input" className="micro-label text-primary">
              Domain or URL to look up
            </label>
            <span className="font-mono text-[10px] tracking-wide text-muted-foreground">
              DNS only · no page is opened
            </span>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative min-w-0 flex-1">
              <Globe2
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="domain-input"
                value={input}
                onChange={(event) => {
                  setInput(event.target.value)
                  if (error) setError(null)
                }}
                placeholder="example.com or https://example.com/page"
                className="h-11 w-full rounded-xl border-border/80 bg-background/50 pr-3.5 pl-10 font-mono text-sm shadow-inner placeholder:font-sans placeholder:text-muted-foreground/80 focus-visible:border-primary/60 focus-visible:ring-primary/25 dark:bg-background/50"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                inputMode="url"
                maxLength={2048}
                disabled={submitting}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "domain-error" : undefined}
              />
            </div>
            <Button
              type="submit"
              size="lg"
              className="h-11 shrink-0 rounded-xl px-5 shadow-[0_0_28px_-10px_var(--primary)]"
              disabled={submitting}
            >
              {submitting ? <Loader2 className="animate-spin" /> : <Search />}
              {submitting ? "Looking up…" : "Look up domain"}
            </Button>
          </div>

          {error ? (
            <div
              id="domain-error"
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs leading-relaxed text-destructive"
            >
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <EyeOff className="size-3.5 text-primary" aria-hidden="true" />
              No HTTP request, no TLS handshake and no WHOIS query
            </span>
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] tracking-wider uppercase">
                Input examples
              </span>
              {EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => {
                    setInput(example)
                    setError(null)
                  }}
                  disabled={submitting}
                  className="rounded-full border border-border/70 bg-muted/30 px-2.5 py-1 font-mono text-[10px] text-muted-foreground transition-colors outline-none hover:border-primary/35 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 disabled:opacity-50"
                >
                  {example}
                </button>
              ))}
            </span>
          </div>
        </form>
      </Panel>

      {result ? (
        <div className="space-y-4">
          <DomainSummary result={result} />

          <div className="grid gap-4 lg:grid-cols-12">
            <Panel className="lg:col-span-7">
              <PanelHeader
                icon={Database}
                title="DNS records"
                meta={`${formatNumber(result.lookupMs)} ms`}
                description="Each record type was queried separately through the server's resolver. Missing types and failures are reported per record."
              />
              <div className="grid gap-3 p-5 sm:grid-cols-2">
                {DNS_SECTIONS.map((section) => (
                  <DnsRecordCard
                    key={section.key}
                    label={section.label}
                    hint={section.hint}
                    section={result.dns.records[section.key]}
                  />
                ))}
              </div>
            </Panel>

            <div className="space-y-4 lg:col-span-5">
              <NetworkPanel result={result} />

              <Panel>
                <PanelHeader
                  icon={ShieldAlert}
                  title="Reputation"
                  meta={result.reputation.status === "checked" ? "AbuseIPDB checked" : "Not connected"}
                  description="IP reputation is a signal about resolved public IPs, not a verdict about the domain or website."
                />
                <div className="space-y-3 p-5">
                  <div className="flex items-start gap-2.5 rounded-lg border border-dashed border-border bg-muted/20 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
                    <Lock className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <p>{result.reputation.reason}</p>
                  </div>
                  {result.reputation.records?.map((record) => (
                    <div key={record.address} className="inset-surface space-y-2 p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs">{record.address}</span>
                        <span className="rounded-full border border-border bg-background/60 px-2 py-1 text-[10px] font-semibold">
                          {record.abuseConfidenceScore}% abuse confidence
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                        <p>{formatNumber(record.totalReports)} reports</p>
                        <p>{record.countryCode ?? "Country unknown"}</p>
                        <p className="col-span-2">{record.usageType ?? "Usage type unavailable"}</p>
                        <p className="col-span-2">Last reported: {record.lastReportedAt ? formatDateTime(record.lastReportedAt) : "No recent report date"}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <StructurePanel result={result} />
            </div>
            <div className="lg:col-span-5">
              <ProvidersPanel providers={result.providers} />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>
              Lookup {formatDateTime(result.checkedAt)} · DNS answers can change at any time
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CopyIcon className="size-3" aria-hidden="true" />
              Values are displayed as plain text and are never followed
            </span>
          </div>
        </div>
      ) : (
        <>
          <div className="grid gap-3.5 md:grid-cols-3">
            <InfoTile icon={Database} title="Live DNS via the server">
              The server&rsquo;s system resolver is asked for A, AAAA, CNAME, MX, NS and TXT
              records with a per-query timeout. Timeouts and errors are shown explicitly.
            </InfoTile>
            <InfoTile icon={EyeOff} title="Nothing is opened">
              NUVOR does not send an HTTP request, follow redirects or perform a TLS handshake
              with the host. DNS is the only network activity.
            </InfoTile>
            <InfoTile icon={ShieldAlert} title="Clear about gaps">
              TLS certificate inspection, WHOIS/RDAP registration, domain age, geolocation,
              ASN and ownership remain unavailable. Reputation checks require a server-side
              AbuseIPDB key and cover public IP addresses only.
            </InfoTile>
          </div>

          <Panel>
            <div className="p-4 sm:p-5">
              <EmptyPanel
                icon={Globe2}
                title="Enter a domain or URL to inspect its DNS records"
                description="Results appear here with each record type, parsed URL structure and the status of every data source. Nothing is cached to another service or shared with a third party beyond DNS resolution."
              />
            </div>
          </Panel>
        </>
      )}
    </>
  )
}
