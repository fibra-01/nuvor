import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { z } from "zod";

const app = express();
const PORT = Number(process.env.PORT) || 4000;

const allowedOrigin =
  process.env.FRONTEND_ORIGIN || "http://localhost:5173";

// Security middleware
app.use(helmet());

app.use(
  cors({
    origin: allowedOrigin,
    methods: ["GET", "POST"],
  }),
);

app.use(express.json({ limit: "10kb" }));

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

app.use("/api", apiLimiter);

// Request validation
const scanSchema = z.object({
  url: z.string().trim().min(1).max(2048),
});

// Health check
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "NUVOR API",
    timestamp: new Date().toISOString(),
  });
});

// URL analysis
app.post("/api/scan", (req, res) => {
  const validation = scanSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      error: "Please provide a valid URL string.",
    });
  }

  const input = validation.data.url;

  let parsedUrl: URL;

  try {
    const candidate = input.includes("://")
      ? input
      : `https://${input}`;

    parsedUrl = new URL(candidate);
  } catch {
    return res.status(400).json({
      error: "The URL format is invalid.",
    });
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    return res.status(400).json({
      error: "Only HTTP and HTTPS URLs are supported.",
    });
  }

  if (parsedUrl.username || parsedUrl.password) {
    return res.status(400).json({
      error: "URLs containing embedded credentials are not supported.",
    });
  }

  const hostname = parsedUrl.hostname.toLowerCase();
  const indicators: string[] = [];

  if (parsedUrl.protocol === "http:") {
    indicators.push("Connection does not use HTTPS");
  }

  if (
    hostname.startsWith("xn--") ||
    hostname.includes(".xn--")
  ) {
    indicators.push("Internationalized domain encoding detected");
  }

  if (hostname.split(".").length > 4) {
    indicators.push("Unusually many subdomains");
  }

  if (hostname.length > 50) {
    indicators.push("Unusually long hostname");
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
    indicators.push("URL uses an IPv4 address");
  }

  if (parsedUrl.port && !["80", "443"].includes(parsedUrl.port)) {
    indicators.push("URL uses a non-standard web port");
  }

  const shorteners = [
    "bit.ly",
    "tinyurl.com",
    "t.co",
    "is.gd",
    "cutt.ly",
    "shorturl.at",
  ];

  if (shorteners.includes(hostname)) {
    indicators.push("URL uses a known link-shortening service");
  }

  if (/%[0-9a-f]{2}/i.test(parsedUrl.pathname + parsedUrl.search)) {
    indicators.push("URL contains encoded characters");
  }

  return res.json({
    success: true,
    result: {
      normalizedUrl: parsedUrl.href,
      hostname,
      protocol: parsedUrl.protocol,
      verdict: "unknown",
      indicators,
      indicatorCount: indicators.length,
      assessment:
        indicators.length > 0
          ? "Potential warning signs were identified. A reputation check is still required."
          : "No basic warning signs were identified. This does not establish that the website is safe.",
      reputationChecked: false,
    },
  });
});

// Start server

app.post("/api/explain", async (req, res) => {
  const schema = z.object({
    hostname: z.string().min(1).max(253),
    protocol: z.enum(["http:", "https:"]),
    indicators: z.array(z.string().max(200)).max(20),
    assessment: z.string().max(1000),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid scan evidence." });
  }

  const apiKey = process.env.NEBIUS_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: "Nebius API key is missing." });
  }

  try {
    const response = await fetch(
      "https://api.tokenfactory.nebius.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "deepseek-ai/DeepSeek-R1-0528",
          messages: [
            {
              role: "system",
              content: "You are NUVOR, a cybersecurity education assistant. Explain only the supplied evidence. Never claim a website is safe or malicious without verified reputation data. Give concise explanations and defensive recommendations."
            },
            {
              role: "user",
              content: JSON.stringify(parsed.data)
            }
          ],
        }),
        signal: AbortSignal.timeout(30000),
      }
    );

    if (!response.ok) {
      console.error("Nebius response status:", response.status);
      return res.status(502).json({ error: "Nebius request failed. Check API access and model availability." });
    }

    const data = await response.json();
    const explanation = data.choices?.[0]?.message?.content;

    if (!explanation) {
      return res.status(502).json({ error: "Nebius returned no explanation." });
    }

    return res.json({ success: true, explanation });
  } catch (error) {
    console.error("Nebius connection error:", error);
    return res.status(502).json({ error: "Could not connect to Nebius." });
  }
});

app.listen(PORT, () => {
  console.log(`NUVOR API running at http://localhost:${PORT}`);
});
