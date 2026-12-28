import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react"
import {
  ArrowRight,
  Clock3,
  CornerDownLeft,
  Link2,
  MessageSquareWarning,
  Search,
} from "lucide-react"
import { useNavigate } from "react-router"

import { RiskBadge } from "@/components/nuvor/risk"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import type { HistoryEntry } from "@/lib/history-store"
import {
  mergeHistoryEntries,
  useHistory,
} from "@/lib/history-store"
import { relativeTime } from "@/lib/format"
import { NAV_ITEMS, type NavItem } from "@/lib/nav"
import { useSettings } from "@/lib/settings-store"
import { cn } from "@/lib/utils"

type SearchResult =
  | { kind: "page"; index: number; item: NavItem }
  | { kind: "entry"; index: number; entry: HistoryEntry }

function entryTitle(entry: HistoryEntry, showExcerpt: boolean): string {
  if (entry.kind === "url") return entry.result.hostname
  if (!showExcerpt) return "Message analysis (excerpt hidden in settings)"
  return entry.excerpt
}

function entrySubtitle(entry: HistoryEntry): string {
  if (entry.kind === "url") return entry.result.normalizedUrl
  return `${entry.result.indicatorCount} matched patterns · ${entry.result.riskLabel}`
}

function entryMatches(
  entry: HistoryEntry,
  query: string,
  showExcerpt: boolean,
): boolean {
  const haystack = [
    entry.kind === "url" ? entry.input : showExcerpt ? entry.excerpt : "",
    entry.kind === "url" ? entry.result.normalizedUrl : "",
    entry.result.riskLabel,
    entry.kind === "url" ? "" : entry.result.indicators.map((item) => item.title).join(" "),
    entry.kind === "url"
      ? entry.result.indicators.join(" ")
      : entry.result.categories.map((item) => item.label).join(" "),
  ]
    .join(" ")
    .toLowerCase()
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => haystack.includes(term))
}

type SearchDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function SearchDialog({ open, onOpenChange }: SearchDialogProps) {
  const navigate = useNavigate()
  const history = useHistory()
  const { showMessageExcerpt } = useSettings()
  const [query, setQuery] = useState("")
  const [activeIndex, setActiveIndex] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) {
      setQuery("")
      setActiveIndex(0)
    }
  }, [open])

  const trimmed = query.trim()
  const allEntries = useMemo(() => mergeHistoryEntries(history), [history])

  const results = useMemo<SearchResult[]>(() => {
    const lower = trimmed.toLowerCase()
    const pages = NAV_ITEMS.filter((item) => {
      if (!lower) return true
      return [item.label, item.description, item.group, ...item.keywords]
        .join(" ")
        .toLowerCase()
        .includes(lower)
    }).map((item, index) => ({ kind: "page" as const, index, item }))

    const entryLimit = trimmed ? 8 : 3
    const entries = allEntries
      .filter((entry) => (trimmed ? entryMatches(entry, trimmed, showMessageExcerpt) : true))
      .slice(0, entryLimit)
      .map((entry, index) => ({
        kind: "entry" as const,
        index,
        entry,
      }))

    return [...pages, ...entries].map((result, index) => ({ ...result, index }))
  }, [allEntries, showMessageExcerpt, trimmed])

  useEffect(() => {
    setActiveIndex(0)
  }, [trimmed])

  useEffect(() => {
    if (!open) return
    const node = listRef.current?.querySelector<HTMLElement>(
      `[data-search-index="${activeIndex}"]`,
    )
    node?.scrollIntoView({ block: "nearest" })
  }, [activeIndex, open])

  const choose = (result: SearchResult) => {
    onOpenChange(false)
    if (result.kind === "page") {
      navigate(result.item.to)
    } else {
      const { entry } = result
      if (entry.kind === "url") navigate(`/linkguard?scan=${encodeURIComponent(entry.id)}`)
      else navigate(`/messageguard?scan=${encodeURIComponent(entry.id)}`)
    }
  }

  const pageResults = results.filter(
    (result): result is Extract<SearchResult, { kind: "page" }> =>
      result.kind === "page",
  )
  const entryResults = results.filter(
    (result): result is Extract<SearchResult, { kind: "entry" }> =>
      result.kind === "entry",
  )

  const handleKeyDown = (event: ReactKeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault()
      if (results.length === 0) return
      setActiveIndex((current) => (current + 1) % results.length)
    } else if (event.key === "ArrowUp") {
      event.preventDefault()
      if (results.length === 0) return
      setActiveIndex((current) => (current - 1 + results.length) % results.length)
    } else if (event.key === "Enter") {
      event.preventDefault()
      const chosen = results[activeIndex]
      if (chosen) choose(chosen)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="top-[9%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl"
        showCloseButton={false}
        onKeyDown={handleKeyDown}
      >
        <DialogTitle className="sr-only">Search NUVOR</DialogTitle>
        <DialogDescription className="sr-only">
          Search pages, URL scans and message analyses stored in this browser.
        </DialogDescription>

        <div className="flex items-center gap-2.5 border-b border-border/70 px-4">
          <Search className="size-4 shrink-0 text-primary" aria-hidden="true" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search pages, URL scans and messages…"
            className="h-12 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0 dark:bg-transparent"
            autoFocus
            autoComplete="off"
            spellCheck={false}
            aria-label="Search pages, URL scans and messages"
          />
          <kbd className="hidden shrink-0 rounded border border-border bg-muted/50 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline">
            esc
          </kbd>
        </div>

        <div
          ref={listRef}
          className="max-h-[min(62svh,460px)] overflow-y-auto p-2 scroll-slim"
          role="listbox"
          aria-label="Search results"
        >
          {results.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 px-4 py-10 text-center">
              <Search className="size-5 text-muted-foreground/60" aria-hidden="true" />
              <p className="text-sm font-medium">No matches</p>
              <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
                No pages or locally stored scans match &ldquo;{trimmed}&rdquo;.
              </p>
            </div>
          ) : null}

          {pageResults.length > 0 ? (
            <div className="mb-1">
              <p className="micro-label px-2.5 py-2">
                {trimmed ? "Pages" : "Jump to"}
              </p>
              <div className="space-y-0.5">
                {pageResults.map((result) => {
                  const active = result.index === activeIndex
                  const Icon = result.item.icon
                  return (
                    <button
                      key={result.item.to}
                      type="button"
                      role="option"
                      aria-selected={active}
                      data-search-index={result.index}
                      onMouseEnter={() => setActiveIndex(result.index)}
                      onClick={() => choose(result)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors",
                        active ? "bg-primary/10 text-foreground" : "text-foreground/80 hover:bg-muted/50",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-8 shrink-0 items-center justify-center rounded-lg border transition-colors",
                          active
                            ? "border-primary/30 bg-primary/15 text-primary"
                            : "border-border/70 bg-muted/40 text-muted-foreground",
                        )}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {result.item.label}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {result.item.description}
                        </span>
                      </span>
                      <ArrowRight
                        className={cn(
                          "size-3.5 shrink-0 text-primary transition-opacity",
                          active ? "opacity-100" : "opacity-0",
                        )}
                        aria-hidden="true"
                      />
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}

          {entryResults.length > 0 ? (
            <div>
              <p className="micro-label px-2.5 pt-3 pb-2">
                {trimmed ? "Matching scans" : "Recent scans"}
              </p>
              <div className="space-y-0.5">
                {entryResults.map((result) => {
                  const { entry } = result
                  const active = result.index === activeIndex
                  const Icon =
                    entry.kind === "url"
                      ? Link2
                      : MessageSquareWarning
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      data-search-index={result.index}
                      onMouseEnter={() => setActiveIndex(result.index)}
                      onClick={() => choose(result)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors",
                        active ? "bg-primary/10 text-foreground" : "text-foreground/80 hover:bg-muted/50",
                      )}
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/40 text-muted-foreground">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">
                          {entryTitle(entry, showMessageExcerpt)}
                        </span>
                        <span className="block truncate font-mono text-[11px] text-muted-foreground">
                          {entrySubtitle(entry)}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <RiskBadge
                          level={entry.result.riskLevel}
                          label={entry.result.riskLabel}
                          size="sm"
                        />
                        <span className="hidden text-[10px] text-muted-foreground sm:inline">
                          {relativeTime(entry.createdAt)}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}

          {!trimmed && allEntries.length === 0 ? (
            <p className="px-2.5 py-3 text-[11px] leading-relaxed text-muted-foreground">
              Scans you run in this browser will appear here for quick access. Message excerpts
              follow your privacy setting in Settings.
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border/70 bg-muted/20 px-4 py-2.5 text-[10px] text-muted-foreground">
          <span className="inline-flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-border bg-background/60 px-1 font-mono">↑</kbd>
              <kbd className="rounded border border-border bg-background/60 px-1 font-mono">↓</kbd>
              navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="size-3" aria-hidden="true" />
              open
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock3 className="size-3" aria-hidden="true" />
            History stays in this browser
          </span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
