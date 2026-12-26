
type RiskLevel = "High" | "Medium" | "Low" | "Unknown"

type UrlAnalysis = {
  normalizedUrl: string
  hostname: string
  protocol: string
  indicators: string[]
  riskLevel: RiskLevel
  assessment: string
}

const SHORTENERS = [
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "is.gd",
  "cutt.ly",
  "shorturl.at",
]

export function analyzeUrl(input: string): UrlAnalysis {
  const value = input.trim()

  if (!value) {
    throw new Error("Please enter a URL.")
  }

  let parsed: URL

  try {
    parsed = new URL(
      value.includes("://") ? value : `https://${value}`
    )
  } catch {
    throw new Error("Please enter a valid URL.")
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Only HTTP and HTTPS URLs are supported.")
  }

  const indicators: string[] = []
  const hostname = parsed.hostname.toLowerCase()

  if (parsed.protocol === "http:") {
    indicators.push("Connection does not use HTTPS")
  }

  if (
    hostname.startsWith("xn--") ||
    hostname.includes(".xn--")
  ) {
    indicators.push("Internationalized domain encoding detected")
  }

  if (hostname.split(".").length > 4) {
    indicators.push("Unusually many subdomains")
  }

  if (parsed.username || parsed.password) {
    indicators.push("URL contains embedded credentials")
  }

  if (hostname.length > 50) {
    indicators.push("Unusually long hostname")
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
    indicators.push("URL uses an IPv4 address instead of a domain")
  }

  if (parsed.port && !["80", "443"].includes(parsed.port)) {
    indicators.push("URL uses a non-standard web port")
  }

  if (parsed.href.length > 2000) {
    indicators.push("Unusually long URL")
  }

  if (SHORTENERS.includes(hostname)) {
    indicators.push("URL uses a known link-shortening service")
  }

  if (/%[0-9a-f]{2}/i.test(parsed.pathname + parsed.search)) {
    indicators.push("URL contains encoded characters")
  }

  const riskLevel: RiskLevel =
    indicators.length >= 3
      ? "High"
      : indicators.length >= 1
        ? "Medium"
        : "Low"

  return {
    normalizedUrl: parsed.href,
    hostname,
    protocol: parsed.protocol,
    indicators,
    riskLevel,
    assessment:
      indicators.length > 0
        ? "Potential warning signs were identified. Further reputation checks are required."
        : "No basic warning signs were identified. This does not establish that the website is safe.",
  }
}
