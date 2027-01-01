import path from "node:path";
import { z } from "zod";

const DEFAULT_FRONTEND_ORIGIN = "http://localhost:5173";
const DEFAULT_NEBIUS_MODEL = "deepseek-ai/DeepSeek-V4.1-Flash-1017";

const booleanEnv = (defaultValue: boolean) =>
  z.preprocess((value) => {
    if (value === undefined || value === "") return defaultValue;
    if (typeof value === "string") {
      const normalized = value.trim().toLowerCase();
      if (["true", "1", "yes", "on"].includes(normalized)) return true;
      if (["false", "0", "no", "off"].includes(normalized)) return false;
    }
    return value;
  }, z.boolean());

const originsEnv = z.preprocess(
  (value) => {
    if (value === undefined || value === "") return [DEFAULT_FRONTEND_ORIGIN];
    if (typeof value === "string") {
      return value
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);
    }
    return value;
  },
  z
    .array(
      z.string().refine((value) => {
        try {
          const parsed = new URL(value);
          return (
            ["http:", "https:"].includes(parsed.protocol) &&
            !parsed.username &&
            !parsed.password &&
            parsed.pathname === "/" &&
            !parsed.search &&
            !parsed.hash
          );
        } catch {
          return false;
        }
      }, "must be a valid HTTP(S) origin without a path, query or credentials"),
    )
    .min(1)
    .transform((origins) =>
      Array.from(
        new Set(
          origins.map((origin) => {
            try {
              return new URL(origin).origin;
            } catch {
              return origin;
            }
          }),
        ),
      ),
    ),
);

const trustProxyEnv = z.preprocess(
  (value) => {
    if (value === undefined || value === "") return false;
    if (typeof value !== "string") return value;
    const normalized = value.trim().toLowerCase();
    if (normalized === "false" || normalized === "0") return false;
    if (/^\d+$/.test(normalized)) return Number(normalized);
    return value;
  },
  z.union([z.literal(false), z.number().int().min(0)]),
);

const apiKeyEnv = z.preprocess(
  (value) => {
    if (typeof value === "string") {
      const trimmed = value.trim();
      return trimmed === "" ? undefined : trimmed;
    }
    return value;
  },
  z.string().min(1).optional(),
);

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    FRONTEND_ORIGIN: originsEnv,
    TRUST_PROXY: trustProxyEnv,
    URLHAUS_AUTH_KEY: apiKeyEnv,

    AI_EXPLANATION_ENABLED: booleanEnv(false),
    NEBIUS_API_KEY: apiKeyEnv,
    NEBIUS_MODEL: z.string().trim().min(1).default(DEFAULT_NEBIUS_MODEL),
    NEBIUS_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(30000),
    AI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(32).max(2000).default(400),

    DATA_DIR: z.string().trim().min(1).default("data"),
    MODERATION_KEY: z.preprocess(
      (value) => {
        if (typeof value === "string") {
          const trimmed = value.trim();
          return trimmed === "" ? undefined : trimmed;
        }
        return value;
      },
      z.string().min(8).optional(),
    ),

    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(15 * 60 * 1000),
    HEALTH_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(300),
    SCAN_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(60),
    MESSAGE_SCAN_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(60),
    DOMAIN_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(30),
    REPORT_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(30),
    EXPLAIN_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(10),
  })
  .superRefine((value, ctx) => {
    if (value.AI_EXPLANATION_ENABLED && !value.NEBIUS_API_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["NEBIUS_API_KEY"],
        message: "is required when AI_EXPLANATION_ENABLED is true",
      });
    }
  });

export type AppConfig = {
  nodeEnv: "development" | "test" | "production";
  port: number;
  allowedOrigins: string[];
  trustProxy: false | number;
  dataDir: string;
  moderationKey?: string;
  threatIntel: { urlhausAuthKey?: string };
  ai: {
    enabled: boolean;
    apiKey?: string;
    model: string;
    timeoutMs: number;
    maxOutputTokens: number;
  };
  rateLimit: {
    windowMs: number;
    healthMax: number;
    scanMax: number;
    messageScanMax: number;
    domainMax: number;
    reportMax: number;
    explainMax: number;
  };
};

/**
 * Validate server environment variables and return a typed config.
 * Error messages name the invalid fields but never include secret values.
 */
export function parseConfig(
  env: Record<string, string | undefined> = process.env,
): AppConfig {
  if (env.NODE_ENV === "production" && !env.FRONTEND_ORIGIN?.trim()) {
    throw new Error(
      "Invalid server configuration: FRONTEND_ORIGIN is required when NODE_ENV=production.",
    );
  }

  const result = envSchema.safeParse(env);

  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join(".") || "environment"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid server configuration: ${issues}`);
  }

  const data = result.data;

  return {
    nodeEnv: data.NODE_ENV,
    port: data.PORT,
    allowedOrigins: data.FRONTEND_ORIGIN,
    trustProxy: data.TRUST_PROXY,
    dataDir: path.resolve(process.cwd(), data.DATA_DIR),
    moderationKey: data.MODERATION_KEY,
    threatIntel: { urlhausAuthKey: data.URLHAUS_AUTH_KEY },
    ai: {
      enabled: data.AI_EXPLANATION_ENABLED,
      apiKey: data.NEBIUS_API_KEY,
      model: data.NEBIUS_MODEL,
      timeoutMs: data.NEBIUS_TIMEOUT_MS,
      maxOutputTokens: data.AI_MAX_OUTPUT_TOKENS,
    },
    rateLimit: {
      windowMs: data.RATE_LIMIT_WINDOW_MS,
      healthMax: data.HEALTH_RATE_LIMIT_MAX,
      scanMax: data.SCAN_RATE_LIMIT_MAX,
      messageScanMax: data.MESSAGE_SCAN_RATE_LIMIT_MAX,
      domainMax: data.DOMAIN_RATE_LIMIT_MAX,
      reportMax: data.REPORT_RATE_LIMIT_MAX,
      explainMax: data.EXPLAIN_RATE_LIMIT_MAX,
    },
  };
}
