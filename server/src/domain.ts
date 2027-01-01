import { Resolver } from "node:dns/promises";

import {
  getDomainBreakdown,
  parseWebUrl,
  type DomainBreakdown,
} from "./scan.js";

export type DnsSectionStatus =
  | "ok"
  | "no_records"
  | "timeout"
  | "error"
  | "not_applicable";

export type DnsSection = {
  status: DnsSectionStatus;
  records: string[];
  note?: string;
};

export type DnsRecords = {
  a: DnsSection;
  aaaa: DnsSection;
  cname: DnsSection;
  mx: DnsSection;
  ns: DnsSection;
  txt: DnsSection;
};

export type DnsResolverLike = {
  resolve4(hostname: string): Promise<string[]>;
  resolve6(hostname: string): Promise<string[]>;
  resolveCname(hostname: string): Promise<string[]>;
  resolveMx(
    hostname: string,
  ): Promise<Array<{ exchange: string; priority: number }>>;
  resolveNs(hostname: string): Promise<string[]>;
  resolveTxt(hostname: string): Promise<string[][]>;
};

export type DomainProviderStatus = {
  id: string;
  name: string;
  status: "connected" | "unavailable" | "not_connected" | "not_applicable";
  detail: string;
};

export type DomainLookupResult = {
  input: string;
  normalizedUrl: string;
  hostname: string;
  domain: DomainBreakdown;
  https: {
    scheme: "http:" | "https:";
    usesHttpsScheme: boolean;
    schemeAssumed: boolean;
    tlsCertificate: "not_inspected";
    note: string;
  };
  dns: {
    status: "resolved" | "no_records" | "partial" | "unavailable" | "not_applicable";
    resolver: "system_dns";
    checkedAt: string;
    records: DnsRecords;
  };
  ip: {
    addresses: Array<{ address: string; family: "IPv4" | "IPv6"; source: "dns" | "input" }>;
    geolocation: "unavailable";
    asn: "unavailable";
    ownership: "unavailable";
    note: string;
  };
  reputation: {
    status: "listed" | "not_listed" | "unavailable";
    provider: "URLhaus" | null;
    reason: string;
    urlCount?: number;
    reference?: string;
    blacklists?: Record<string, string>;
  };
  providers: DomainProviderStatus[];
  lookupMs: number;
  checkedAt: string;
};

export type DomainLookupOutcome =
  | { ok: true; result: DomainLookupResult }
  | { ok: false; error: string };

const MAX_RECORDS = 12;
const DNS_TIMEOUT_MS = 4000;

const NOT_CONNECTED_REPUTATION =
  "No external threat-intelligence provider is configured. NUVOR will not estimate reputation.";

type UrlhausLookup = {
  status: "listed" | "not_listed" | "unavailable";
  reason: string;
  urlCount?: number;
  reference?: string;
  blacklists?: Record<string, string>;
};

async function lookupUrlhausHost(host: string, authKey?: string): Promise<UrlhausLookup> {
  if (!authKey) return { status: "unavailable", reason: NOT_CONNECTED_REPUTATION };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch("https://urlhaus-api.abuse.ch/v1/host/", {
      method: "POST",
      headers: { "Auth-Key": authKey, "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams({ host }),
      signal: controller.signal,
    });
    if (!response.ok) return { status: "unavailable", reason: "URLhaus returned HTTP " + response.status + "." };
    const data: unknown = await response.json();
    if (!data || typeof data !== "object") return { status: "unavailable", reason: "URLhaus returned an unreadable response." };
    const result = data as { query_status?: unknown; url_count?: unknown; urlhaus_reference?: unknown; blacklists?: unknown };
    if (result.query_status === "no_results") return { status: "not_listed", reason: "URLhaus has no malware-distribution records for this host." };
    if (result.query_status !== "ok") return { status: "unavailable", reason: "URLhaus could not complete this host lookup." };
    const blacklists = result.blacklists && typeof result.blacklists === "object"
      ? Object.fromEntries(Object.entries(result.blacklists).filter((entry): entry is [string, string] => typeof entry[1] === "string"))
      : undefined;
    return {
      status: "listed",
      reason: "URLhaus has records associated with this host. This is malware-distribution intelligence, not a general phishing verdict.",
      urlCount: typeof result.url_count === "string" || typeof result.url_count === "number" ? Number(result.url_count) : undefined,
      reference: typeof result.urlhaus_reference === "string" ? result.urlhaus_reference : undefined,
      blacklists,
    };
  } catch {
    return { status: "unavailable", reason: "URLhaus could not be reached or timed out." };
  } finally {
    clearTimeout(timeout);
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const error = new Error("DNS lookup timed out") as Error & { code?: string };
      error.code = "ETIMEOUT";
      reject(error);
    }, ms);
    timer.unref?.();
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** Create a DNS resolver with a bounded per-query timeout. */
export function createSystemResolver(timeoutMs = DNS_TIMEOUT_MS): DnsResolverLike {
  const resolver = new Resolver({ timeout: timeoutMs, tries: 1 });
  const run = <T>(promise: Promise<T>) => withTimeout(promise, timeoutMs);
  return {
    resolve4: (hostname) => run(resolver.resolve4(hostname)),
    resolve6: (hostname) => run(resolver.resolve6(hostname)),
    resolveCname: (hostname) => run(resolver.resolveCname(hostname)),
    resolveMx: (hostname) => run(resolver.resolveMx(hostname)),
    resolveNs: (hostname) => run(resolver.resolveNs(hostname)),
    resolveTxt: (hostname) => run(resolver.resolveTxt(hostname)),
  };
}

function mapDnsError(error: unknown): DnsSection {
  const code =
    error && typeof error === "object"
      ? (error as { code?: unknown }).code
      : undefined;

  if (code === "ENOTFOUND" || code === "ENODATA" || code === "NOTFOUND") {
    return {
      status: "no_records",
      records: [],
      note: "No records of this type were found.",
    };
  }
  if (code === "ETIMEOUT" || code === "ETIMEDOUT") {
    return {
      status: "timeout",
      records: [],
      note: "The DNS query timed out before a response arrived.",
    };
  }
  return {
    status: "error",
    records: [],
    note: "The DNS resolver could not complete this query.",
  };
}

async function settleSection(
  query: () => Promise<string[]>,
): Promise<DnsSection> {
  try {
    const records = (await query())
      .map((record) => record.trim())
      .filter(Boolean)
      .slice(0, MAX_RECORDS);
    if (records.length === 0) {
      return {
        status: "no_records",
        records: [],
        note: "No records of this type were found.",
      };
    }
    return { status: "ok", records };
  } catch (error) {
    return mapDnsError(error);
  }
}

const NOT_APPLICABLE: DnsSection = {
  status: "not_applicable",
  records: [],
  note: "DNS records are not looked up for IP address literals.",
};

/**
 * Resolve a URL or domain name and report only verifiable local/DNS facts.
 * NUVOR never connects to the submitted website and never fabricates
 * reputation, ownership, domain age or geolocation data.
 */
export async function lookupDomain(
  input: string,
  resolver: DnsResolverLike = createSystemResolver(),
  threatIntel: { urlhausAuthKey?: string } = {},
): Promise<DomainLookupOutcome> {
  const startedAt = Date.now();
  const trimmed = input.trim();

  if (!trimmed) {
    return { ok: false, error: "Please enter a URL or domain name." };
  }

  const schemeMatch = /^([a-z][a-z0-9+.-]*):/i.exec(trimmed);
  if (
    schemeMatch &&
    !/^https?$/i.test(schemeMatch[1]) &&
    !trimmed.includes("://")
  ) {
    return {
      ok: false,
      error: "Only HTTP and HTTPS URLs or domain names are supported.",
    };
  }

  const parsed = parseWebUrl(trimmed);
  if (parsed.ok === false) {
    return { ok: false, error: parsed.error.replace("URLs", "Inputs") };
  }

  const url = parsed.url;
  const breakdown = getDomainBreakdown(url);
  const hostname = breakdown.hostname;
  const schemeAssumed = !/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed);
  const checkedAt = new Date().toISOString();

  let records: DnsRecords;
  let dnsStatus: DomainLookupResult["dns"]["status"];
  let resolverConnected = false;

  if (breakdown.isIpAddress) {
    records = {
      a: NOT_APPLICABLE,
      aaaa: NOT_APPLICABLE,
      cname: NOT_APPLICABLE,
      mx: NOT_APPLICABLE,
      ns: NOT_APPLICABLE,
      txt: NOT_APPLICABLE,
    };
    dnsStatus = "not_applicable";
  } else {
    const [a, aaaa, cname, mx, ns, txt] = await Promise.all([
      settleSection(() => resolver.resolve4(hostname)),
      settleSection(() => resolver.resolve6(hostname)),
      settleSection(() => resolver.resolveCname(hostname)),
      settleSection(async () =>
        (await resolver.resolveMx(hostname))
          .slice()
          .sort((left, right) => left.priority - right.priority)
          .map((record) =>
            record.exchange
              ? `${record.priority} ${record.exchange}`
              : `${record.priority} (null MX - no mail accepted)`,
          ),
      ),
      settleSection(() => resolver.resolveNs(hostname)),
      settleSection(async () =>
        (await resolver.resolveTxt(hostname)).map((chunks) =>
          chunks.join("").slice(0, 255),
        ),
      ),
    ]);

    records = { a, aaaa, cname, mx, ns, txt };
    const sections = [a, aaaa, cname, mx, ns, txt];
    const okCount = sections.filter((section) => section.status === "ok").length;
    const failedCount = sections.filter(
      (section) => section.status === "error" || section.status === "timeout",
    ).length;

    resolverConnected = okCount > 0 || failedCount < sections.length;

    if (okCount > 0 && failedCount > 0) {
      dnsStatus = "partial";
    } else if (okCount > 0) {
      dnsStatus = "resolved";
    } else if (failedCount === 0) {
      dnsStatus = "no_records";
    } else if (failedCount === sections.length) {
      dnsStatus = "unavailable";
    } else {
      dnsStatus = "partial";
    }
  }

  const reputation: UrlhausLookup = breakdown.isIpAddress
    ? { status: "unavailable" as const, reason: "URLhaus host lookup is not run for IP literals." }
    : await lookupUrlhausHost(hostname, threatIntel.urlhausAuthKey);

  const ipAddresses: DomainLookupResult["ip"]["addresses"] = [];
  for (const address of records.a.records) {
    ipAddresses.push({ address, family: "IPv4", source: "dns" });
  }
  for (const address of records.aaaa.records) {
    ipAddresses.push({ address, family: "IPv6", source: "dns" });
  }
  if (breakdown.isIpv4) {
    ipAddresses.unshift({ address: hostname, family: "IPv4", source: "input" });
  } else if (breakdown.isIpv6) {
    ipAddresses.unshift({
      address: hostname.replace(/^\[|\]$/g, ""),
      family: "IPv6",
      source: "input",
    });
  }

  const addressCount = ipAddresses.length;
  const providers: DomainProviderStatus[] = [
    {
      id: "system_dns",
      name: "System DNS resolver",
      status: breakdown.isIpAddress
        ? "not_applicable"
        : resolverConnected
          ? "connected"
          : "unavailable",
      detail: breakdown.isIpAddress
        ? "The input is an IP address literal, so DNS records were not queried."
        : resolverConnected
          ? "A, AAAA, CNAME, MX, NS and TXT queries were sent to the server's DNS resolver."
          : "The server could not obtain DNS answers from its resolver.",
    },
    {
      id: "threat_reputation",
      name: "Threat reputation feed",
      status: threatIntel.urlhausAuthKey ? (reputation.status === "unavailable" ? "unavailable" : "connected") : "not_connected",
      detail: threatIntel.urlhausAuthKey ? reputation.reason : NOT_CONNECTED_REPUTATION,
    },
    {
      id: "registration_data",
      name: "WHOIS / RDAP registration data",
      status: "not_connected",
      detail:
        "Domain age, registrar and ownership require a WHOIS/RDAP provider, which is not connected.",
    },
    {
      id: "ip_intelligence",
      name: "IP geolocation & ASN intelligence",
      status: "not_connected",
      detail: "No IP intelligence provider is configured.",
    },
  ];

  return {
    ok: true,
    result: {
      input: trimmed,
      normalizedUrl: url.href,
      hostname,
      domain: breakdown,
      https: {
        scheme: breakdown.scheme,
        usesHttpsScheme: breakdown.isHttps,
        schemeAssumed,
        tlsCertificate: "not_inspected",
        note: schemeAssumed
          ? "No scheme was supplied, so HTTPS was assumed for parsing. NUVOR did not connect to the site or inspect its certificate."
          : "The URL uses the scheme shown above. NUVOR did not connect to the site or inspect its TLS certificate.",
      },
      dns: {
        status: dnsStatus,
        resolver: "system_dns",
        checkedAt,
        records,
      },
      ip: {
        addresses: ipAddresses,
        geolocation: "unavailable",
        asn: "unavailable",
        ownership: "unavailable",
        note:
          addressCount > 0
            ? "Addresses shown are IP literals from the input or DNS answers received at lookup time."
            : "No IP addresses were returned by DNS.",
      },
      reputation: {
        status: reputation.status,
        provider: threatIntel.urlhausAuthKey ? "URLhaus" : null,
        reason: reputation.reason,
        ...(reputation.urlCount !== undefined ? { urlCount: reputation.urlCount } : {}),
        ...(reputation.reference ? { reference: reputation.reference } : {}),
        ...(reputation.blacklists ? { blacklists: reputation.blacklists } : {}),
      },
      providers,
      lookupMs: Date.now() - startedAt,
      checkedAt,
    },
  };
}
