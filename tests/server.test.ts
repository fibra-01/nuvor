import assert from "node:assert/strict"
import fs from "node:fs"
import { once } from "node:events"
import type { AddressInfo } from "node:net"
import os from "node:os"
import path from "node:path"
import test from "node:test"

import type { Express } from "express"

import { createApp } from "../server/src/app.js"
import { parseConfig, type AppConfig } from "../server/src/config.js"

const validEvidence = {
  hostname: "example.com",
  protocol: "https:" as const,
  indicators: [],
  assessment: "No basic warning signs were identified.",
}

async function withServer(
  app: Express,
  callback: (baseUrl: string) => Promise<void>,
) {
  const server = app.listen(0, "127.0.0.1")
  await once(server, "listening")
  const address = server.address() as AddressInfo
  const baseUrl = `http://127.0.0.1:${address.port}`

  try {
    await callback(baseUrl)
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
      server.closeAllConnections()
    })
  }
}

function makeConfig(
  overrides: {
    allowedOrigins?: string[]
    trustProxy?: false | number
    ai?: Partial<AppConfig["ai"]>
    rateLimit?: Partial<AppConfig["rateLimit"]>
    dataDir?: string
    moderationKey?: string
  } = {},
): AppConfig {
  return {
    nodeEnv: "test",
    port: 0,
    allowedOrigins: overrides.allowedOrigins ?? ["http://localhost:5173"],
    trustProxy: overrides.trustProxy ?? false,
    dataDir: overrides.dataDir ?? path.join(os.tmpdir(), "nuvor-test-data"),
    moderationKey: overrides.moderationKey,
    ai: {
      enabled: false,
      model: "test-model",
      timeoutMs: 1_000,
      maxOutputTokens: 120,
      ...overrides.ai,
    },
    rateLimit: {
      windowMs: 60_000,
      healthMax: 100,
      scanMax: 100,
      messageScanMax: 100,
      domainMax: 100,
      reportMax: 100,
      explainMax: 100,
      ...overrides.rateLimit,
    },
  }
}

function postJson(baseUrl: string, path: string, body: unknown, headers = {}) {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  })
}

test("environment configuration is validated with safe defaults", () => {
  const defaults = parseConfig({ NODE_ENV: "test" })
  assert.equal(defaults.port, 4000)
  assert.deepEqual(defaults.allowedOrigins, ["http://localhost:5173"])
  assert.equal(defaults.trustProxy, false)
  assert.equal(defaults.ai.enabled, false)
  assert.equal(defaults.ai.model, "deepseek-ai/DeepSeek-V4.1-Flash-1017")
  assert.equal(defaults.rateLimit.healthMax, 300)
  assert.equal(defaults.rateLimit.scanMax, 60)
  assert.equal(defaults.rateLimit.explainMax, 10)
  assert.equal(defaults.rateLimit.messageScanMax, 60)
  assert.equal(defaults.rateLimit.domainMax, 30)
  assert.equal(defaults.rateLimit.reportMax, 30)
  assert.equal(defaults.moderationKey, undefined)
  assert.equal(defaults.dataDir, path.resolve(process.cwd(), "data"))

  const withModeration = parseConfig({
    NODE_ENV: "test",
    MODERATION_KEY: "  a-strong-moderation-key  ",
    DATA_DIR: "custom-data",
  })
  assert.equal(withModeration.moderationKey, "a-strong-moderation-key")
  assert.equal(withModeration.dataDir, path.resolve(process.cwd(), "custom-data"))

  assert.throws(
    () => parseConfig({ NODE_ENV: "test", MODERATION_KEY: "short" }),
    /Invalid server configuration/,
  )

  const configured = parseConfig({
    NODE_ENV: "production",
    PORT: "4100",
    FRONTEND_ORIGIN:
      "https://app.example.com, https://preview.example.com/",
    TRUST_PROXY: "1",
    AI_EXPLANATION_ENABLED: "true",
    NEBIUS_API_KEY: "test-key",
    NEBIUS_MODEL: "test-model",
    NEBIUS_TIMEOUT_MS: "5000",
    AI_MAX_OUTPUT_TOKENS: "200",
    HEALTH_RATE_LIMIT_MAX: "500",
  })

  assert.equal(configured.port, 4100)
  assert.deepEqual(configured.allowedOrigins, [
    "https://app.example.com",
    "https://preview.example.com",
  ])
  assert.equal(configured.trustProxy, 1)
  assert.equal(configured.ai.enabled, true)
  assert.equal(configured.ai.apiKey, "test-key")
  assert.equal(configured.ai.timeoutMs, 5000)
  assert.equal(configured.ai.maxOutputTokens, 200)
  assert.equal(configured.rateLimit.healthMax, 500)

  assert.throws(
    () => parseConfig({ NODE_ENV: "production" }),
    /FRONTEND_ORIGIN is required/,
  )
  assert.throws(
    () => parseConfig({ NODE_ENV: "test", AI_EXPLANATION_ENABLED: "true" }),
    /NEBIUS_API_KEY/,
  )
  assert.throws(
    () => parseConfig({ PORT: "not-a-number" }),
    /Invalid server configuration/,
  )
  assert.throws(
    () => parseConfig({ FRONTEND_ORIGIN: "javascript:alert(1)" }),
    /Invalid server configuration/,
  )
  assert.throws(
    () => parseConfig({ TRUST_PROXY: "true" }),
    /Invalid server configuration/,
  )
})

test("health endpoint responds with service metadata", async () => {
  await withServer(createApp(makeConfig()), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/health`)
    assert.equal(response.status, 200)
    const body = (await response.json()) as {
      status: string
      service: string
      timestamp: string
    }
    assert.equal(body.status, "ok")
    assert.equal(body.service, "NUVOR API")
    assert.ok(!Number.isNaN(Date.parse(body.timestamp)))
  })
})

test("URL validation preserves the existing scan contract", async () => {
  await withServer(createApp(makeConfig()), async (baseUrl) => {
    const cases: Array<[unknown, number, string]> = [
      [{}, 400, "Please provide a valid URL string."],
      [{ url: "   " }, 400, "Please provide a valid URL string."],
      [
        { url: "http://[invalid" },
        400,
        "The URL format is invalid.",
      ],
      [
        { url: "ftp://example.com" },
        400,
        "Only HTTP and HTTPS URLs are supported.",
      ],
      [
        { url: "https://user:pass@example.com" },
        400,
        "URLs containing embedded credentials are not supported.",
      ],
    ]

    for (const [body, status, message] of cases) {
      const response = await postJson(baseUrl, "/api/scan", body)
      assert.equal(response.status, status)
      assert.deepEqual(await response.json(), { error: message })
    }

    const suspicious = await postJson(baseUrl, "/api/scan", {
      url: "http://bit.ly/abc%20def",
    })
    assert.equal(suspicious.status, 200)
    const suspiciousBody = (await suspicious.json()) as {
      success: boolean
      result: {
        normalizedUrl: string
        hostname: string
        protocol: string
        verdict: string
        indicators: string[]
        indicatorCount: number
        assessment: string
        reputationChecked: boolean
      }
    }
    assert.equal(suspiciousBody.success, true)
    assert.equal(suspiciousBody.result.normalizedUrl, "http://bit.ly/abc%20def")
    assert.equal(suspiciousBody.result.hostname, "bit.ly")
    assert.equal(suspiciousBody.result.protocol, "http:")
    assert.equal(suspiciousBody.result.verdict, "unknown")
    assert.deepEqual(suspiciousBody.result.indicators, [
      "Connection does not use HTTPS",
      "URL uses a known link-shortening service",
      "URL contains encoded characters",
    ])
    assert.equal(suspiciousBody.result.indicatorCount, 3)
    assert.equal(suspiciousBody.result.reputationChecked, false)

    const clean = await postJson(baseUrl, "/api/scan", {
      url: "https://example.com",
    })
    assert.equal(clean.status, 200)
    const cleanBody = (await clean.json()) as {
      result: { indicatorCount: number; indicators: string[] }
    }
    assert.equal(cleanBody.result.indicatorCount, 0)
    assert.deepEqual(cleanBody.result.indicators, [])
  })
})

test("API errors return JSON, enforce body limits and protect CORS", async () => {
  await withServer(createApp(makeConfig()), async (baseUrl) => {
    const malformed = await fetch(`${baseUrl}/api/scan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{",
    })
    assert.equal(malformed.status, 400)
    assert.deepEqual(await malformed.json(), {
      error: "Invalid JSON request body.",
    })

    const tooLarge = await postJson(baseUrl, "/api/scan", {
      url: "a".repeat(11_000),
    })
    assert.equal(tooLarge.status, 413)
    assert.deepEqual(await tooLarge.json(), {
      error: "Request body is too large.",
    })

    const unknownApi = await fetch(`${baseUrl}/api/unknown`)
    assert.equal(unknownApi.status, 404)
    assert.deepEqual(await unknownApi.json(), {
      error: "API route not found.",
    })

    const unknownPage = await fetch(`${baseUrl}/unknown`)
    assert.equal(unknownPage.status, 404)
    assert.deepEqual(await unknownPage.json(), { error: "Not found." })

    const allowed = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: "http://localhost:5173" },
    })
    assert.equal(allowed.status, 200)
    assert.equal(
      allowed.headers.get("access-control-allow-origin"),
      "http://localhost:5173",
    )

    const blocked = await postJson(
      baseUrl,
      "/api/scan",
      { url: "https://example.com" },
      { Origin: "https://evil.example" },
    )
    assert.equal(blocked.status, 403)
    assert.equal(blocked.headers.get("access-control-allow-origin"), null)
    assert.deepEqual(await blocked.json(), { error: "Origin not allowed." })

    const preflight = await fetch(`${baseUrl}/api/scan`, {
      method: "OPTIONS",
      headers: {
        Origin: "http://localhost:5173",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type, x-moderation-key",
      },
    })
    assert.equal(preflight.status, 204)
    assert.equal(
      preflight.headers.get("access-control-allow-origin"),
      "http://localhost:5173",
    )
    assert.ok(
      (preflight.headers.get("access-control-allow-methods") ?? "").includes(
        "POST",
      ),
    )
    assert.ok(
      (preflight.headers.get("access-control-allow-headers") ?? "")
        .toLowerCase()
        .includes("x-moderation-key"),
    )
  })
})

test("production static hosting serves assets and client routes without swallowing API routes", async () => {
  const staticDir = fs.mkdtempSync(path.join(os.tmpdir(), "nuvor-static-"));
  fs.mkdirSync(path.join(staticDir, "assets"), { recursive: true });
  fs.writeFileSync(path.join(staticDir, "index.html"), "<!doctype html><title>NUVOR smoke test</title>");
  fs.writeFileSync(path.join(staticDir, "assets", "app.js"), "window.nuvorReady = true;");

  await withServer(createApp(makeConfig(), { staticDir }), async (baseUrl) => {
    const home = await fetch(baseUrl);
    assert.equal(home.status, 200);
    assert.match(await home.text(), /NUVOR smoke test/);

    const clientRoute = await fetch(`${baseUrl}/community`);
    assert.equal(clientRoute.status, 200);
    assert.match(await clientRoute.text(), /NUVOR smoke test/);

    const asset = await fetch(`${baseUrl}/assets/app.js`);
    assert.equal(asset.status, 200);
    assert.equal(await asset.text(), "window.nuvorReady = true;");

    const unknownApi = await fetch(`${baseUrl}/api/missing`);
    assert.equal(unknownApi.status, 404);
    assert.deepEqual(await unknownApi.json(), { error: "API route not found." });

    const nonGetClientRoute = await fetch(`${baseUrl}/community`, { method: "POST" });
    assert.equal(nonGetClientRoute.status, 404);
    assert.deepEqual(await nonGetClientRoute.json(), { error: "Not found." });
  });
});

test("scan and health rate limits are separate and return JSON 429s", async () => {
  const app = createApp(
    makeConfig({
      rateLimit: {
        windowMs: 60_000,
        healthMax: 3,
        scanMax: 1,
        explainMax: 1,
      },
    }),
  )

  await withServer(app, async (baseUrl) => {
    const scanBody = { url: "https://example.com" }

    const firstScan = await postJson(baseUrl, "/api/scan", scanBody)
    assert.equal(firstScan.status, 200)

    const limitedScan = await postJson(baseUrl, "/api/scan", scanBody)
    assert.equal(limitedScan.status, 429)
    assert.deepEqual(await limitedScan.json(), {
      error: "Too many requests. Please try again later.",
    })
    assert.ok(
      limitedScan.headers.get("ratelimit") ??
        limitedScan.headers.get("ratelimit-policy"),
    )

    for (let index = 0; index < 3; index += 1) {
      const health = await fetch(`${baseUrl}/api/health`)
      assert.equal(health.status, 200)
    }

    const limitedHealth = await fetch(`${baseUrl}/api/health`)
    assert.equal(limitedHealth.status, 429)
    assert.deepEqual(await limitedHealth.json(), {
      error: "Too many requests. Please try again later.",
    })

    const disabledExplain = await postJson(
      baseUrl,
      "/api/explain",
      validEvidence,
    )
    assert.equal(disabledExplain.status, 503)
    assert.deepEqual(await disabledExplain.json(), {
      error: "AI explanations are disabled on this server.",
    })

    const limitedExplain = await postJson(
      baseUrl,
      "/api/explain",
      validEvidence,
    )
    assert.equal(limitedExplain.status, 429)
  })
})

test("paid AI explanations are opt-in, capped and sanitize provider errors", async () => {
  const disabledApp = createApp(makeConfig())
  await withServer(disabledApp, async (baseUrl) => {
    const response = await postJson(
      baseUrl,
      "/api/explain",
      validEvidence,
    )
    assert.equal(response.status, 503)
    assert.deepEqual(await response.json(), {
      error: "AI explanations are disabled on this server.",
    })

    const invalid = await postJson(baseUrl, "/api/explain", {})
    assert.equal(invalid.status, 400)
    assert.deepEqual(await invalid.json(), {
      error: "Invalid scan evidence.",
    })
  })

  const originalFetch = globalThis.fetch
  let capturedUrl = ""
  let capturedInit: RequestInit | undefined
  let mode:
    | "success"
    | "provider-error"
    | "model-not-found"
    | "rate-limited"
    | "timeout"
    | "invalid-json" = "success"

  globalThis.fetch = (async (
    input: string | URL | Request,
    init?: RequestInit,
  ) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url

    if (url.startsWith("http://127.0.0.1")) {
      return originalFetch(input, init)
    }

    capturedUrl = url
    capturedInit = init

    if (mode === "timeout") {
      throw new DOMException("The operation timed out.", "TimeoutError")
    }

    if (mode === "provider-error") {
      return new Response(
        JSON.stringify({ error: "upstream secret details" }),
        {
          status: 401,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    if (mode === "model-not-found") {
      return new Response(
        JSON.stringify({
          error: {
            type: "invalid_request_error",
            code: "model_not_found",
            message: "The model `test-model` does not exist.",
          },
        }),
        {
          status: 404,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    if (mode === "rate-limited") {
      return new Response(JSON.stringify({ error: { code: "rate_limit" } }), {
        status: 429,
        headers: { "Content-Type": "application/json" },
      })
    }

    if (mode === "invalid-json") {
      return new Response("not-json", {
        status: 200,
        headers: { "Content-Type": "text/plain" },
      })
    }

    return new Response(
      JSON.stringify({
        choices: [{ message: { content: "Concise explanation." } }],
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  }) as typeof fetch

  try {
    const enabledApp = createApp(
      makeConfig({
        ai: {
          enabled: true,
          apiKey: "fake-nebius-key",
          model: "test-model",
          timeoutMs: 500,
          maxOutputTokens: 120,
        },
      }),
    )

    await withServer(enabledApp, async (baseUrl) => {
      const ok = await postJson(baseUrl, "/api/explain", validEvidence)
      assert.equal(ok.status, 200)
      assert.deepEqual(await ok.json(), {
        success: true,
        explanation: "Concise explanation.",
      })

      mode = "provider-error"
      const failed = await postJson(baseUrl, "/api/explain", validEvidence)
      assert.equal(failed.status, 502)
      const failedText = await failed.text()
      assert.equal(
        failedText,
        JSON.stringify({ error: "The AI explanation provider rejected the server's API key." }),
      )
      assert.ok(!failedText.includes("fake-nebius-key"))
      assert.ok(!failedText.includes("upstream secret details"))

      mode = "model-not-found"
      const missingModel = await postJson(baseUrl, "/api/explain", validEvidence)
      assert.equal(missingModel.status, 502)
      assert.deepEqual(await missingModel.json(), {
        error:
          "The configured AI model is unavailable. Check NEBIUS_MODEL on the server.",
      })

      mode = "rate-limited"
      const rateLimited = await postJson(baseUrl, "/api/explain", validEvidence)
      assert.equal(rateLimited.status, 503)
      assert.deepEqual(await rateLimited.json(), {
        error:
          "The AI explanation provider is rate limiting requests. Try again later.",
      })

      mode = "timeout"
      const timedOut = await postJson(baseUrl, "/api/explain", validEvidence)
      assert.equal(timedOut.status, 504)
      assert.deepEqual(await timedOut.json(), {
        error: "AI explanation request timed out.",
      })

      mode = "invalid-json"
      const invalidJson = await postJson(
        baseUrl,
        "/api/explain",
        validEvidence,
      )
      assert.equal(invalidJson.status, 502)
      assert.deepEqual(await invalidJson.json(), {
        error: "AI explanation provider returned an invalid response.",
      })
    })

    assert.equal(
      capturedUrl,
      "https://api.tokenfactory.nebius.com/v1/chat/completions",
    )
    const headers = new Headers(capturedInit?.headers)
    assert.equal(headers.get("authorization"), "Bearer fake-nebius-key")
    const upstreamBody = JSON.parse(String(capturedInit?.body)) as {
      model: string
      max_tokens: number
      messages: unknown[]
    }
    assert.equal(upstreamBody.model, "test-model")
    assert.equal(upstreamBody.max_tokens, 120)
    assert.equal(upstreamBody.messages.length, 2)
  } finally {
    globalThis.fetch = originalFetch
  }
})
