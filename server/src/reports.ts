import crypto from "node:crypto";
import { isIP } from "node:net";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";

import {
  analyzeScanInput,
  type RiskLevel,
} from "./scan.js";

export const REPORT_CATEGORIES = [
  "phishing",
  "malware",
  "scam_fraud",
  "impersonation",
  "suspicious_redirect",
  "other",
] as const;

export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export const REPORT_CATEGORY_LABELS: Record<ReportCategory, string> = {
  phishing: "Phishing",
  malware: "Malware or malicious download",
  scam_fraud: "Scam or fraud",
  impersonation: "Brand impersonation",
  suspicious_redirect: "Suspicious redirect",
  other: "Other concern",
};

export const REPORT_STATUSES = ["pending", "verified", "rejected"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  pending: "Pending review",
  verified: "Verified by moderator",
  rejected: "Rejected",
};

export const MAX_REPORT_DESCRIPTION = 500;

export const submitReportSchema = z.object({
  url: z.string().trim().min(1).max(2048),
  category: z.enum(REPORT_CATEGORIES),
  description: z.string().max(MAX_REPORT_DESCRIPTION).optional().default(""),
});

export const mineReportsSchema = z.object({
  tokens: z.array(z.string().min(16).max(128)).max(50),
});

export const moderationSchema = z.object({
  status: z.enum(REPORT_STATUSES),
});

export type StoredReport = {
  id: string;
  /** SHA-256 of the reporter's ownership token. The raw token is never stored. */
  tokenHash: string;
  /** Full normalized URL; kept private and never returned in public listings. */
  url: string;
  hostname: string;
  category: ReportCategory;
  /** Reporter's description; kept private and shown only to its owner. */
  description: string;
  status: ReportStatus;
  confirmations: number;
  riskLevel: RiskLevel;
  riskScore: number;
  createdAt: string;
  updatedAt: string;
};

export type PublicReport = {
  id: string;
  hostname: string;
  category: ReportCategory;
  categoryLabel: string;
  status: ReportStatus;
  statusLabel: string;
  confirmations: number;
  riskLevel: RiskLevel;
  createdAt: string;
  updatedAt: string;
};

export type OwnReport = PublicReport & {
  url: string;
  description: string;
};

export type ReportSummary = {
  total: number;
  pending: number;
  verified: number;
  rejected: number;
};

export type SubmitReportOutcome =
  | {
      ok: true;
      status: 200 | 201;
      duplicate: boolean;
      report: PublicReport;
      ownershipToken?: string;
      ownReport?: OwnReport;
      message: string;
    }
  | { ok: false; status: number; error: string };

export type ModerationOutcome =
  | { ok: true; report: PublicReport }
  | { ok: false; status: number; error: string };

type StoreFile = {
  version: 1;
  reports: StoredReport[];
};

const REPORT_ID_PATTERN = /^rpt_[a-f0-9]{16}$/;

function isStoredReport(value: unknown): value is StoredReport {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.id !== "string" ||
    !REPORT_ID_PATTERN.test(candidate.id) ||
    typeof candidate.tokenHash !== "string" ||
    !/^[a-f0-9]{64}$/.test(candidate.tokenHash) ||
    typeof candidate.url !== "string" ||
    typeof candidate.hostname !== "string" ||
    typeof candidate.category !== "string" ||
    !(REPORT_CATEGORIES as readonly string[]).includes(candidate.category) ||
    typeof candidate.description !== "string" ||
    candidate.description.length > MAX_REPORT_DESCRIPTION ||
    typeof candidate.status !== "string" ||
    !(REPORT_STATUSES as readonly string[]).includes(candidate.status) ||
    !Number.isSafeInteger(candidate.confirmations) ||
    (candidate.confirmations as number) < 1 ||
    typeof candidate.riskLevel !== "string" ||
    !(["low", "suspicious", "high"] as const).includes(candidate.riskLevel as RiskLevel) ||
    !Number.isSafeInteger(candidate.riskScore) ||
    (candidate.riskScore as number) < 0 ||
    (candidate.riskScore as number) > 100 ||
    typeof candidate.createdAt !== "string" ||
    !Number.isFinite(Date.parse(candidate.createdAt)) ||
    typeof candidate.updatedAt !== "string" ||
    !Number.isFinite(Date.parse(candidate.updatedAt))
  ) {
    return false;
  }

  try {
    const parsed = new URL(candidate.url);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      parsed.username === "" &&
      parsed.password === "" &&
      parsed.href === candidate.url &&
      parsed.hostname === candidate.hostname &&
      isPublicReportableHost(candidate.hostname)
    );
  } catch {
    return false;
  }
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

export function generateOwnershipToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}

export function sanitizeDescription(value: string): string {
  return value
    .replace(/\r\n/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function ipv4ToNumber(host: string): number {
  return host.split(".").reduce((value, part) => ((value << 8) | Number(part)) >>> 0, 0);
}

function isInIpv4Range(address: number, network: string, prefix: number): boolean {
  const base = ipv4ToNumber(network);
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return (address & mask) === (base & mask);
}

function isPublicIpv4(host: string): boolean {
  if (isIP(host) !== 4) return false;
  const address = ipv4ToNumber(host);
  const nonPublicRanges: Array<[string, number]> = [
    ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10],
    ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
    ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24],
    ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
    ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
  ];
  return !nonPublicRanges.some(([network, prefix]) =>
    isInIpv4Range(address, network, prefix),
  );
}

function isPublicIpv6(host: string): boolean {
  const normalized = host.toLowerCase();
  if (isIP(normalized) !== 6 || normalized.startsWith("::ffff:")) return false;

  // Accept only global-unicast space (2000::/3), excluding documentation
  // and protocol-assignment ranges that should never appear as public reports.
  const halves = normalized.split("::");
  if (halves.length > 2) return false;
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - left.length - right.length;
  if (missing < 0 || (halves.length === 1 && missing !== 0)) return false;
  const parts = [
    ...left,
    ...Array.from({ length: missing }, () => "0"),
    ...right,
  ].map((part) => Number.parseInt(part, 16));
  const firstHextet = parts[0];
  const secondHextet = parts[1];
  if (
    parts.length !== 8 ||
    firstHextet === undefined ||
    secondHextet === undefined ||
    firstHextet < 0x2000 ||
    firstHextet > 0x3fff
  ) return false;
  if (
    (firstHextet === 0x2001 && secondHextet <= 0x01ff) ||
    normalized.startsWith("2001:db8:") ||
    normalized.startsWith("2002:") ||
    normalized.startsWith("3fff:")
  ) return false;
  return true;
}

/**
 * Community reports may only reference public internet hosts. Loopback,
 * private-network, link-local, documentation and single-label hosts are rejected.
 */
export function isPublicReportableHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, "");
  if (!host || host.length > 253) return false;

  if (
    host === "localhost" ||
    host === "localhost.localdomain" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".home.arpa")
  ) {
    return false;
  }

  if (/^\d+(?:\.\d+){3}$/.test(host)) return isPublicIpv4(host);

  if (host.startsWith("[") && host.endsWith("]")) {
    return isPublicIpv6(host.slice(1, -1));
  }

  // Require a syntactically valid multi-label DNS hostname.
  const labels = host.split(".");
  if (labels.length < 2) return false;
  return labels.every(
    (label) =>
      label.length <= 63 &&
      /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label),
  );
}

export function toPublicReport(report: StoredReport): PublicReport {
  return {
    id: report.id,
    hostname: report.hostname,
    category: report.category,
    categoryLabel: REPORT_CATEGORY_LABELS[report.category],
    status: report.status,
    statusLabel: REPORT_STATUS_LABELS[report.status],
    confirmations: report.confirmations,
    riskLevel: report.riskLevel,
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
  };
}

export function toOwnReport(report: StoredReport): OwnReport {
  return {
    ...toPublicReport(report),
    url: report.url,
    description: report.description,
  };
}

/**
 * Small JSON-file backed store for community reports.
 * Writes are atomic (temp file + rename) and loaded once at startup.
 */
export class ReportStore {
  private readonly filePath: string;
  private reports: StoredReport[] = [];

  constructor(dataDir: string) {
    this.filePath = path.join(dataDir, "community-reports.json");
    this.load();
  }

  private load() {
    let raw: string;
    try {
      raw = fs.readFileSync(this.filePath, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        console.error(
          "Community reports store could not be read; starting empty:",
          error instanceof Error ? error.message : "unknown error",
        );
      }
      this.reports = [];
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      console.error(
        "Community reports store is corrupted; quarantining the file and starting empty.",
      );
      try {
        fs.renameSync(this.filePath, `${this.filePath}.corrupt-${Date.now()}`);
      } catch {
        // Ignore quarantine failures; the in-memory store stays empty.
      }
      this.reports = [];
      return;
    }

    if (
      !parsed ||
      typeof parsed !== "object" ||
      Array.isArray(parsed) ||
      (parsed as Record<string, unknown>).version !== 1 ||
      !Array.isArray((parsed as Record<string, unknown>).reports)
    ) {
      // Never replace a valid JSON file from an unknown future schema with
      // an empty version-1 store. Fail startup and preserve the original file.
      throw new Error(
        "Unsupported community reports store format; refusing to overwrite existing data.",
      );
    }

    this.reports = (parsed as StoreFile).reports.filter(isStoredReport);
  }

  private persist(): boolean {
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      const tempPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
      const payload: StoreFile = { version: 1, reports: this.reports };
      fs.writeFileSync(tempPath, JSON.stringify(payload, null, 2), {
        encoding: "utf8",
        mode: 0o600,
      });
      fs.renameSync(tempPath, this.filePath);
      return true;
    } catch (error) {
      console.error(
        "Community reports store could not be saved:",
        error instanceof Error ? error.message : "unknown error",
      );
      return false;
    }
  }

  all(): StoredReport[] {
    return this.reports;
  }

  findById(id: string): StoredReport | undefined {
    return this.reports.find((report) => report.id === id);
  }

  add(report: StoredReport): boolean {
    this.reports.push(report);
    if (!this.persist()) {
      this.reports.pop();
      return false;
    }
    return true;
  }

  addConfirmation(id: string, now: string): StoredReport | undefined {
    const index = this.reports.findIndex((report) => report.id === id);
    if (index === -1) return undefined;
    const previous = this.reports[index];
    const updated: StoredReport = {
      ...previous,
      confirmations: previous.confirmations + 1,
      updatedAt: now,
    };
    this.reports[index] = updated;
    if (!this.persist()) {
      this.reports[index] = previous;
      return undefined;
    }
    return updated;
  }

  setStatus(id: string, status: ReportStatus, now: string): StoredReport | undefined {
    const index = this.reports.findIndex((report) => report.id === id);
    if (index === -1) return undefined;
    const previous = this.reports[index];
    const updated: StoredReport = { ...previous, status, updatedAt: now };
    this.reports[index] = updated;
    if (!this.persist()) {
      this.reports[index] = previous;
      return undefined;
    }
    return updated;
  }
}

function dedupeKey(url: string, category: ReportCategory): string {
  return `${category}|${url.split("#")[0]}`;
}

export type ReportService = ReturnType<typeof createReportService>;

export function createReportService(
  store: ReportStore,
  options: { moderationKey?: string } = {},
) {
  function list(options: { category?: ReportCategory } = {}) {
    const all = store.all();
    const summary: ReportSummary = {
      total: all.length,
      pending: 0,
      verified: 0,
      rejected: 0,
    };
    for (const report of all) summary[report.status] += 1;

    const reports = all
      .filter((report) => report.status !== "rejected")
      .filter(
        (report) => !options.category || report.category === options.category,
      )
      .sort((left, right) => {
        if (right.confirmations !== left.confirmations) {
          return right.confirmations - left.confirmations;
        }
        return right.createdAt.localeCompare(left.createdAt);
      })
      .slice(0, 100)
      .map(toPublicReport);

    return { reports, summary };
  }

  function submit(input: {
    url: string;
    category: ReportCategory;
    description?: string;
  }): SubmitReportOutcome {
    const outcome = analyzeScanInput(input.url);
    if (!outcome.ok) {
      return { ok: false, status: 400, error: outcome.error };
    }

    const result = outcome.result;
    if (!isPublicReportableHost(result.hostname)) {
      return {
        ok: false,
        status: 400,
        error:
          "Reports must reference a public website or domain. Local and private-network hosts cannot be reported.",
      };
    }

    const description = sanitizeDescription(input.description ?? "");
    if (description.length > 0 && description.length < 10) {
      return {
        ok: false,
        status: 400,
        error:
          "Please describe the concern in at least 10 characters, or leave the description blank.",
      };
    }

    const now = new Date().toISOString();
    const key = dedupeKey(result.normalizedUrl, input.category);
    const existing = store
      .all()
      .find(
        (report) =>
          report.status !== "rejected" &&
          dedupeKey(report.url, report.category) === key,
      );

    if (existing) {
      const updated = store.addConfirmation(existing.id, now);
      if (!updated) {
        return {
          ok: false,
          status: 500,
          error: "The report could not be saved. Please try again.",
        };
      }
      return {
        ok: true,
        status: 200,
        duplicate: true,
        report: toPublicReport(updated),
        message:
          "An active report already exists for this URL. Your confirmation was added to it.",
      };
    }

    const token = generateOwnershipToken();
    const report: StoredReport = {
      id: `rpt_${crypto.randomBytes(8).toString("hex")}`,
      tokenHash: hashToken(token),
      url: result.normalizedUrl,
      hostname: result.hostname,
      category: input.category,
      description,
      status: "pending",
      confirmations: 1,
      riskLevel: result.riskLevel,
      riskScore: result.riskScore,
      createdAt: now,
      updatedAt: now,
    };

    if (!store.add(report)) {
      return {
        ok: false,
        status: 500,
        error: "The report could not be saved. Please try again.",
      };
    }

    return {
      ok: true,
      status: 201,
      duplicate: false,
      report: toPublicReport(report),
      ownershipToken: token,
      ownReport: toOwnReport(report),
      message:
        "Report submitted. It will show as pending review while the domain is displayed without your private details.",
    };
  }

  function mine(tokens: string[]): OwnReport[] {
    const hashes = new Set(tokens.map(hashToken));
    return store
      .all()
      .filter((report) => hashes.has(report.tokenHash))
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .map(toOwnReport);
  }

  function moderate(
    id: string,
    status: ReportStatus,
    providedKey: string | undefined,
  ): ModerationOutcome {
    if (!options.moderationKey) {
      return {
        ok: false,
        status: 503,
        error: "Moderation is not configured on this server.",
      };
    }

    if (!providedKey) {
      return { ok: false, status: 403, error: "Moderation key is required." };
    }

    const expected = crypto
      .createHash("sha256")
      .update(options.moderationKey, "utf8")
      .digest();
    const provided = crypto
      .createHash("sha256")
      .update(providedKey, "utf8")
      .digest();

    if (!crypto.timingSafeEqual(expected, provided)) {
      return { ok: false, status: 403, error: "Moderation key is invalid." };
    }

    if (!REPORT_ID_PATTERN.test(id)) {
      return { ok: false, status: 404, error: "Report not found." };
    }

    const updated = store.setStatus(id, status, new Date().toISOString());
    if (!updated) {
      return { ok: false, status: 404, error: "Report not found." };
    }

    return { ok: true, report: toPublicReport(updated) };
  }

  return { list, submit, mine, moderate };
}
