import { Compass, Link2, LayoutDashboard } from "lucide-react"
import { Link, useLocation } from "react-router"

import { EmptyPanel } from "@/components/nuvor/empty-panel"
import { PageHeader } from "@/components/nuvor/page-header"
import { Panel } from "@/components/nuvor/panel"
import { Button } from "@/components/ui/button"

export function NotFound() {
  const location = useLocation()

  return (
    <>
      <PageHeader
        eyebrow="Error · 404"
        title="Page not found"
        description="The address you opened does not match any page in the NUVOR console. It may be mistyped or the page may have been moved."
      />

      <Panel className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_center,black,transparent_72%)]"
          aria-hidden="true"
        >
          <div className="grid-backdrop absolute inset-0" />
        </div>
        <div className="relative p-5 sm:p-8">
          <div className="mx-auto max-w-xl text-center">
            <p className="brand-gradient-text tnum font-mono text-6xl font-bold tracking-tight sm:text-7xl">
              404
            </p>
            <p className="mt-1 font-mono text-[10px] tracking-[0.22em] text-muted-foreground uppercase">
              Route not found
            </p>
            <h2 className="mt-5 text-lg font-semibold tracking-tight sm:text-xl">
              This console page does not exist
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Requested path:{" "}
              <span className="rounded-md border border-border/70 bg-muted/40 px-1.5 py-0.5 font-mono text-xs break-all text-foreground/85">
                {location.pathname}
              </span>
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <Button asChild>
                <Link to="/">
                  <LayoutDashboard />
                  Back to dashboard
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/linkguard">
                  <Link2 />
                  Open LinkGuard
                </Link>
              </Button>
            </div>
          </div>

          <div className="mx-auto mt-7 max-w-xl">
            <EmptyPanel
              compact
              icon={Compass}
              title="Looking for something else?"
              description="Use the sidebar to open Dashboard, LinkGuard, MessageGuard, Domain Intel, Threat Monitor, Scan History, Community Reports or Settings. Press Ctrl K to search pages and saved scans."
            />
          </div>
        </div>
      </Panel>
    </>
  )
}
