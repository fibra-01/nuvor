import assert from "node:assert/strict"
import { once } from "node:events"
import fs from "node:fs"
import type { AddressInfo } from "node:net"
import os from "node:os"
import path from "node:path"
import test from "node:test"

import type { Express } from "express"

import { createApp, type CreateAppOptions } from "../server/src/app.js"
import type { AppConfig } from "../server/src/config.js"
import type { DnsResolverLike } from "../server/src/domain.js"
import { lookupIpReputation } from "../server/src/reputation.js"
import { ReportStore } from "../server/src/reports.js"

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

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

function makeConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    nodeEnv: "test",
    port: 0,
    allowedOrigins: ["http://localhost:5173"],
    trustProxy: false,
    dataDir: makeTempDir("nuvor-features-"),
    ai: {
      enabled: false,
      model: "test-model",
      timeoutMs: 1_000,
      maxOutputTokens: 120,
    },
    rateLimit: {
      windowMs: 60_000,
      healthMax: 100,
      scanMax: 100,
      messageScanMax: 100,
      domainMax: 100,
      reportMax: 100,
      explainMax: 100,
    },
    ...overrides,
  }
}

function postJson(
  baseUrl: string,
  route: string,
  body: unknown,
  headers: Record<string, string> = {},
) {
  return fetch(`${baseUrl}${route}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  })
}

function fakeResolver(
  overrides: Partial<DnsResolverLike> = {},
): DnsResolverLike {
  return {
    resolve4: async () => ["93.184.216.34"],
    resolve6: async () => ["2606:2800:220:1:248:1893:25c8:1946"],
    resolveCname: async () => {
      throw Object.assign(new Error("not found"), { code: "ENOTFOUND" })
    },
    resolveMx: async () => [
      { exchange: "mx2.example.com", priority: 20 },
      { exchange: "mx1.example.com", priority: 10 },
    ],
    resolveNs: async () => ["a.iana-servers.net", "b.iana-servers.net"],
    resolveTxt: async () => [["v=spf1 -all"], ["part1", "part2"]],
    ...overrides,
  }
}

const scamMessage =
  "URGENT: Your bank account will be suspended within 24 hours. Verify your account at http://paypal-secure-login.com/verify and share the verification code. Do not tell anyone. Reply with YES."


test("community report storage rejects malformed and unsafe persisted records", () => {
  const dataDir = makeTempDir("nuvor-report-store-");
  const now = new Date().toISOString();
  const valid = {
    id: "rpt_0123456789abcdef",
    tokenHash: "a".repeat(64),
    url: "https://example.com/login",
    hostname: "example.com",
    category: "phishing",
    description: "A suspicious sign-in page.",
    status: "pending",
    confirmations: 1,
    riskLevel: "low",
    riskScore: 10,
    createdAt: now,
    updatedAt: now,
  };
  fs.writeFileSync(
    path.join(dataDir, "community-reports.json"),
    JSON.stringify({
      version: 1,
      reports: [
        valid,
        { ...valid, id: "rpt_1111111111111111", tokenHash: "not-a-hash" },
        { ...valid, id: "rpt_2222222222222222", url: "http://127.0.0.1/admin", hostname: "127.0.0.1" },
        { ...valid, id: "rpt_3333333333333333", confirmations: -1 },
        { ...valid, id: "rpt_4444444444444444", riskScore: 101 },
        { ...valid, id: "rpt_5555555555555555", url: "https://other.example/login" },
      ],
    }),
    "utf8",
  );

  const store = new ReportStore(dataDir);
  assert.equal(store.all().length, 1);
  assert.equal(store.all()[0]?.id, valid.id);
});

test("community report storage preserves unknown schema versions", () => {
  const dataDir = makeTempDir("nuvor-report-version-");
  const filePath = path.join(dataDir, "community-reports.json");
  const futureStore = JSON.stringify({ version: 2, reports: [] });
  fs.writeFileSync(filePath, futureStore, "utf8");

  assert.throws(
    () => new ReportStore(dataDir),
    /Unsupported community reports store format/,
  );
  assert.equal(fs.readFileSync(filePath, "utf8"), futureStore);
});

test("AbuseIPDB lookup checks only public IPs and never exposes report comments", async () => {
  let calls = 0
  const outcome = await lookupIpReputation(
    ["192.168.1.4", "127.0.0.1", "203.0.113.8", "8.8.8.8", "8.8.8.8"],
    "server-only-test-key",
    async (input, init) => {
      calls += 1
      const url = new URL(String(input))
      assert.equal(url.origin, "https://api.abuseipdb.com")
      assert.equal(url.pathname, "/api/v2/check")
      assert.equal(url.searchParams.get("ipAddress"), "8.8.8.8")
      assert.equal(new Headers(init?.headers).get("key"), "server-only-test-key")
      return new Response(JSON.stringify({
        data: {
          ipAddress: "8.8.8.8",
          isPublic: true,
          abuseConfidenceScore: 12,
          totalReports: 4,
          lastReportedAt: "2026-12-30T12:00:00Z",
          countryCode: "US",
          usageType: "Data Center/Web Hosting/Transit",
          reports: [{ comment: "private report text must not be returned" }],
        },
      }), { status: 200, headers: { "Content-Type": "application/json" } })
    },
  )
  assert.equal(calls, 1)
  assert.equal(outcome.status, "checked")
  if (outcome.status !== "checked") return
  assert.deepEqual(outcome.records, [{
    address: "8.8.8.8",
    abuseConfidenceScore: 12,
    totalReports: 4,
    lastReportedAt: "2026-12-30T12:00:00Z",
    countryCode: "US",
    usageType: "Data Center/Web Hosting/Transit",
  }])
  assert.ok(!JSON.stringify(outcome).includes("private report text"))
})

test("AbuseIPDB lookup excludes reserved IPv4 and IPv6 ranges", async () => {
  let calls = 0;
  const outcome = await lookupIpReputation(
    [
      "192.0.2.10",
      "198.51.100.20",
      "203.0.113.7",
      "100.64.0.1",
      "224.0.0.1",
      "2001:db8::1",
      "2001:100::1",
      "2001:1::1",
      "2002::1",
      "3fff::1",
      "2606:4700:4700::1111",
    ],
    "server-only-test-key",
    async (input) => {
      calls += 1;
      const url = new URL(String(input));
      assert.equal(url.searchParams.get("ipAddress"), "2606:4700:4700::1111");
      return new Response(JSON.stringify({
        data: {
          ipAddress: "2606:4700:4700::1111",
          isPublic: true,
          abuseConfidenceScore: 0,
          totalReports: 0,
        },
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    },
  );
  assert.equal(calls, 1);
  assert.equal(outcome.status, "checked");
  if (outcome.status === "checked") {
    assert.deepEqual(outcome.records.map((record) => record.address), [
      "2606:4700:4700::1111",
    ]);
  }
});

test("AbuseIPDB rejects malformed reputation metrics", async () => {
  const outcome = await lookupIpReputation(
    ["8.8.8.8"],
    "server-only-test-key",
    async () => new Response(JSON.stringify({
      data: {
        ipAddress: "8.8.8.8",
        isPublic: true,
        abuseConfidenceScore: 101,
        totalReports: 2,
      },
    }), { status: 200, headers: { "Content-Type": "application/json" } }),
  );
  assert.equal(outcome.status, "unavailable");
  assert.deepEqual(outcome.records, []);
});

test("AbuseIPDB lookup stays disabled without a key", async () => {
  let called = false
  const outcome = await lookupIpReputation(["8.8.8.8"], undefined, async () => {
    called = true
    return new Response("{}", { status: 200 })
  })
  assert.equal(outcome.status, "unavailable")
  assert.equal(called, false)
})

test("health endpoint reports feature availability without leaking secrets", async () => {
  const disabled = makeConfig({
    ai: { enabled: false, apiKey: "super-secret-key", model: "test-model", timeoutMs: 1000, maxOutputTokens: 100 },
  })
  await withServer(createApp(disabled), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/health`)
    assert.equal(response.status, 200)
    const text = await response.text()
    assert.ok(!text.includes("super-secret-key"))
    const body = JSON.parse(text) as {
      status: string
      features: Record<string, unknown>
      rateLimits: Record<string, number>
    }
    assert.equal(body.status, "ok")
    assert.deepEqual(body.features.urlScan, { available: true, method: "heuristic" })
    assert.deepEqual(body.features.messageScan, { available: true, method: "heuristic" })
    assert.equal(
      (body.features.aiExplanation as { enabled: boolean }).enabled,
      false,
    )
    assert.equal(
      (body.features.threatIntelligence as { connected: boolean }).connected,
      false,
    )
    assert.equal(body.rateLimits.scan, 100)
  })

  const enabled = makeConfig({
    ai: { enabled: true, apiKey: "super-secret-key", model: "test-model", timeoutMs: 1000, maxOutputTokens: 100 },
  })
  await withServer(createApp(enabled), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/health`)
    const text = await response.text()
    assert.ok(!text.includes("super-secret-key"))
    const body = JSON.parse(text) as {
      features: { aiExplanation: { enabled: boolean; status: string; model: string | null } }
    }
    assert.equal(body.features.aiExplanation.enabled, true)
    assert.equal(body.features.aiExplanation.status, "enabled")
    assert.equal(body.features.aiExplanation.model, "test-model")
  })
})

test("message analysis detects scam patterns and labels itself heuristic", async () => {
  await withServer(createApp(makeConfig()), async (baseUrl) => {
    const response = await postJson(baseUrl, "/api/message-scan", {
      text: scamMessage,
    })
    assert.equal(response.status, 200)
    const body = (await response.json()) as {
      success: boolean
      result: {
        riskLevel: string
        riskLabel: string
        riskScore: number
        method: string
        aiAnalyzed: boolean
        indicatorCount: number
        indicators: Array<{ code: string; title: string; evidence?: string }>
        categories: Array<{ id: string; count: number }>
        extractedUrls: Array<{ hostname: string; riskLevel: string }>
        recommendations: string[]
        assessment: string
      }
    }
    assert.equal(body.success, true)
    assert.equal(body.result.riskLevel, "high")
    assert.equal(body.result.method, "heuristic")
    assert.equal(body.result.aiAnalyzed, false)
    assert.ok(body.result.riskScore >= 45)
    const codes = body.result.indicators.map((indicator) => indicator.code)
    for (const expected of [
      "account_threat_deadline",
      "secrecy_request",
      "brand_mention",
      "credential_request",
      "otp_request",
      "channel_redirect",
      "embedded_link_risk",
    ]) {
      assert.ok(codes.includes(expected), `expected ${expected} in ${codes.join(",")}`)
    }
    assert.equal(body.result.extractedUrls[0]?.hostname, "paypal-secure-login.com")
    assert.equal(body.result.extractedUrls[0]?.riskLevel, "high")
    assert.ok(body.result.recommendations.length >= 3)
    assert.ok(body.result.assessment.length > 0)
    assert.ok(
      body.result.indicators.every(
        (indicator) =>
          typeof indicator.title === "string" &&
          (indicator.evidence === undefined || indicator.evidence.length <= 64),
      ),
    )
  })
})

test("message analysis extracts bare domains without treating email addresses as links", async () => {
  await withServer(createApp(makeConfig()), async (baseUrl) => {
    const response = await postJson(baseUrl, "/api/message-scan", {
      text: "Please review example.com/login?next=account. If needed, email support@example.org.",
    })
    assert.equal(response.status, 200)
    const body = (await response.json()) as {
      result: { extractedUrls: Array<{ hostname: string; url: string }> }
    }
    assert.deepEqual(
      body.result.extractedUrls.map((entry) => entry.hostname),
      ["example.com"],
    )
    assert.ok(body.result.extractedUrls[0]?.url.startsWith("https://example.com/"))
  })
})

test("community moderation endpoint is rate limited", async () => {
  const config = makeConfig({
    rateLimit: {
      windowMs: 60_000,
      healthMax: 100,
      scanMax: 100,
      messageScanMax: 100,
      domainMax: 100,
      reportMax: 1,
      explainMax: 100,
    },
  })
  await withServer(createApp(config), async (baseUrl) => {
    const first = await postJson(baseUrl, "/api/moderation/reports/report_test", {
      status: "verified",
    })
    assert.equal(first.status, 503)

    const second = await postJson(baseUrl, "/api/moderation/reports/report_test", {
      status: "verified",
    })
    assert.equal(second.status, 429)
    assert.deepEqual(await second.json(), {
      error: "Too many requests. Please try again later.",
    })
  })
})

test("message analysis returns low risk for an ordinary message", async () => {
  await withServer(createApp(makeConfig()), async (baseUrl) => {
    const response = await postJson(baseUrl, "/api/message-scan", {
      text: "Hi, I will be home for dinner around 7. Can you pick up some milk on the way?",
    })
    assert.equal(response.status, 200)
    const body = (await response.json()) as {
      result: { riskLevel: string; indicatorCount: number; method: string }
    }
    assert.equal(body.result.riskLevel, "low")
    assert.equal(body.result.indicatorCount, 0)
    assert.equal(body.result.method, "heuristic")
  })
})

test("message endpoint validates input and accepts bodies above the 10kb default", async () => {
  await withServer(createApp(makeConfig()), async (baseUrl) => {
    for (const body of [{}, { text: "   " }, { text: 42 }]) {
      const response = await postJson(baseUrl, "/api/message-scan", body)
      assert.equal(response.status, 400)
      assert.deepEqual(await response.json(), {
        error: "Please paste a message to analyze.",
      })
    }

    const tooLong = await postJson(baseUrl, "/api/message-scan", {
      text: "a".repeat(8001),
    })
    assert.equal(tooLong.status, 400)
    assert.match(
      ((await tooLong.json()) as { error: string }).error,
      /maximum is 8,000 characters/i,
    )

    // A 6,000 character message is well above 10kb only after escaping is
    // considered; the larger route-specific parser must accept it.
    const longMessage = await postJson(baseUrl, "/api/message-scan", {
      text: `Hello ${"a".repeat(6000)}`,
    })
    assert.equal(longMessage.status, 200)

    const oversized = await postJson(baseUrl, "/api/message-scan", {
      text: "a".repeat(40_000),
    })
    assert.equal(oversized.status, 413)
    assert.deepEqual(await oversized.json(), {
      error: "Request body is too large.",
    })

    // The default 10kb limit still protects other endpoints.
    const oversizedScan = await postJson(baseUrl, "/api/scan", {
      url: "a".repeat(11_000),
    })
    assert.equal(oversizedScan.status, 413)
  })
})

test("domain lookup returns DNS facts and honestly marks unavailable intelligence", async () => {
  const config = makeConfig()
  const options: CreateAppOptions = {
    resolveDomain: async (input) => {
      const { lookupDomain } = await import("../server/src/domain.js")
      return lookupDomain(input, fakeResolver())
    },
  }

  await withServer(createApp(config, options), async (baseUrl) => {
    const response = await postJson(baseUrl, "/api/domain", {
      input: "https://www.example.com/account?id=7",
    })
    assert.equal(response.status, 200)
    const body = (await response.json()) as {
      success: boolean
      result: {
        hostname: string
        normalizedUrl: string
        domain: {
          rootDomain: string
          subdomain: string
          tld: string
          isHttps: boolean
          hasQuery: boolean
          path: string
        }
        https: { usesHttpsScheme: boolean; schemeAssumed: boolean; tlsCertificate: string }
        dns: {
          status: string
          records: Record<string, { status: string; records: string[] }>
        }
        ip: { addresses: Array<{ address: string; family: string; source: string }>; geolocation: string; asn: string; ownership: string }
        reputation: { status: string }
        providers: Array<{ id: string; status: string }>
      }
    }
    assert.equal(body.success, true)
    assert.equal(body.result.hostname, "www.example.com")
    assert.equal(body.result.normalizedUrl, "https://www.example.com/account?id=7")
    assert.equal(body.result.domain.rootDomain, "example.com")
    assert.equal(body.result.domain.subdomain, "www")
    assert.equal(body.result.domain.tld, "com")
    assert.equal(body.result.domain.isHttps, true)
    assert.equal(body.result.domain.hasQuery, true)
    assert.equal(body.result.https.tlsCertificate, "not_inspected")
    assert.equal(body.result.https.schemeAssumed, false)
    assert.equal(body.result.dns.status, "resolved")
    assert.deepEqual(body.result.dns.records.a, {
      status: "ok",
      records: ["93.184.216.34"],
    })
    assert.deepEqual(body.result.dns.records.cname, {
      status: "no_records",
      records: [],
      note: "No records of this type were found.",
    })
    assert.deepEqual(body.result.dns.records.mx.records, [
      "10 mx1.example.com",
      "20 mx2.example.com",
    ])
    assert.deepEqual(body.result.dns.records.txt.records, [
      "v=spf1 -all",
      "part1part2",
    ])
    assert.deepEqual(
      body.result.ip.addresses.map((entry) => entry.family),
      ["IPv4", "IPv6"],
    )
    assert.equal(body.result.ip.geolocation, "unavailable")
    assert.equal(body.result.ip.asn, "unavailable")
    assert.equal(body.result.ip.ownership, "unavailable")
    assert.equal(body.result.reputation.status, "unavailable")
    assert.deepEqual(
      body.result.providers.map((provider) => [provider.id, provider.status]),
      [
        ["system_dns", "connected"],
        ["threat_reputation", "not_connected"],
        ["registration_data", "not_connected"],
        ["ip_intelligence", "not_connected"],
      ],
    )

    const bare = await postJson(baseUrl, "/api/domain", { input: "example.com" })
    const bareBody = (await bare.json()) as {
      result: { https: { schemeAssumed: boolean }; normalizedUrl: string }
    }
    assert.equal(bare.status, 200)
    assert.equal(bareBody.result.https.schemeAssumed, true)
    assert.equal(bareBody.result.normalizedUrl, "https://example.com/")

    const ipLiteral = await postJson(baseUrl, "/api/domain", { input: "http://203.0.113.9:8080/" })
    const ipBody = (await ipLiteral.json()) as {
      result: {
        dns: { status: string; records: { a: { status: string } } }
        ip: { addresses: Array<{ address: string; source: string }> }
        domain: { isIpAddress: boolean }
      }
    }
    assert.equal(ipLiteral.status, 200)
    assert.equal(ipBody.result.dns.status, "not_applicable")
    assert.equal(ipBody.result.dns.records.a.status, "not_applicable")
    assert.deepEqual(ipBody.result.ip.addresses, [
      { address: "203.0.113.9", family: "IPv4", source: "input" },
    ])
    assert.equal(ipBody.result.domain.isIpAddress, true)
  })
})

test("domain lookup maps resolver failures without leaking raw errors", async () => {
  const config = makeConfig()
  const options: CreateAppOptions = {
    resolveDomain: async (input) => {
      const { lookupDomain } = await import("../server/src/domain.js")
      return lookupDomain(
        input,
        fakeResolver({
          resolve4: async () => {
            throw Object.assign(new Error("timeout"), { code: "ETIMEOUT" })
          },
          resolve6: async () => {
            throw Object.assign(new Error("boom secret resolver detail"), { code: "ESERVFAIL" })
          },
          resolveCname: async () => [],
          resolveMx: async () => [],
          resolveNs: async () => [],
          resolveTxt: async () => [],
        }),
      )
    },
  }

  await withServer(createApp(config, options), async (baseUrl) => {
    const response = await postJson(baseUrl, "/api/domain", { input: "example.com" })
    assert.equal(response.status, 200)
    const text = await response.text()
    assert.ok(!text.includes("secret resolver detail"))
    const body = JSON.parse(text) as {
      result: {
        dns: { status: string; records: Record<string, { status: string; records: string[] }> }
        providers: Array<{ id: string; status: string }>
      }
    }
    assert.equal(body.result.dns.records.a.status, "timeout")
    assert.equal(body.result.dns.records.a.records.length, 0)
    assert.equal(body.result.dns.records.aaaa.status, "error")
    assert.equal(body.result.dns.records.aaaa.records.length, 0)
    assert.equal(body.result.dns.status, "partial")
    assert.equal(
      body.result.providers.find((provider) => provider.id === "system_dns")?.status,
      "connected",
    )
  })
})

test("domain endpoint validates input", async () => {
  await withServer(createApp(makeConfig()), async (baseUrl) => {
    for (const body of [{}, { input: "  " }, { input: ["example.com"] }]) {
      const response = await postJson(baseUrl, "/api/domain", body)
      assert.equal(response.status, 400)
      assert.deepEqual(await response.json(), {
        error: "Please enter a URL or domain name.",
      })
    }

    for (const input of ["ftp://example.com", "mailto:user@example.com"]) {
      const response = await postJson(baseUrl, "/api/domain", { input })
      assert.equal(response.status, 400)
      const body = (await response.json()) as { error: string }
      assert.match(body.error, /Only HTTP and HTTPS/i)
    }
  })
})

test("community reports: submit, dedupe, privacy, persistence and moderation", async () => {
  const dataDir = makeTempDir("nuvor-reports-")
  const config = makeConfig({ dataDir, moderationKey: "moderation-secret-key" })
  const options: CreateAppOptions = {}

  await withServer(createApp(config, options), async (baseUrl) => {
    const first = await postJson(baseUrl, "/api/reports", {
      url: "https://phishing-example.test/login?token=abc",
      category: "phishing",
      description: "This page pretends to be my bank and asks for card details.",
    })
    assert.equal(first.status, 201)
    const firstBody = (await first.json()) as {
      success: boolean
      duplicate: boolean
      ownershipToken: string
      report: { id: string; hostname: string; status: string; confirmations: number }
      ownReport: { description: string; url: string }
    }
    assert.equal(firstBody.success, true)
    assert.equal(firstBody.duplicate, false)
    assert.equal(firstBody.report.hostname, "phishing-example.test")
    assert.equal(firstBody.report.status, "pending")
    assert.equal(firstBody.report.confirmations, 1)
    assert.ok(firstBody.ownershipToken.length >= 16)
    assert.equal(
      firstBody.ownReport.description,
      "This page pretends to be my bank and asks for card details.",
    )

    // The public listing must never contain the description, full URL or token.
    const listed = await fetch(`${baseUrl}/api/reports`)
    assert.equal(listed.status, 200)
    const listedText = await listed.text()
    assert.ok(!listedText.includes("pretends to be my bank"))
    assert.ok(!listedText.includes("token=abc"))
    assert.ok(!listedText.includes(firstBody.ownershipToken))
    const listedBody = JSON.parse(listedText) as {
      reports: Array<{ id: string; hostname: string; confirmations: number }>
      summary: { total: number; pending: number; verified: number; rejected: number }
    }
    assert.equal(listedBody.reports.length, 1)
    assert.equal(listedBody.reports[0]?.confirmations, 1)
    assert.deepEqual(listedBody.summary, {
      total: 1,
      pending: 1,
      verified: 0,
      rejected: 0,
    })

    // Duplicate submissions for the same URL and category add a confirmation.
    const duplicate = await postJson(baseUrl, "/api/reports", {
      url: "https://phishing-example.test/login?token=abc",
      category: "phishing",
      description: "Different description from a second visitor.",
    })
    assert.equal(duplicate.status, 200)
    const duplicateBody = (await duplicate.json()) as {
      duplicate: boolean
      ownershipToken?: string
      report: { id: string; confirmations: number }
    }
    assert.equal(duplicateBody.duplicate, true)
    assert.equal(duplicateBody.ownershipToken, undefined)
    assert.equal(duplicateBody.report.id, firstBody.report.id)
    assert.equal(duplicateBody.report.confirmations, 2)

    // Same URL with a different category is a separate report.
    const otherCategory = await postJson(baseUrl, "/api/reports", {
      url: "https://phishing-example.test/login?token=abc",
      category: "scam_fraud",
    })
    assert.equal(otherCategory.status, 201)

    // Only the holder of the ownership token can retrieve the private fields.
    const mine = await postJson(baseUrl, "/api/reports/mine", {
      tokens: [firstBody.ownershipToken, "wrong-token-value-0000000000"],
    })
    assert.equal(mine.status, 200)
    const mineBody = (await mine.json()) as {
      reports: Array<{ id: string; description: string; confirmations: number }>
    }
    assert.equal(mineBody.reports.length, 1)
    assert.equal(mineBody.reports[0]?.id, firstBody.report.id)
    assert.equal(
      mineBody.reports[0]?.description,
      "This page pretends to be my bank and asks for card details.",
    )
    assert.equal(mineBody.reports[0]?.confirmations, 2)

    // Persistence: a second app instance reading the same directory sees the data.
    const reloaded = createApp(makeConfig({ dataDir }))
    await withServer(reloaded, async (secondBaseUrl) => {
      const response = await fetch(`${secondBaseUrl}/api/reports`)
      const body = (await response.json()) as {
        reports: Array<{ confirmations: number }>
        summary: { total: number }
      }
      assert.equal(body.summary.total, 2)
      assert.equal(body.reports.length, 2)
    })

    // Category filtering and validation.
    const filtered = await fetch(`${baseUrl}/api/reports?category=scam_fraud`)
    const filteredBody = (await filtered.json()) as {
      reports: Array<{ category: string }>
    }
    assert.equal(filteredBody.reports.length, 1)
    assert.equal(filteredBody.reports[0]?.category, "scam_fraud")

    const invalidCategory = await fetch(`${baseUrl}/api/reports?category=nonsense`)
    assert.equal(invalidCategory.status, 400)

    // Validation: private/local hosts, short descriptions, odd URLs, bad categories.
    const local = await postJson(baseUrl, "/api/reports", {
      url: "http://localhost:4000/admin",
      category: "phishing",
    })
    assert.equal(local.status, 400)
    const privateIp = await postJson(baseUrl, "/api/reports", {
      url: "http://192.168.1.20/router",
      category: "phishing",
    })
    assert.equal(privateIp.status, 400)

    // Documentation-only address ranges and malformed hostnames are not public targets.
    for (const url of [
      "https://192.0.2.10/example",
      "https://198.51.100.20/example",
      "https://203.0.113.7/example",
      "https://[2001:db8::1]/example",
      "https://[2001:100::1]/example",
      "https://bad..hostname.test/",
      "https://-invalid-label.example/",
    ]) {
      const rejected = await postJson(baseUrl, "/api/reports", {
        url,
        category: "other",
      })
      assert.equal(rejected.status, 400, url)
    }

    const shortDescription = await postJson(baseUrl, "/api/reports", {
      url: "https://another.example.test/",
      category: "other",
      description: "bad",
    })
    assert.equal(shortDescription.status, 400)
    const badUrl = await postJson(baseUrl, "/api/reports", {
      url: "not a url",
      category: "other",
    })
    assert.equal(badUrl.status, 400)
    const badCategory = await postJson(baseUrl, "/api/reports", {
      url: "https://another.example.test/",
      category: "not-a-category",
    })
    assert.equal(badCategory.status, 400)

    // Moderation requires the configured key.
    const noKey = await postJson(
      baseUrl,
      `/api/moderation/reports/${firstBody.report.id}`,
      { status: "verified" },
    )
    assert.equal(noKey.status, 403)
    const wrongKey = await postJson(
      baseUrl,
      `/api/moderation/reports/${firstBody.report.id}`,
      { status: "verified" },
      { "X-Moderation-Key": "wrong-key" },
    )
    assert.equal(wrongKey.status, 403)
    const verified = await postJson(
      baseUrl,
      `/api/moderation/reports/${firstBody.report.id}`,
      { status: "verified" },
      { "X-Moderation-Key": "moderation-secret-key" },
    )
    assert.equal(verified.status, 200)
    const verifiedBody = (await verified.json()) as {
      report: { status: string; statusLabel: string }
    }
    assert.equal(verifiedBody.report.status, "verified")
    assert.equal(verifiedBody.report.statusLabel, "Verified by moderator")

    const otherReportId = (await otherCategory.json()) as {
      report: { id: string }
    }
    const rejected = await postJson(
      baseUrl,
      `/api/moderation/reports/${otherReportId.report.id}`,
      { status: "rejected" },
      { "X-Moderation-Key": "moderation-secret-key" },
    )
    assert.equal(rejected.status, 200)

    const afterModeration = await fetch(`${baseUrl}/api/reports`)
    const afterBody = (await afterModeration.json()) as {
      reports: Array<{ status: string }>
      summary: { total: number; pending: number; verified: number; rejected: number }
    }
    assert.equal(afterBody.reports.length, 1)
    assert.equal(afterBody.reports[0]?.status, "verified")
    assert.deepEqual(afterBody.summary, {
      total: 2,
      pending: 0,
      verified: 1,
      rejected: 1,
    })

    const missingId = await postJson(
      baseUrl,
      "/api/moderation/reports/rpt_0000000000000000",
      { status: "verified" },
      { "X-Moderation-Key": "moderation-secret-key" },
    )
    assert.equal(missingId.status, 404)

    // The store file exists and does not contain a raw ownership token.
    const storedFile = fs.readFileSync(path.join(dataDir, "community-reports.json"), "utf8")
    assert.ok(!storedFile.includes(firstBody.ownershipToken))
  })
})

test("moderation reports 503 when no moderation key is configured", async () => {
  await withServer(createApp(makeConfig({ dataDir: makeTempDir("nuvor-mod-") })), async (baseUrl) => {
    const response = await postJson(
      baseUrl,
      "/api/moderation/reports/rpt_0000000000000000",
      { status: "verified" },
      { "X-Moderation-Key": "anything" },
    )
    assert.equal(response.status, 503)
    assert.deepEqual(await response.json(), {
      error: "Moderation is not configured on this server.",
    })
  })
})

test("corrupted report store is quarantined and the server still starts", async () => {
  const dataDir = makeTempDir("nuvor-corrupt-")
  const storeFile = path.join(dataDir, "community-reports.json")
  fs.writeFileSync(storeFile, "{not valid json", "utf8")

  await withServer(createApp(makeConfig({ dataDir })), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/reports`)
    assert.equal(response.status, 200)
    const body = (await response.json()) as { reports: unknown[]; summary: { total: number } }
    assert.deepEqual(body.reports, [])
    assert.equal(body.summary.total, 0)
    const files = fs.readdirSync(dataDir)
    assert.ok(files.some((name) => name.startsWith("community-reports.json.corrupt-")))
  })
})

test("same-origin browser requests are allowed; SPA fallback serves index.html", async () => {
  const staticDir = makeTempDir("nuvor-static-")
  fs.writeFileSync(
    path.join(staticDir, "index.html"),
    "<!doctype html><title>NUVOR</title><div id=\"root\"></div>",
    "utf8",
  )

  await withServer(createApp(makeConfig(), { staticDir }), async (baseUrl) => {
    const health = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: baseUrl },
    })
    assert.equal(health.status, 200)

    const page = await fetch(`${baseUrl}/linkguard`)
    assert.equal(page.status, 200)
    assert.match(await page.text(), /<div id="root">/)

    const missingApi = await fetch(`${baseUrl}/api/does-not-exist`)
    assert.equal(missingApi.status, 404)
    assert.deepEqual(await missingApi.json(), { error: "API route not found." })
  })
})
