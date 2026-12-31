export type RiskLevel = "low" | "suspicious" | "high"

export type IndicatorSeverity = "low" | "medium" | "high"

export type IndicatorCategory = "transport" | "domain" | "structure" | "redirect"

export type ScanIndicator = {
  code: string
  title: string
  severity: IndicatorSeverity
  weight: number
  category: IndicatorCategory
  explanation: string
  recommendation: string
}

export type DomainBreakdown = {
  hostname: string
  rootDomain: string
  subdomain: string
  tld: string
  isIpAddress: boolean
  isIpv4: boolean
  isIpv6: boolean
  isPunycode: boolean
  port: string
  path: string
  hasQuery: boolean
  hasFragment: boolean
  urlLength: number
  scheme: "http:" | "https:"
  isHttps: boolean
}

export type ScanResult = {
  normalizedUrl: string
  hostname: string
  protocol: string
  /** Reputation has not been verified by an external provider. */
  verdict: "unknown"
  indicators: string[]
  indicatorCount: number
  assessment: string
  reputationChecked: false
  riskLevel: RiskLevel
  riskLabel: "Low risk" | "Suspicious" | "High risk"
  /** Heuristic score from 0 to 100. Not a probability or reputation value. */
  riskScore: number
  indicatorDetails: ScanIndicator[]
  recommendedActions: string[]
  domain: DomainBreakdown
  scannedAt: string
}

export type MessageCategory =
  | "urgency"
  | "secrecy"
  | "impersonation"
  | "payment"
  | "credentials"
  | "too_good"
  | "link"
  | "contact"

export type MessageIndicator = {
  code: string
  title: string
  category: MessageCategory
  categoryLabel: string
  severity: IndicatorSeverity
  weight: number
  explanation: string
  evidence?: string
}

export type MessageCategorySummary = {
  id: MessageCategory
  label: string
  count: number
}

export type MessageExtractedUrl = {
  url: string
  hostname: string
  riskLevel: RiskLevel
  riskLabel: "Low risk" | "Suspicious" | "High risk"
  riskScore: number
  indicatorCount: number
  indicatorTitles: string[]
}

export type MessageScanResult = {
  riskLevel: RiskLevel
  riskLabel: "Low risk" | "Suspicious" | "High risk"
  riskScore: number
  assessment: string
  method: "heuristic"
  aiAnalyzed: false
  indicators: MessageIndicator[]
  indicatorCount: number
  categories: MessageCategorySummary[]
  extractedUrls: MessageExtractedUrl[]
  recommendations: string[]
  stats: { characters: number; words: number; links: number }
  analyzedAt: string
}

export type DnsSectionStatus =
  | "ok"
  | "no_records"
  | "timeout"
  | "error"
  | "not_applicable"

export type DnsSection = {
  status: DnsSectionStatus
  records: string[]
  note?: string
}

export type DnsRecords = {
  a: DnsSection
  aaaa: DnsSection
  cname: DnsSection
  mx: DnsSection
  ns: DnsSection
  txt: DnsSection
}

export type DomainProviderStatus = {
  id: string
  name: string
  status: "connected" | "unavailable" | "not_connected" | "not_applicable"
  detail: string
}

export type DomainLookupResult = {
  input: string
  normalizedUrl: string
  hostname: string
  domain: DomainBreakdown
  https: {
    scheme: "http:" | "https:"
    usesHttpsScheme: boolean
    schemeAssumed: boolean
    tlsCertificate: "not_inspected"
    note: string
  }
  dns: {
    status: "resolved" | "no_records" | "partial" | "unavailable" | "not_applicable"
    resolver: "system_dns"
    checkedAt: string
    records: DnsRecords
  }
  ip: {
    addresses: Array<{
      address: string
      family: "IPv4" | "IPv6"
      source: "dns" | "input"
    }>
    geolocation: "unavailable"
    asn: "unavailable"
    ownership: "unavailable"
    note: string
  }
  reputation: {
    status: "unavailable" | "checked"
    reason: string
    provider?: "AbuseIPDB"
    records?: Array<{
      address: string
      abuseConfidenceScore: number
      totalReports: number
      lastReportedAt: string | null
      countryCode: string | null
      usageType: string | null
    }>
  }
  providers: DomainProviderStatus[]
  lookupMs: number
  checkedAt: string
}

export type AiExplanationFeature = {
  enabled: boolean
  configured: boolean
  status: string
  provider: string
  model: string | null
}

export type HealthResponse = {
  status: string
  service: string
  version?: string
  timestamp: string
  environment?: string
  features?: {
    urlScan?: { available: boolean; method?: string }
    messageScan?: { available: boolean; method?: string }
    domainLookup?: { available: boolean; method?: string }
    communityReports?: { available: boolean; storage?: string }
    aiExplanation?: AiExplanationFeature
    threatIntelligence?: { connected: boolean; provider: string | null }
  }
  rateLimits?: Record<string, number>
  moderation?: { configured: boolean }
}

export type ReportCategory =
  | "phishing"
  | "malware"
  | "scam_fraud"
  | "impersonation"
  | "suspicious_redirect"
  | "other"

export type ReportStatus = "pending" | "verified" | "rejected"

export type PublicReport = {
  id: string
  hostname: string
  category: ReportCategory
  categoryLabel: string
  status: ReportStatus
  statusLabel: string
  confirmations: number
  riskLevel: RiskLevel
  createdAt: string
  updatedAt: string
}

export type OwnReport = PublicReport & {
  url: string
  description: string
}

export type ReportSummary = {
  total: number
  pending: number
  verified: number
  rejected: number
}

export type ReportsListResponse = {
  success: true
  reports: PublicReport[]
  summary: ReportSummary
  generatedAt?: string
}

export type SubmitReportResponse = {
  success: true
  duplicate: boolean
  report: PublicReport
  ownershipToken?: string
  ownReport?: OwnReport
  message: string
}

export type ExplainEvidence = {
  hostname: string
  protocol: "http:" | "https:"
  indicators: string[]
  assessment: string
}

type ScanResponse = {
  success: true
  result: ScanResult
}

type MessageScanResponse = {
  success: true
  result: MessageScanResult
}

type DomainResponse = {
  success: true
  result: DomainLookupResult
}

type ExplainResponse = {
  success: true
  explanation: string
}

type MineReportsResponse = {
  success: true
  reports: OwnReport[]
}

export type ApiErrorKind =
  | "unavailable"
  | "timeout"
  | "validation"
  | "rate_limit"
  | "server"
  | "http"
  | "invalid_response"

export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status?: number

  constructor(message: string, kind: ApiErrorKind, status?: number) {
    super(message)
    this.name = "ApiError"
    this.kind = kind
    this.status = status
  }
}

const DEFAULT_TIMEOUT_MS = 15_000
const EXPLAIN_TIMEOUT_MS = 40_000
const HEALTH_TIMEOUT_MS = 6_000

export type ApiRequestOptions = {
  method?: "GET" | "POST"
  body?: string
  headers?: Record<string, string>
  timeoutMs?: number
  baseUrl?: string
  fetchImpl?: typeof fetch
}

export type ScanRequestOptions = Pick<
  ApiRequestOptions,
  "timeoutMs" | "baseUrl" | "fetchImpl"
>

function getDefaultBaseUrl(): string {
  const configured = import.meta.env?.VITE_API_BASE_URL?.trim()
  return (configured || "").replace(/\/+$/, "")
}

function joinUrl(baseUrl: string, path: string): string {
  const base = baseUrl.replace(/\/+$/, "")
  const normalizedPath = path.startsWith("/") ? path : `/${path}`
  return `${base}${normalizedPath}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function extractErrorMessage(data: unknown): string | undefined {
  if (!isRecord(data) || typeof data.error !== "string") return undefined
  const message = data.error.trim()
  return message === "" ? undefined : message
}

/**
 * Send a request to the NUVOR API and normalize network, timeout, HTTP and
 * malformed-response failures into user-safe ApiError messages.
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch
  const url = joinUrl(options.baseUrl ?? getDefaultBaseUrl(), path)
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const controller = new AbortController()
  let didTimeout = false

  const timer = setTimeout(() => {
    didTimeout = true
    controller.abort()
  }, timeoutMs)

  try {
    let response: Response
    let raw: string

    try {
      response = await fetchImpl(url, {
        method: options.method ?? "GET",
        headers: options.headers,
        body: options.body,
        signal: controller.signal,
      })
      raw = await response.text()
    } catch (error) {
      if (error instanceof ApiError) throw error
      if (
        didTimeout ||
        (error instanceof Error && error.name === "AbortError")
      ) {
        throw new ApiError("The request timed out. Please try again.", "timeout")
      }
      throw new ApiError(
        "NUVOR API is unavailable. Check your connection and try again.",
        "unavailable",
      )
    }

    let data: unknown
    let isJson = false

    if (raw !== "") {
      try {
        data = JSON.parse(raw)
        isJson = true
      } catch {
        isJson = false
      }
    }

    if (!response.ok) {
      const serverError = isJson ? extractErrorMessage(data) : undefined

      if (!isJson) {
        if (response.status >= 500) {
          throw new ApiError(
            `NUVOR API encountered a problem (HTTP ${response.status}).`,
            "server",
            response.status,
          )
        }
        throw new ApiError(
          `NUVOR API is unavailable (HTTP ${response.status}).`,
          "unavailable",
          response.status,
        )
      }

      if (response.status === 400 || response.status === 422) {
        throw new ApiError(
          serverError ?? "Please check your input and try again.",
          "validation",
          response.status,
        )
      }

      if (response.status === 429) {
        throw new ApiError(
          serverError ?? "Too many requests. Please try again later.",
          "rate_limit",
          response.status,
        )
      }

      if (response.status === 503) {
        throw new ApiError(
          serverError ?? "NUVOR API is temporarily unavailable.",
          "unavailable",
          response.status,
        )
      }

      if (response.status >= 500) {
        throw new ApiError(
          serverError ?? "NUVOR API encountered a problem. Please try again.",
          "server",
          response.status,
        )
      }

      throw new ApiError(
        serverError ?? `Request failed with status ${response.status}.`,
        "http",
        response.status,
      )
    }

    if (!isJson) {
      throw new ApiError(
        "NUVOR API returned an unexpected response.",
        "invalid_response",
        response.status,
      )
    }

    return data as T
  } finally {
    clearTimeout(timer)
  }
}

function postJson<T>(
  path: string,
  body: unknown,
  options: ScanRequestOptions = {},
): Promise<T> {
  return apiRequest<T>(path, {
    ...options,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

function isRiskLevel(value: unknown): value is RiskLevel {
  return value === "low" || value === "suspicious" || value === "high"
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string")
}

function isDomainBreakdown(value: unknown): value is DomainBreakdown {
  return (
    isRecord(value) &&
    typeof value.hostname === "string" &&
    typeof value.rootDomain === "string" &&
    typeof value.subdomain === "string" &&
    typeof value.tld === "string" &&
    typeof value.isIpAddress === "boolean" &&
    typeof value.isPunycode === "boolean" &&
    typeof value.port === "string" &&
    typeof value.path === "string" &&
    typeof value.hasQuery === "boolean" &&
    typeof value.hasFragment === "boolean" &&
    typeof value.urlLength === "number" &&
    typeof value.isHttps === "boolean"
  )
}

function isScanIndicator(value: unknown): value is ScanIndicator {
  return (
    isRecord(value) &&
    typeof value.code === "string" &&
    typeof value.title === "string" &&
    (value.severity === "low" ||
      value.severity === "medium" ||
      value.severity === "high") &&
    typeof value.weight === "number" &&
    typeof value.category === "string" &&
    typeof value.explanation === "string" &&
    typeof value.recommendation === "string"
  )
}

function isScanResult(value: unknown): value is ScanResult {
  return (
    isRecord(value) &&
    typeof value.normalizedUrl === "string" &&
    typeof value.hostname === "string" &&
    typeof value.protocol === "string" &&
    value.verdict === "unknown" &&
    isStringArray(value.indicators) &&
    typeof value.indicatorCount === "number" &&
    typeof value.assessment === "string" &&
    typeof value.reputationChecked === "boolean" &&
    isRiskLevel(value.riskLevel) &&
    typeof value.riskLabel === "string" &&
    typeof value.riskScore === "number" &&
    Array.isArray(value.indicatorDetails) &&
    value.indicatorDetails.every(isScanIndicator) &&
    isStringArray(value.recommendedActions) &&
    isDomainBreakdown(value.domain) &&
    typeof value.scannedAt === "string"
  )
}

function isMessageIndicator(value: unknown): value is MessageIndicator {
  return (
    isRecord(value) &&
    typeof value.code === "string" &&
    typeof value.title === "string" &&
    typeof value.category === "string" &&
    typeof value.categoryLabel === "string" &&
    (value.severity === "low" ||
      value.severity === "medium" ||
      value.severity === "high") &&
    typeof value.weight === "number" &&
    typeof value.explanation === "string" &&
    (value.evidence === undefined || typeof value.evidence === "string")
  )
}

function isMessageScanResult(value: unknown): value is MessageScanResult {
  return (
    isRecord(value) &&
    isRiskLevel(value.riskLevel) &&
    typeof value.riskLabel === "string" &&
    typeof value.riskScore === "number" &&
    typeof value.assessment === "string" &&
    value.method === "heuristic" &&
    value.aiAnalyzed === false &&
    Array.isArray(value.indicators) &&
    value.indicators.every(isMessageIndicator) &&
    typeof value.indicatorCount === "number" &&
    Array.isArray(value.categories) &&
    Array.isArray(value.extractedUrls) &&
    isStringArray(value.recommendations) &&
    isRecord(value.stats) &&
    typeof value.stats.characters === "number" &&
    typeof value.stats.words === "number" &&
    typeof value.stats.links === "number" &&
    typeof value.analyzedAt === "string"
  )
}

function isDnsSection(value: unknown): value is DnsSection {
  return (
    isRecord(value) &&
    typeof value.status === "string" &&
    isStringArray(value.records)
  )
}

function isDomainLookupResult(value: unknown): value is DomainLookupResult {
  if (!isRecord(value)) return false
  if (
    typeof value.normalizedUrl !== "string" ||
    typeof value.hostname !== "string" ||
    !isDomainBreakdown(value.domain) ||
    !isRecord(value.https) ||
    !isRecord(value.dns) ||
    !isRecord(value.dns.records) ||
    !isRecord(value.ip) ||
    !isRecord(value.reputation) ||
    !Array.isArray(value.providers) ||
    typeof value.lookupMs !== "number" ||
    typeof value.checkedAt !== "string"
  ) {
    return false
  }

  const records = value.dns.records
  return (
    isDnsSection(records.a) &&
    isDnsSection(records.aaaa) &&
    isDnsSection(records.cname) &&
    isDnsSection(records.mx) &&
    isDnsSection(records.ns) &&
    isDnsSection(records.txt) &&
    typeof value.dns.status === "string" &&
    typeof value.https.tlsCertificate === "string" &&
    Array.isArray(value.ip.addresses) &&
    typeof value.reputation.status === "string"
  )
}

function isReportCategory(value: unknown): value is ReportCategory {
  return (
    value === "phishing" ||
    value === "malware" ||
    value === "scam_fraud" ||
    value === "impersonation" ||
    value === "suspicious_redirect" ||
    value === "other"
  )
}

function isPublicReport(value: unknown): value is PublicReport {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.hostname === "string" &&
    isReportCategory(value.category) &&
    typeof value.categoryLabel === "string" &&
    (value.status === "pending" ||
      value.status === "verified" ||
      value.status === "rejected") &&
    typeof value.statusLabel === "string" &&
    typeof value.confirmations === "number" &&
    isRiskLevel(value.riskLevel) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  )
}

function isOwnReport(value: unknown): value is OwnReport {
  return (
    isPublicReport(value) &&
    typeof (value as OwnReport).url === "string" &&
    typeof (value as OwnReport).description === "string"
  )
}

function invalidResponse(message: string): never {
  throw new ApiError(message, "invalid_response")
}

export async function scanUrl(
  url: string,
  options: ScanRequestOptions = {},
): Promise<ScanResult> {
  const data = await postJson<ScanResponse>("/api/scan", { url }, options)

  if (!isRecord(data) || data.success !== true || !isScanResult(data.result)) {
    invalidResponse("NUVOR API returned an unexpected scan result.")
  }

  return data.result
}

export async function analyzeMessage(
  text: string,
  options: ScanRequestOptions = {},
): Promise<MessageScanResult> {
  const data = await postJson<MessageScanResponse>(
    "/api/message-scan",
    { text },
    options,
  )

  if (
    !isRecord(data) ||
    data.success !== true ||
    !isMessageScanResult(data.result)
  ) {
    invalidResponse("NUVOR API returned an unexpected message analysis result.")
  }

  return data.result
}

export async function lookupDomain(
  input: string,
  options: ScanRequestOptions = {},
): Promise<DomainLookupResult> {
  const data = await postJson<DomainResponse>("/api/domain", { input }, options)

  if (
    !isRecord(data) ||
    data.success !== true ||
    !isDomainLookupResult(data.result)
  ) {
    invalidResponse("NUVOR API returned an unexpected domain lookup result.")
  }

  return data.result
}

export async function getHealth(
  options: ScanRequestOptions = {},
): Promise<HealthResponse> {
  const data = await apiRequest<HealthResponse>("/api/health", {
    timeoutMs: HEALTH_TIMEOUT_MS,
    ...options,
  })

  if (
    !isRecord(data) ||
    typeof data.status !== "string" ||
    typeof data.service !== "string" ||
    typeof data.timestamp !== "string"
  ) {
    invalidResponse("NUVOR API returned an unexpected health response.")
  }

  return data
}

export async function getReports(
  params: { category?: ReportCategory } = {},
  options: ScanRequestOptions = {},
): Promise<ReportsListResponse> {
  const query = params.category
    ? `?category=${encodeURIComponent(params.category)}`
    : ""
  const data = await apiRequest<ReportsListResponse>(`/api/reports${query}`, {
    ...options,
  })

  if (
    !isRecord(data) ||
    data.success !== true ||
    !Array.isArray(data.reports) ||
    !data.reports.every(isPublicReport) ||
    !isRecord(data.summary) ||
    typeof data.summary.total !== "number" ||
    typeof data.summary.pending !== "number" ||
    typeof data.summary.verified !== "number" ||
    typeof data.summary.rejected !== "number"
  ) {
    invalidResponse("NUVOR API returned an unexpected reports response.")
  }

  return {
    success: true,
    reports: data.reports,
    summary: {
      total: data.summary.total,
      pending: data.summary.pending,
      verified: data.summary.verified,
      rejected: data.summary.rejected,
    },
    generatedAt: typeof data.generatedAt === "string" ? data.generatedAt : undefined,
  }
}

export async function submitReport(
  input: { url: string; category: ReportCategory; description?: string },
  options: ScanRequestOptions = {},
): Promise<SubmitReportResponse> {
  const data = await postJson<SubmitReportResponse>("/api/reports", input, options)

  if (
    !isRecord(data) ||
    data.success !== true ||
    typeof data.duplicate !== "boolean" ||
    !isPublicReport(data.report) ||
    typeof data.message !== "string" ||
    (data.ownershipToken !== undefined && typeof data.ownershipToken !== "string") ||
    (data.ownReport !== undefined && !isOwnReport(data.ownReport))
  ) {
    invalidResponse("NUVOR API returned an unexpected report response.")
  }

  return {
    success: true,
    duplicate: data.duplicate,
    report: data.report,
    ownershipToken:
      typeof data.ownershipToken === "string" ? data.ownershipToken : undefined,
    ownReport: isOwnReport(data.ownReport) ? data.ownReport : undefined,
    message: data.message,
  }
}

export async function getMyReports(
  tokens: string[],
  options: ScanRequestOptions = {},
): Promise<OwnReport[]> {
  const data = await postJson<MineReportsResponse>(
    "/api/reports/mine",
    { tokens },
    options,
  )

  if (
    !isRecord(data) ||
    data.success !== true ||
    !Array.isArray(data.reports) ||
    !data.reports.every(isOwnReport)
  ) {
    invalidResponse("NUVOR API returned an unexpected reports response.")
  }

  return data.reports
}

export async function explainScan(
  evidence: ExplainEvidence,
  options: ScanRequestOptions = {},
): Promise<string> {
  const data = await postJson<ExplainResponse>("/api/explain", evidence, {
    timeoutMs: EXPLAIN_TIMEOUT_MS,
    ...options,
  })

  if (
    !isRecord(data) ||
    data.success !== true ||
    typeof data.explanation !== "string" ||
    data.explanation.trim() === ""
  ) {
    invalidResponse("NUVOR API returned an unexpected explanation.")
  }

  return data.explanation.trim()
}
