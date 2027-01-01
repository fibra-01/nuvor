import fs from "node:fs";
import path from "node:path";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { z } from "zod";

import type { AppConfig } from "./config.js";
import {
  lookupDomain,
  type DomainLookupOutcome,
} from "./domain.js";
import {
  explainRequestSchema,
  requestExplanation,
} from "./explain.js";
import {
  MAX_MESSAGE_LENGTH,
  analyzeMessage,
} from "./message.js";
import {
  REPORT_CATEGORIES,
  ReportStore,
  createReportService,
  mineReportsSchema,
  moderationSchema,
  submitReportSchema,
  type OwnReport,
  type PublicReport,
  type ReportCategory,
  type ReportSummary,
} from "./reports.js";
import { analyzeScanInput, scanRequestSchema } from "./scan.js";

const domainRequestSchema = z.object({
  input: z.string().trim().min(1).max(2048),
});

export type CreateAppOptions = {
  /** Directory of the built frontend. When present, non-API GET routes serve the SPA. */
  staticDir?: string;
  /** Injectable DNS lookup for tests. Defaults to the real system resolver. */
  resolveDomain?: (input: string) => Promise<DomainLookupOutcome>;
  /** Injectable report service for tests. Defaults to a JSON store in config.dataDir. */
  reportService?: ReturnType<typeof createReportService>;
};

function createRateLimiter(windowMs: number, max: number) {
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: "Too many requests. Please try again later.",
      });
    },
  });
}

function isSameOrigin(req: Request, origin: string): boolean {
  const host = req.get("host");
  if (!host) return false;
  try {
    const parsed = new URL(origin);
    return (
      ["http:", "https:"].includes(parsed.protocol) &&
      parsed.host.toLowerCase() === host.toLowerCase()
    );
  } catch {
    return false;
  }
}

export function createApp(config: AppConfig, options: CreateAppOptions = {}) {
  const app = express();

  if (config.trustProxy !== false) {
    app.set("trust proxy", config.trustProxy);
  }

  app.disable("x-powered-by");

  app.use(helmet());

  const allowedOrigins = new Set(config.allowedOrigins);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      methods: ["GET", "POST"],
      allowedHeaders: ["Content-Type", "Authorization"],
    }),
  );

  // Reject cross-origin browser requests that are neither allowlisted nor same-origin.
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (
      !origin ||
      allowedOrigins.has(origin) ||
      isSameOrigin(req, origin)
    ) {
      next();
      return;
    }
    res.status(403).json({ error: "Origin not allowed." });
  });

  // Messages can be up to 8,000 characters, so that route gets a larger JSON
  // body cap while every other endpoint keeps the stricter 10kb limit.
  const defaultJsonParser = express.json({ limit: "10kb" });
  const messageJsonParser = express.json({ limit: "32kb" });
  app.use((req, res, next) => {
    const parser =
      req.path === "/api/message-scan" ? messageJsonParser : defaultJsonParser;
    parser(req, res, next);
  });

  const healthLimiter = createRateLimiter(
    config.rateLimit.windowMs,
    config.rateLimit.healthMax,
  );
  const scanLimiter = createRateLimiter(
    config.rateLimit.windowMs,
    config.rateLimit.scanMax,
  );
  const messageLimiter = createRateLimiter(
    config.rateLimit.windowMs,
    config.rateLimit.messageScanMax,
  );
  const domainLimiter = createRateLimiter(
    config.rateLimit.windowMs,
    config.rateLimit.domainMax,
  );
  const reportLimiter = createRateLimiter(
    config.rateLimit.windowMs,
    config.rateLimit.reportMax,
  );
  const explainLimiter = createRateLimiter(
    config.rateLimit.windowMs,
    config.rateLimit.explainMax,
  );

  const resolveDomain =
    options.resolveDomain ??
    ((input: string) =>
      lookupDomain(input, undefined, {
        urlhausAuthKey: config.threatIntel.urlhausAuthKey,
      }));
  const reportService =
    options.reportService ??
    createReportService(new ReportStore(config.dataDir), {
      moderationKey: config.moderationKey,
    });

  const aiReady = Boolean(config.ai.enabled && config.ai.apiKey);

  app.get("/api/health", healthLimiter, (_req, res) => {
    res.json({
      status: "ok",
      service: "NUVOR API",
      version: "1.0.0",
      timestamp: new Date().toISOString(),
      environment: config.nodeEnv,
      features: {
        urlScan: { available: true, method: "heuristic" },
        messageScan: { available: true, method: "heuristic" },
        domainLookup: { available: true, method: "dns" },
        communityReports: { available: true, storage: "server-json" },
        aiExplanation: {
          enabled: config.ai.enabled,
          configured: Boolean(config.ai.apiKey),
          status: aiReady ? "enabled" : "disabled",
          provider: "Nebius Token Factory",
          model: aiReady ? config.ai.model : null,
        },
        threatIntelligence: {
          connected: Boolean(config.threatIntel.urlhausAuthKey),
          provider: config.threatIntel.urlhausAuthKey ? "URLhaus" : null,
          status: config.threatIntel.urlhausAuthKey ? "configured" : "not_configured",
        },
      },
      rateLimits: {
        windowMs: config.rateLimit.windowMs,
        health: config.rateLimit.healthMax,
        scan: config.rateLimit.scanMax,
        messageScan: config.rateLimit.messageScanMax,
        domain: config.rateLimit.domainMax,
        reports: config.rateLimit.reportMax,
        explain: config.rateLimit.explainMax,
      },
      moderation: { configured: Boolean(config.moderationKey) },
    });
  });

  app.post("/api/scan", scanLimiter, (req, res) => {
    const validation = scanRequestSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        error: "Please provide a valid URL string.",
      });
      return;
    }

    const outcome = analyzeScanInput(validation.data.url);

    if (outcome.ok === false) {
      res.status(400).json({ error: outcome.error });
      return;
    }

    res.json({ success: true, result: outcome.result });
  });

  app.post("/api/message-scan", messageLimiter, (req, res) => {
    const raw =
      req.body && typeof req.body === "object"
        ? (req.body as { text?: unknown }).text
        : undefined;

    if (typeof raw !== "string" || raw.trim() === "") {
      res.status(400).json({ error: "Please paste a message to analyze." });
      return;
    }

    if (raw.trim().length > MAX_MESSAGE_LENGTH) {
      res.status(400).json({
        error: `Message is too long. The maximum is ${MAX_MESSAGE_LENGTH.toLocaleString("en-US")} characters.`,
      });
      return;
    }

    res.json({ success: true, result: analyzeMessage(raw) });
  });

  app.post("/api/domain", domainLimiter, async (req, res) => {
    const parsed = domainRequestSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: "Please enter a URL or domain name." });
      return;
    }

    const outcome = await resolveDomain(parsed.data.input);

    if (outcome.ok === false) {
      res.status(400).json({ error: outcome.error });
      return;
    }

    res.json({ success: true, result: outcome.result });
  });

  app.get("/api/reports", reportLimiter, (req, res) => {
    const categoryParam = req.query.category;
    let category: ReportCategory | undefined;

    if (typeof categoryParam === "string" && categoryParam !== "") {
      if (!(REPORT_CATEGORIES as readonly string[]).includes(categoryParam)) {
        res.status(400).json({ error: "Invalid report category." });
        return;
      }
      category = categoryParam as ReportCategory;
    }

    const listing = reportService.list({ category });
    res.json({
      success: true,
      reports: listing.reports,
      summary: listing.summary,
      generatedAt: new Date().toISOString(),
    });
  });

  app.post("/api/reports", reportLimiter, (req, res) => {
    const parsed = submitReportSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        error:
          "Provide a URL, a valid category and an optional description of up to 500 characters.",
      });
      return;
    }

    const outcome = reportService.submit(parsed.data);

    if (outcome.ok === false) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    const body: {
      success: true;
      duplicate: boolean;
      report: PublicReport;
      ownershipToken?: string;
      ownReport?: OwnReport;
      message: string;
    } = {
      success: true,
      duplicate: outcome.duplicate,
      report: outcome.report,
      message: outcome.message,
    };

    if (outcome.ownershipToken) body.ownershipToken = outcome.ownershipToken;
    if (outcome.ownReport) body.ownReport = outcome.ownReport;

    res.status(outcome.status).json(body);
  });

  app.post("/api/reports/mine", reportLimiter, (req, res) => {
    const parsed = mineReportsSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: "Invalid report lookup request." });
      return;
    }

    res.json({
      success: true,
      reports: reportService.mine(parsed.data.tokens),
    });
  });

  app.post("/api/moderation/reports/:id", async (req, res) => {
    const parsed = moderationSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: "Invalid moderation status." });
      return;
    }

    const reportId =
      typeof req.params.id === "string" ? req.params.id : "";
    const providedKey = req.get("x-moderation-key");
    const outcome = reportService.moderate(
      reportId,
      parsed.data.status,
      providedKey,
    );

    if (outcome.ok === false) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    res.json({ success: true, report: outcome.report });
  });

  app.post("/api/explain", explainLimiter, async (req, res) => {
    const parsed = explainRequestSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: "Invalid scan evidence." });
      return;
    }

    const outcome = await requestExplanation(config.ai, parsed.data);

    if (outcome.ok === false) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    res.json({ success: true, explanation: outcome.explanation });
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found." });
  });

  if (options.staticDir) {
    const staticDir = options.staticDir;
    const indexPath = path.join(staticDir, "index.html");

    if (fs.existsSync(indexPath)) {
      app.use(
        express.static(staticDir, {
          index: false,
          maxAge: "1h",
        }),
      );

      // SPA fallback for client-side routes; API paths never reach this handler.
      app.use((req, res, next) => {
        if (req.method !== "GET" && req.method !== "HEAD") {
          next();
          return;
        }
        res.sendFile(indexPath, (error) => {
          if (error) next(error);
        });
      });
    }
  }

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found." });
  });

  app.use(
    (
      error: unknown,
      _req: Request,
      res: Response,
      next: NextFunction,
    ) => {
      if (res.headersSent) {
        next(error);
        return;
      }

      const bodyError =
        error && typeof error === "object"
          ? (error as {
              status?: number;
              statusCode?: number;
              type?: string;
            })
          : null;

      if (bodyError?.type === "entity.too.large" || bodyError?.status === 413) {
        res.status(413).json({ error: "Request body is too large." });
        return;
      }

      if (
        bodyError?.type === "entity.parse.failed" ||
        (error instanceof SyntaxError && bodyError?.status === 400)
      ) {
        res.status(400).json({ error: "Invalid JSON request body." });
        return;
      }

      console.error(
        "Unhandled request error:",
        error instanceof Error ? error.message : "Unknown error",
      );
      res.status(500).json({ error: "Internal server error." });
    },
  );

  return app;
}
