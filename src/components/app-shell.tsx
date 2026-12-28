import { useEffect, useState } from "react"
import {
  ChevronRight,
  Menu,
  Search,
  ShieldCheck,
} from "lucide-react"
import { Link, Outlet, useLocation } from "react-router"

import { NuvorBrand } from "@/components/brand"
import { ApiStatusPill } from "@/components/nuvor/api-status"
import { SearchDialog } from "@/components/layout/search-dialog"
import { UserButton } from "@/components/user-button"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet"
import { usePageMeta } from "@/hooks/use-page-meta"
import {
  NAV_GROUPS,
  NAV_ITEMS,
  getNavItem,
  isNavActive,
} from "@/lib/nav"
import { cn } from "@/lib/utils"

function isMacPlatform(): boolean {
  if (typeof navigator === "undefined") return false
  return /mac|iphone|ipad|ipod/i.test(navigator.platform || navigator.userAgent)
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = useLocation().pathname
  return (
    <div className="relative flex h-full min-h-0 flex-col">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top_left,var(--glow-cyan),transparent_68%)] opacity-80" />

      <div className="relative flex h-16 shrink-0 items-center border-b border-sidebar-border px-5">
        <Link
          to="/"
          onClick={onNavigate}
          className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
          aria-label="NUVOR dashboard"
        >
          <NuvorBrand showPulse />
        </Link>
      </div>

      <nav
        aria-label="Primary"
        className="scroll-slim relative flex-1 space-y-6 overflow-y-auto px-3 py-5"
      >
        {NAV_GROUPS.map((group) => {
          const items = NAV_ITEMS.filter((item) => item.group === group)
          return (
            <div key={group}>
              <p className="micro-label px-3 pb-2">{group}</p>
              <ul className="space-y-1">
                {items.map((item) => {
                  const active = isNavActive(pathname, item.to)
                  const Icon = item.icon
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                          active
                            ? "bg-sidebar-accent font-medium text-foreground shadow-[inset_0_1px_0_0_var(--panel-edge)] ring-1 ring-primary/20"
                            : "text-sidebar-foreground/65 hover:bg-sidebar-accent/60 hover:text-foreground",
                        )}
                      >
                        {active ? (
                          <span
                            className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-primary shadow-[0_0_12px_var(--primary)]"
                            aria-hidden="true"
                          />
                        ) : null}
                        <Icon
                          className={cn(
                            "size-[1.05rem] shrink-0 transition-colors",
                            active
                              ? "text-primary"
                              : "text-muted-foreground/80 group-hover:text-foreground",
                          )}
                          aria-hidden="true"
                        />
                        <span className="flex-1 truncate">{item.label}</span>
                        <ChevronRight
                          className={cn(
                            "size-3.5 shrink-0 text-primary transition-all",
                            active
                              ? "translate-x-0 opacity-70"
                              : "-translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-50",
                          )}
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </nav>

      <div className="relative shrink-0 space-y-3 border-t border-sidebar-border p-4">
        <div className="rounded-xl border border-border/70 bg-background/30 p-3.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
            <p className="text-xs font-medium tracking-tight">Evidence-based by default</p>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
            Heuristics run on the server. Submitted URLs are never opened and no threat feed is
            connected.
          </p>
        </div>
        <div className="flex items-center justify-between px-1 font-mono text-[10px] tracking-wider text-muted-foreground/80 uppercase">
          <span>NUVOR Console</span>
          <span>v1.0</span>
        </div>
      </div>
    </div>
  )
}

export function AppLayout() {
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const navItem = getNavItem(location.pathname)
  usePageMeta(navItem.label, navItem.description)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  useEffect(() => {
    setMobileOpen(false)
    window.scrollTo({ top: 0, behavior: "auto" })
  }, [location.pathname])

  const shortcut = isMacPlatform() ? "⌘K" : "Ctrl K"

  return (
    <div className="min-h-svh">
      <a
        href="#nuvor-main"
        className="sr-only z-50 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to main content
      </a>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[268px] flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <SidebarContent />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="w-[286px] max-w-[86vw] gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground sm:max-w-[286px]"
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">
            NUVOR pages and sections
          </SheetDescription>
          <SidebarContent onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="relative flex min-h-svh flex-col lg:pl-[268px]">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border/70 bg-background/80 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu />
            </Button>
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2">
              <Link
                to="/"
                className="hidden font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase transition-colors hover:text-foreground sm:inline"
              >
                Console
              </Link>
              <ChevronRight
                className="hidden size-3.5 text-muted-foreground/50 sm:inline"
                aria-hidden="true"
              />
              <span className="truncate text-sm font-medium tracking-tight">
                {navItem.label}
              </span>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex h-8 items-center gap-2 rounded-full border border-border/70 bg-background/40 px-2.5 text-xs text-muted-foreground transition-colors outline-none hover:border-primary/35 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
              aria-label={`Search pages and scans (${shortcut})`}
            >
              <Search className="size-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">Search pages, scans…</span>
              <kbd className="hidden rounded border border-border/80 bg-muted/50 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground/90 md:inline">
                {shortcut}
              </kbd>
            </button>

            <ApiStatusPill />
            <span className="mx-0.5 hidden h-5 w-px bg-border/80 sm:block" aria-hidden="true" />
            <UserButton />
          </div>
        </header>

        <main id="nuvor-main" className="relative flex-1">
          <div
            className="grid-backdrop pointer-events-none absolute inset-0 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_60%)]"
            aria-hidden="true"
          />
          <div className="relative mx-auto w-full max-w-[1480px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            <div key={location.pathname} className="page-enter space-y-6">
              <Outlet />
            </div>
          </div>
        </main>

        <footer className="relative border-t border-border/50 px-4 py-4 text-[11px] text-muted-foreground sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-[1480px] flex-wrap items-center justify-between gap-2">
            <span>NUVOR uses local heuristics. A low score is not a safety verdict.</span>
            <span className="font-mono text-[10px] tracking-wide">
              No external threat feed connected · submitted URLs are never opened
            </span>
          </div>
        </footer>
      </div>

      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  )
}
