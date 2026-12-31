import { isIP } from "node:net";

export type IpReputationRecord = {
  address: string;
  abuseConfidenceScore: number;
  totalReports: number;
  lastReportedAt: string | null;
  countryCode: string | null;
  usageType: string | null;
};

export type IpReputationOutcome =
  | { status: "checked"; records: IpReputationRecord[]; detail: string }
  | { status: "unavailable"; records: []; detail: string };

type AbuseIpDbResponse = {
  data?: {
    ipAddress?: unknown;
    isPublic?: unknown;
    abuseConfidenceScore?: unknown;
    totalReports?: unknown;
    lastReportedAt?: unknown;
    countryCode?: unknown;
    usageType?: unknown;
  };
};

function ipv4Number(address: string): number {
  return address.split(".").reduce(
    (value, octet) => ((value << 8) | Number(octet)) >>> 0,
    0,
  );
}

function inIpv4Range(address: number, network: string, prefix: number): boolean {
  const base = ipv4Number(network);
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return (address & mask) === (base & mask);
}

/**
 * Only globally routable addresses are eligible for third-party reputation
 * lookups. This deliberately rejects special-purpose and documentation
 * networks rather than risking disclosure of non-public infrastructure.
 */
function isPublicAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) {
    const nonPublicRanges: Array<[string, number]> = [
      ["0.0.0.0", 8],
      ["10.0.0.0", 8],
      ["100.64.0.0", 10],
      ["127.0.0.0", 8],
      ["169.254.0.0", 16],
      ["172.16.0.0", 12],
      ["192.0.0.0", 24],
      ["192.0.2.0", 24],
      ["192.88.99.0", 24],
      ["192.168.0.0", 16],
      ["198.18.0.0", 15],
      ["198.51.100.0", 24],
      ["203.0.113.0", 24],
      ["224.0.0.0", 4],
      ["240.0.0.0", 4],
    ];
    const numeric = ipv4Number(address);
    return !nonPublicRanges.some(([network, prefix]) =>
      inIpv4Range(numeric, network, prefix),
    );
  }
  if (version === 6) {
    const normalized = address.toLowerCase();
    if (normalized.startsWith("::ffff:")) return false;
    const first = Number.parseInt(normalized.split(":")[0] || "0", 16);
    if (!Number.isFinite(first) || (first & 0xe000) !== 0x2000) return false;
    // Exclude documentation, protocol-assignment, and transition ranges.
    if (
      normalized.startsWith("2001:db8:") ||
      /^2001:(?:0{0,3}[01])(?::|$)/.test(normalized) ||
      normalized.startsWith("2002:") ||
      normalized.startsWith("3fff:")
    ) return false;
    return true;
  }
  return false;
}

/**
 * Query AbuseIPDB only for public IP addresses. Keys stay server-side and
 * responses are reduced to non-sensitive aggregate fields (no report comments).
 */
export async function lookupIpReputation(
  addresses: string[],
  apiKey: string | undefined,
  fetcher: typeof fetch = fetch,
): Promise<IpReputationOutcome> {
  if (!apiKey) {
    return {
      status: "unavailable",
      records: [],
      detail: "No external IP reputation provider is configured.",
    };
  }

  const targets = [...new Set(addresses.filter(isPublicAddress))].slice(0, 2);
  if (targets.length === 0) {
    return {
      status: "unavailable",
      records: [],
      detail: "No public IP address was available for reputation lookup.",
    };
  }

  const records: IpReputationRecord[] = [];
  try {
    for (const address of targets) {
      const endpoint = new URL("https://api.abuseipdb.com/api/v2/check");
      endpoint.searchParams.set("ipAddress", address);
      endpoint.searchParams.set("maxAgeInDays", "90");
      const response = await fetcher(endpoint, {
        method: "GET",
        headers: { Key: apiKey, Accept: "application/json" },
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) {
        return {
          status: "unavailable",
          records: [],
          detail:
            response.status === 429
              ? "The AbuseIPDB daily request limit was reached."
              : "The AbuseIPDB provider could not complete this lookup.",
        };
      }
      const payload = (await response.json()) as AbuseIpDbResponse;
      const data = payload.data;
      if (
        !data ||
        data.isPublic !== true ||
        data.ipAddress !== address ||
        typeof data.abuseConfidenceScore !== "number" ||
        !Number.isInteger(data.abuseConfidenceScore) ||
        data.abuseConfidenceScore < 0 ||
        data.abuseConfidenceScore > 100 ||
        typeof data.totalReports !== "number" ||
        !Number.isSafeInteger(data.totalReports) ||
        data.totalReports < 0 ||
        (data.lastReportedAt !== undefined &&
          data.lastReportedAt !== null &&
          (typeof data.lastReportedAt !== "string" ||
            !Number.isFinite(Date.parse(data.lastReportedAt)))) ||
        (data.countryCode !== undefined &&
          data.countryCode !== null &&
          (typeof data.countryCode !== "string" ||
            !/^[A-Z]{2}$/.test(data.countryCode)))
      ) {
        return {
          status: "unavailable",
          records: [],
          detail: "The AbuseIPDB provider returned an invalid response.",
        };
      }
      records.push({
        address,
        abuseConfidenceScore: Math.max(0, Math.min(100, data.abuseConfidenceScore)),
        totalReports: Math.max(0, data.totalReports),
        lastReportedAt:
          typeof data.lastReportedAt === "string" ? data.lastReportedAt : null,
        countryCode: typeof data.countryCode === "string" ? data.countryCode : null,
        usageType: typeof data.usageType === "string" ? data.usageType.slice(0, 80) : null,
      });
    }
    return {
      status: "checked",
      records,
      detail: "Public IP addresses were checked against AbuseIPDB reports from the last 90 days.",
    };
  } catch {
    return {
      status: "unavailable",
      records: [],
      detail: "The AbuseIPDB provider timed out or could not be reached.",
    };
  }
}
