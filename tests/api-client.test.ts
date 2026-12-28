import assert from "node:assert/strict"
import test from "node:test"

import {
  ApiError,
  apiRequest,
  scanUrl,
  type ScanResult,
} from "../src/lib/api-client.js"

const validResult: ScanResult = {
  normalizedUrl: "https://example.com/",
  hostname: "example.com",
  protocol: "https:",
  verdict: "unknown",
  indicators: [],
  indicatorCount: 0,
  assessment:
    "No heuristic warning signs were identified. This does not establish that the website is safe.",
  reputationChecked: false,
  riskLevel: "low",
  riskLabel: "Low risk",
  riskScore: 5,
  indicatorDetails: [],
  recommendedActions: ["Verify the destination through an official channel."],
  domain: {
    hostname: "example.com",
    rootDomain: "example.com",
    subdomain: "",
    tld: "com",
    isIpAddress: false,
    isIpv4: false,
    isIpv6: false,
    isPunycode: false,
    port: "",
    path: "/",
    hasQuery: false,
    hasFragment: false,
    urlLength: 20,
    scheme: "https:",
    isHttps: true,
  },
  scannedAt: "2026-01-01T00:00:00.000Z",
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

function isApiError(
  error: unknown,
  expected: { kind: string; message?: string; status?: number },
) {
  return (
    error instanceof ApiError &&
    error.kind === expected.kind &&
    (expected.message === undefined || error.message === expected.message) &&
    (expected.status === undefined || error.status === expected.status)
  )
}

test("scanUrl posts JSON to the configured API base URL", async () => {
  let seenUrl = ""
  let seenInit: RequestInit | undefined

  const result = await scanUrl("https://example.com", {
    baseUrl: "https://api.example.test/",
    fetchImpl: (async (input: string | URL | Request, init?: RequestInit) => {
      seenUrl = String(input)
      seenInit = init
      return jsonResponse({ success: true, result: validResult })
    }) as typeof fetch,
  })

  assert.equal(seenUrl, "https://api.example.test/api/scan")
  assert.equal(seenInit?.method, "POST")
  assert.equal(
    new Headers(seenInit?.headers).get("content-type"),
    "application/json",
  )
  assert.equal(
    seenInit?.body,
    JSON.stringify({ url: "https://example.com" }),
  )
  assert.deepEqual(result, validResult)
})

test("apiRequest defaults to same-origin paths when no base URL is configured", async () => {
  let seenUrl = ""

  const result = await apiRequest<{ status: string }>("/api/health", {
    fetchImpl: (async (input: string | URL | Request) => {
      seenUrl = String(input)
      return jsonResponse({ status: "ok" })
    }) as typeof fetch,
  })

  assert.equal(seenUrl, "/api/health")
  assert.deepEqual(result, { status: "ok" })
})

test("API validation, rate limit and server errors become clear ApiErrors", async () => {
  await assert.rejects(
    () =>
      apiRequest("/api/scan", {
        method: "POST",
        fetchImpl: (async () =>
          jsonResponse(
            { error: "Only HTTP and HTTPS URLs are supported." },
            400,
          )) as typeof fetch,
      }),
    (error) =>
      isApiError(error, {
        kind: "validation",
        status: 400,
        message: "Only HTTP and HTTPS URLs are supported.",
      }),
  )

  await assert.rejects(
    () =>
      apiRequest("/api/scan", {
        method: "POST",
        fetchImpl: (async () =>
          jsonResponse(
            { error: "Too many requests. Please try again later." },
            429,
          )) as typeof fetch,
      }),
    (error) =>
      isApiError(error, {
        kind: "rate_limit",
        status: 429,
        message: "Too many requests. Please try again later.",
      }),
  )

  await assert.rejects(
    () =>
      apiRequest("/api/explain", {
        method: "POST",
        fetchImpl: (async () =>
          jsonResponse(
            { error: "AI explanations are disabled." },
            503,
          )) as typeof fetch,
      }),
    (error) =>
      isApiError(error, {
        kind: "unavailable",
        status: 503,
        message: "AI explanations are disabled.",
      }),
  )

  await assert.rejects(
    () =>
      apiRequest("/api/health", {
        fetchImpl: (async () =>
          jsonResponse({ error: "Internal server error." }, 500)) as typeof fetch,
      }),
    (error) =>
      isApiError(error, {
        kind: "server",
        status: 500,
        message: "Internal server error.",
      }),
  )
})

test("non-JSON and malformed responses are handled safely", async () => {
  await assert.rejects(
    () =>
      apiRequest("/api/scan", {
        method: "POST",
        fetchImpl: (async () =>
          new Response("<html>Not found</html>", {
            status: 404,
            headers: { "Content-Type": "text/html" },
          })) as typeof fetch,
      }),
    (error) =>
      isApiError(error, {
        kind: "unavailable",
        status: 404,
        message: "NUVOR API is unavailable (HTTP 404).",
      }),
  )

  await assert.rejects(
    () =>
      apiRequest("/api/scan", {
        method: "POST",
        fetchImpl: (async () =>
          new Response("not json", {
            status: 200,
            headers: { "Content-Type": "text/plain" },
          })) as typeof fetch,
      }),
    (error) =>
      isApiError(error, {
        kind: "invalid_response",
        status: 200,
        message: "NUVOR API returned an unexpected response.",
      }),
  )

  await assert.rejects(
    () =>
      scanUrl("https://example.com", {
        fetchImpl: (async () =>
          jsonResponse({ success: true, result: { nope: true } })) as typeof fetch,
      }),
    (error) =>
      isApiError(error, {
        kind: "invalid_response",
        message: "NUVOR API returned an unexpected scan result.",
      }),
  )
})

test("network and timeout failures return clear API unavailable messages", async () => {
  await assert.rejects(
    () =>
      apiRequest("/api/health", {
        fetchImpl: (async () => {
          throw new TypeError("fetch failed")
        }) as typeof fetch,
      }),
    (error) =>
      isApiError(error, {
        kind: "unavailable",
        message:
          "NUVOR API is unavailable. Check your connection and try again.",
      }),
  )

  await assert.rejects(
    () =>
      apiRequest("/api/health", {
        timeoutMs: 20,
        fetchImpl: ((_input: string | URL | Request, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              reject(new DOMException("Aborted", "AbortError"))
            })
          })) as typeof fetch,
      }),
    (error) =>
      isApiError(error, {
        kind: "timeout",
        message: "The request timed out. Please try again.",
      }),
  )
})
