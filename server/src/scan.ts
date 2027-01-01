import { z } from "zod";

export const scanRequestSchema = z.object({
  url: z.string().trim().min(1).max(2048),
});

export type RiskLevel = "low" | "suspicious" | "high";
export type IndicatorSeverity = "low" | "medium" | "high";
export type IndicatorCategory = "transport" | "domain" | "structure" | "redirect";

export type ScanIndicator = {
  code: string;
  /** The original human-readable warning string; preserved for API compatibility. */
  title: string;
  severity: IndicatorSeverity;
  weight: number;
  category: IndicatorCategory;
  explanation: string;
  recommendation: string;
};

export type DomainBreakdown = {
  hostname: string;
  rootDomain: string;
  subdomain: string;
  tld: string;
  isIpAddress: boolean;
  isIpv4: boolean;
  isIpv6: boolean;
  isPunycode: boolean;
  port: string;
  path: string;
  hasQuery: boolean;
  hasFragment: boolean;
  urlLength: number;
  scheme: "http:" | "https:";
  isHttps: boolean;
};

export type ScanResult = {
  normalizedUrl: string;
  hostname: string;
  protocol: string;
  /** Reputation has not been verified by an external provider. */
  verdict: "unknown";
  indicators: string[];
  indicatorCount: number;
  assessment: string;
  reputationChecked: false;
  /** Heuristic classification from local warning signs only. */
  riskLevel: RiskLevel;
  riskLabel: "Low risk" | "Suspicious" | "High risk";
  /** Heuristic score from 0 to 100. Not a reputation or probability value. */
  riskScore: number;
  indicatorDetails: ScanIndicator[];
  recommendedActions: string[];
  domain: DomainBreakdown;
  scannedAt: string;
};

export type ScanOutcome =
  | { ok: true; result: ScanResult }
  | { ok: false; error: string };

/** Common multi-label public suffixes used to approximate the registrable domain. */
const MULTI_PART_SUFFIXES = new Set([
  "ac.uk",
  "co.id",
  "co.il",
  "co.in",
  "co.jp",
  "co.kr",
  "co.nz",
  "co.th",
  "co.uk",
  "co.za",
  "com.ar",
  "com.au",
  "com.br",
  "com.cn",
  "com.co",
  "com.hk",
  "com.mx",
  "com.my",
  "com.pe",
  "com.ph",
  "com.sa",
  "com.sg",
  "com.tr",
  "com.tw",
  "com.ua",
  "com.vn",
  "gov.uk",
  "net.au",
  "org.au",
  "org.uk",
]);

const INDICATOR_CATALOG = {
  insecure_transport: {
    title: "Connection does not use HTTPS",
    severity: "medium",
    weight: 20,
    category: "transport",
    explanation:
      "The URL uses plain HTTP. Anyone on the network path could read or alter what is sent to the page.",
    recommendation:
      "Do not enter passwords, payment details or personal information on an HTTP page. Leave the site and look for HTTPS instead.",
  },
  punycode: {
    title: "Internationalized domain encoding detected",
    severity: "high",
    weight: 25,
    category: "domain",
    explanation:
      "The hostname contains punycode (xn--). Encoded domains can look almost identical to a trusted brand while pointing somewhere else.",
    recommendation:
      "Check the domain spelling carefully and reach the organization through an official app or a bookmark you already trust.",
  },
  brand_subdomain: {
    title: "Brand name used in a subdomain of another domain",
    severity: "high",
    weight: 28,
    category: "domain",
    explanation:
      "The address places a well-known brand name in a subdomain while the registrable domain is a different domain that is not on NUVOR's heuristic list of official domains for that brand.",
    recommendation:
      "Ignore the subdomain and check the registrable domain at the end of the address. Reach the brand through its official app or website.",
  },
  brand_lookalike: {
    title: "Brand name embedded in a look-alike domain",
    severity: "high",
    weight: 26,
    category: "domain",
    explanation:
      "The registrable domain combines a well-known brand name with extra words or another domain, and does not match NUVOR's heuristic list of official domains for that brand.",
    recommendation:
      "Do not sign in or pay through this address. Type the brand's official domain yourself or use its official app.",
  },
  many_subdomains: {
    title: "Unusually many subdomains",
    severity: "medium",
    weight: 15,
    category: "domain",
    explanation:
      "The hostname has more than four labels. Long chains of subdomains are sometimes used to bury a misleading domain at the end of an address.",
    recommendation:
      "Find the registrable domain (the part immediately before the TLD) and confirm it belongs to the organization you expect.",
  },
  long_hostname: {
    title: "Unusually long hostname",
    severity: "medium",
    weight: 12,
    category: "domain",
    explanation:
      "The hostname is longer than 50 characters. Long addresses are harder to read and are sometimes used to hide the real destination.",
    recommendation:
      "Read the address from right to left and check the domain just before the TLD before trusting the link.",
  },
  ip_literal: {
    title: "URL uses an IPv4 address",
    severity: "medium",
    weight: 20,
    category: "domain",
    explanation:
      "The link points to a raw IPv4 address instead of a domain name. Public services normally use domain names and TLS certificates.",
    recommendation:
      "Avoid signing in or making payments on raw IP addresses unless you personally manage the server.",
  },
  ipv6_literal: {
    title: "URL uses an IPv6 address",
    severity: "medium",
    weight: 20,
    category: "domain",
    explanation:
      "The link points to a raw IPv6 address instead of a domain name. Public services normally use domain names and TLS certificates.",
    recommendation:
      "Avoid signing in or making payments on raw IP addresses unless you personally manage the server.",
  },
  nonstandard_port: {
    title: "URL uses a non-standard web port",
    severity: "medium",
    weight: 15,
    category: "structure",
    explanation:
      "The URL specifies a port other than 80 or 443. Services on unusual ports are often temporary hosts, proxies or administration panels.",
    recommendation:
      "Confirm that the service is expected to run on that port before interacting with it.",
  },
  shortener: {
    title: "URL uses a known link-shortening service",
    severity: "medium",
    weight: 20,
    category: "redirect",
    explanation:
      "Link shorteners hide the final destination, so you cannot see where the link leads before opening it.",
    recommendation:
      "Preview or expand the destination with a trusted tool, or ask the sender for the full URL instead of opening the short link.",
  },
  encoded_chars: {
    title: "URL contains encoded characters",
    severity: "low",
    weight: 8,
    category: "structure",
    explanation:
      "The URL contains percent-encoded characters. Encoding is normal in many URLs, but it is also used to obscure destinations or bypass filters.",
    recommendation:
      "Be cautious if encoded characters appear in the domain or in an unexpected redirect parameter.",
  },
} as const;

type IndicatorCode = keyof typeof INDICATOR_CATALOG;

const SHORTENERS = [
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "is.gd",
  "cutt.ly",
  "shorturl.at",
];

/**
 * Brand tokens checked against the registrable domain and subdomain labels.
 * The official-domain list covers common regional sites so everyday visits
 * to a brand's own domains are not flagged.
 */
const BRAND_DOMAINS: Record<string, string[]> = {
  paypal: [
    "paypal.com",
    "paypal.me",
    "paypal.co.uk",
    "paypal.de",
    "paypal.fr",
    "paypal.it",
    "paypal.es",
    "paypal.ca",
    "paypal.com.au",
    "paypal.com.br",
    "paypal.com.mx",
    "paypal.co.in",
    "paypal.co.jp",
  ],
  apple: ["apple.com", "icloud.com", "apple.com.cn"],
  icloud: ["icloud.com", "apple.com"],
  microsoft: ["microsoft.com", "microsoft.co.uk", "microsoft.de", "microsoft.fr"],
  google: [
    "google.com",
    "google.co.uk",
    "google.de",
    "google.fr",
    "google.ca",
    "google.com.au",
    "google.co.jp",
    "google.co.in",
    "google.es",
    "google.it",
    "google.nl",
    "google.se",
    "google.ch",
    "google.at",
    "google.be",
    "google.dk",
    "google.no",
    "google.fi",
    "google.ie",
    "google.pt",
    "google.pl",
    "google.com.br",
    "google.com.mx",
    "google.com.sg",
    "google.co.kr",
    "google.co.nz",
    "google.co.za",
    "google.ae",
    "google.com.tr",
    "google.com.hk",
    "google.com.tw",
  ],
  gmail: ["gmail.com", "google.com"],
  amazon: [
    "amazon.com",
    "amazon.co.uk",
    "amazon.de",
    "amazon.fr",
    "amazon.ca",
    "amazon.com.au",
    "amazon.co.jp",
    "amazon.in",
    "amazon.it",
    "amazon.es",
    "amazon.nl",
    "amazon.se",
    "amazon.pl",
    "amazon.com.br",
    "amazon.com.mx",
    "amazon.sg",
    "amazon.ae",
    "amazon.com.tr",
  ],
  netflix: ["netflix.com"],
  facebook: ["facebook.com"],
  instagram: ["instagram.com"],
  whatsapp: ["whatsapp.com"],
  dhl: ["dhl.com", "dhl.de", "dhl.co.uk"],
  fedex: ["fedex.com"],
  usps: ["usps.com"],
  binance: ["binance.com", "binance.us"],
  coinbase: ["coinbase.com"],
  wellsfargo: ["wellsfargo.com"],
  citibank: ["citibank.com"],
  hsbc: ["hsbc.com", "hsbc.co.uk"],
  barclays: ["barclays.co.uk", "barclays.com"],
  santander: ["santander.com", "santander.co.uk"],
};

function tokenizeHostname(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function isOfficialBrandDomain(hostname: string, token: string): boolean {
  return (BRAND_DOMAINS[token] ?? []).some(
    (official) => hostname === official || hostname.endsWith(`.${official}`),
  );
}

function detectBrandImpersonation(domain: DomainBreakdown): IndicatorCode | null {
  if (domain.isIpAddress) return null;

  const rootTokens = new Set(tokenizeHostname(domain.rootDomain));
  const subdomainTokens = new Set(tokenizeHostname(domain.subdomain));

  for (const token of Object.keys(BRAND_DOMAINS)) {
    if (rootTokens.has(token) && !isOfficialBrandDomain(domain.rootDomain, token)) {
      return "brand_lookalike";
    }
  }

  for (const token of subdomainTokens) {
    if (
      BRAND_DOMAINS[token] &&
      !isOfficialBrandDomain(domain.rootDomain, token)
    ) {
      return "brand_subdomain";
    }
  }

  return null;
}

function buildIndicator(code: IndicatorCode): ScanIndicator {
  const entry = INDICATOR_CATALOG[code];
  return {
    code,
    title: entry.title,
    severity: entry.severity,
    weight: entry.weight,
    category: entry.category,
    explanation: entry.explanation,
    recommendation: entry.recommendation,
  };
}

export function classifyRiskScore(score: number): {
  riskLevel: RiskLevel;
  riskLabel: ScanResult["riskLabel"];
} {
  if (score >= 45) return { riskLevel: "high", riskLabel: "High risk" };
  if (score >= 20) return { riskLevel: "suspicious", riskLabel: "Suspicious" };
  return { riskLevel: "low", riskLabel: "Low risk" };
}

export function getDomainBreakdown(parsedUrl: URL): DomainBreakdown {
  const hostname = parsedUrl.hostname.toLowerCase();
  const isIpv4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname);
  const isIpv6 = hostname.startsWith("[") && hostname.endsWith("]");
  const isIpAddress = isIpv4 || isIpv6;

  let rootDomain = hostname;
  let subdomain = "";
  let tld = "";

  if (!isIpAddress) {
    const labels = hostname.replace(/\.$/, "").split(".").filter(Boolean);
    tld = labels.length > 1 ? (labels.at(-1) ?? "") : "";
    const lastTwo =
      labels.length >= 2 ? labels.slice(-2).join(".") : hostname;
    if (MULTI_PART_SUFFIXES.has(lastTwo) && labels.length >= 3) {
      rootDomain = labels.slice(-3).join(".");
    } else {
      rootDomain = lastTwo;
    }
    subdomain = labels
      .slice(0, Math.max(0, labels.length - rootDomain.split(".").length))
      .join(".");
  }

  return {
    hostname,
    rootDomain,
    subdomain,
    tld,
    isIpAddress,
    isIpv4,
    isIpv6,
    isPunycode: hostname.startsWith("xn--") || hostname.includes(".xn--"),
    port: parsedUrl.port,
    path: parsedUrl.pathname || "/",
    hasQuery: parsedUrl.search !== "",
    hasFragment: parsedUrl.hash !== "",
    urlLength: parsedUrl.href.length,
    scheme: parsedUrl.protocol as "http:" | "https:",
    isHttps: parsedUrl.protocol === "https:",
  };
}

/**
 * Parse a URL string using the same rules as LinkGuard.
 * Accepts bare hostnames by assuming HTTPS; rejects non-web schemes and credentials.
 */
export function parseWebUrl(
  input: string,
): { ok: true; url: URL } | { ok: false; error: string } {
  let parsedUrl: URL;

  try {
    const candidate = input.includes("://") ? input : `https://${input}`;
    parsedUrl = new URL(candidate);
  } catch {
    return { ok: false, error: "The URL format is invalid." };
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    return {
      ok: false,
      error: "Only HTTP and HTTPS URLs are supported.",
    };
  }

  if (parsedUrl.username || parsedUrl.password) {
    return {
      ok: false,
      error: "URLs containing embedded credentials are not supported.",
    };
  }

  if (!parsedUrl.hostname) {
    return { ok: false, error: "The URL format is invalid." };
  }

  return { ok: true, url: parsedUrl };
}

/**
 * Validate and analyze a URL using only local heuristics.
 * This function does not make outbound network requests to the submitted URL.
 */
export function analyzeScanInput(input: string): ScanOutcome {
  const parsed = parseWebUrl(input);

  if (parsed.ok === false) {
    return { ok: false, error: parsed.error };
  }

  const parsedUrl = parsed.url;
  const hostname = parsedUrl.hostname.toLowerCase();
  const domain = getDomainBreakdown(parsedUrl);
  const details: ScanIndicator[] = [];
  const add = (code: IndicatorCode) => {
    details.push(buildIndicator(code));
  };

  if (parsedUrl.protocol === "http:") {
    add("insecure_transport");
  }

  if (hostname.startsWith("xn--") || hostname.includes(".xn--")) {
    add("punycode");
  }

  const brandIndicator = detectBrandImpersonation(domain);
  if (brandIndicator) {
    add(brandIndicator);
  }

  if (hostname.split(".").length > 4) {
    add("many_subdomains");
  }

  if (hostname.length > 50) {
    add("long_hostname");
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
    add("ip_literal");
  } else if (hostname.startsWith("[") && hostname.endsWith("]")) {
    add("ipv6_literal");
  }

  if (parsedUrl.port && !["80", "443"].includes(parsedUrl.port)) {
    add("nonstandard_port");
  }

  if (SHORTENERS.includes(hostname)) {
    add("shortener");
  }

  if (/%[0-9a-f]{2}/i.test(parsedUrl.pathname + parsedUrl.search)) {
    add("encoded_chars");
  }

  const riskScore = Math.min(
    100,
    details.reduce((total, indicator) => total + indicator.weight, 0),
  );
  const { riskLevel, riskLabel } = classifyRiskScore(riskScore);

  const indicators = details.map((indicator) => indicator.title);

  const recommendedActions: string[] = [];
  for (const indicator of details) {
    if (!recommendedActions.includes(indicator.recommendation)) {
      recommendedActions.push(indicator.recommendation);
    }
  }

  if (details.length === 0) {
    recommendedActions.push(
      "Do not enter credentials or payment details unless you reached the site through a trusted bookmark or app.",
      "Confirm the domain spelling and that HTTPS is in use before sharing any information.",
      "No warning signs does not prove the site is safe. Treat unsolicited links with caution.",
    );
  }

  recommendedActions.push(
    "If the link arrived unexpectedly, verify with the organization through an official app or website you already use.",
  );

  let assessment: string;
  if (riskLevel === "high") {
    assessment =
      "Multiple strong warning signs were identified. Treat this link as high risk until it is verified through an independent, trusted channel.";
  } else if (riskLevel === "suspicious") {
    assessment =
      "Warning signs were identified. Treat this link as suspicious and verify it through an official channel before interacting with it.";
  } else if (details.length > 0) {
    assessment =
      "Only minor warning signs were identified, and reputation is not verified. Proceed with caution.";
  } else {
    assessment =
      "No basic warning signs were identified. This does not establish that the website is safe.";
  }

  return {
    ok: true,
    result: {
      normalizedUrl: parsedUrl.href,
      hostname,
      protocol: parsedUrl.protocol,
      verdict: "unknown",
      indicators,
      indicatorCount: indicators.length,
      assessment,
      reputationChecked: false,
      riskLevel,
      riskLabel,
      riskScore,
      indicatorDetails: details,
      recommendedActions,
      domain,
      scannedAt: new Date().toISOString(),
    },
  };
}
