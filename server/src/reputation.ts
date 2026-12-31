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

function isPublicAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) {
    const octets = address.split(".").map(Number);
    const [a, b] = octets;
    if (a === undefined || b === undefined) return false;
    if (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 0) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19 || b === 51)) ||
      (a === 203 && b === 0)
    ) return false;
    return true;
  }
  if (version === 6) {
    const first = Number.parseInt(address.split(":")[0] || "0", 16);
    // Only global-unicast 2000::/3 is eligible; exclude documentation space.
    return Number.isFinite(first) && (first & 0xe000) === 0x2000 &&
      !address.toLowerCase().startsWith("2001:db8:");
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
        typeof data.totalReports !== "number"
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
