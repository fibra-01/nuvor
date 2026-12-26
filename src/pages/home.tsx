
import { useState } from "react"
import {
  ShieldCheck,
  Search,
  Globe,
  Activity,
  History,
  LockKeyhole,
  ArrowUpRight,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  CircleHelp,
} from "lucide-react"

import { AppShell } from "@/components/app-shell"
import { UserButton } from "@/components/user-button"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

type ScanResult = {
  normalizedUrl: string
  hostname: string
  protocol: string
  verdict: "unknown"
  indicators: string[]
  indicatorCount: number
  assessment: string
  reputationChecked: boolean
}

export function Home() {
  const [url, setUrl] = useState("")
  const [result, setResult] = useState<ScanResult | null>(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  async function checkUrl() {
    if (!url.trim()) {
      setError("Please enter a URL to analyze.")
      setResult(null)
      return
    }

    setLoading(true)
    setError("")
    setResult(null)

    try {
      const response = await fetch("/api/scan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Unable to analyze this URL.")
      }

      setResult(data.result)
      setUrl(data.result.normalizedUrl)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the NUVOR API."
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <AppShell
      title={
        <span className="flex items-center gap-2">
          <ShieldCheck className="size-6 text-emerald-500" />
          NUVOR
        </span>
      }
      actions={<UserButton />}
      width="wide"
    >
      <div className="space-y-8">
        <section className="space-y-2">
          <p className="text-sm font-medium uppercase tracking-widest text-emerald-500">
            AI-Powered Business Cybersecurity Assistant
          </p>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Your digital safety starts here.
          </h1>

          <p className="text-muted-foreground">
            Understand suspicious links and make more informed
            cybersecurity decisions.
          </p>
        </section>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Search className="size-5 text-emerald-500" />
              LinkGuard
            </CardTitle>

            <p className="text-sm text-muted-foreground">
              Analyze a URL for basic security warning signs.
            </p>
          </CardHeader>

          <CardContent className="space-y-4">
            <form
              onSubmit={(event) => {
                event.preventDefault()
                void checkUrl()
              }}
              className="space-y-3"
            >
              <Input
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://example.com"
                type="text"
                disabled={loading}
              />

              <Button
                type="submit"
                disabled={loading}
                className="w-full"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Analyzing URL...
                  </>
                ) : (
                  <>
                    Check URL
                    <ArrowUpRight className="ml-2 size-4" />
                  </>
                )}
              </Button>
            </form>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-500"
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                {error}
              </div>
            )}

            {result && (
              <section
                aria-live="polite"
                className="space-y-4 rounded-xl border p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 font-semibold">
                    <CircleHelp className="size-5 text-amber-500" />
                    Reputation unknown
                  </div>

                  <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-600">
                    Not verified
                  </span>
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">
                    Analyzed domain
                  </p>
                  <p className="break-all font-medium">
                    {result.hostname}
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">
                    Normalized URL
                  </p>
                  <p className="break-all text-sm">
                    {result.normalizedUrl}
                  </p>
                </div>

                <div className="flex items-center gap-2 text-sm">
                  {result.indicatorCount > 0 ? (
                    <AlertTriangle className="size-4 text-amber-500" />
                  ) : (
                    <CheckCircle2 className="size-4 text-emerald-500" />
                  )}

                  <span>
                    {result.indicatorCount} basic warning indicator(s) found
                  </span>
                </div>

                {result.indicators.length > 0 ? (
                  <ul className="list-disc space-y-2 pl-5 text-sm">
                    {result.indicators.map((indicator) => (
                      <li key={indicator}>{indicator}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No warning indicators were identified by these basic checks.
                  </p>
                )}

                <p className="rounded-lg bg-muted p-3 text-sm">
                  {result.assessment}
                </p>

                <p className="text-xs text-muted-foreground">
                  Reputation checked: No. This is a basic heuristic analysis,
                  not a confirmed security verdict.
                </p>
              </section>
            )}

            <p className="text-xs text-muted-foreground">
              NUVOR does not currently connect to an external threat
              intelligence provider. Do not treat this analysis as proof
              that a website is safe.
            </p>
          </CardContent>
        </Card>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Security workspace</h2>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                name: "LinkGuard",
                description: "URL warning-sign analysis",
                icon: Search,
              },
              {
                name: "Domain Intel",
                description: "Domain information",
                icon: Globe,
              },
              {
                name: "Threat Monitor",
                description: "Threat intelligence",
                icon: Activity,
              },
              {
                name: "Scan History",
                description: "Previous checks",
                icon: History,
              },
            ].map((item) => {
              const Icon = item.icon

              return (
                <Card key={item.name}>
                  <CardContent className="space-y-3 pt-6">
                    <Icon className="size-6 text-emerald-500" />
                    <div className="font-semibold">{item.name}</div>

                    <p className="text-sm text-muted-foreground">
                      {item.description}
                    </p>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </section>

        <Card>
          <CardContent className="flex items-start gap-3 pt-6">
            <LockKeyhole className="mt-1 size-5 text-emerald-500" />

            <div>
              <h2 className="font-semibold">Security first</h2>

              <p className="text-sm text-muted-foreground">
                NUVOR uses evidence-based analysis. A valid URL,
                HTTPS connection, or absence of warning indicators
                does not guarantee that a website is trustworthy.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  )
}
