import type { LucideIcon } from "lucide-react"
import {
  Clock3,
  Globe2,
  LayoutDashboard,
  Link2,
  MessageSquareWarning,
  Radar,
  Settings2,
  Users,
} from "lucide-react"

export type NavItem = {
  to: string
  label: string
  description: string
  icon: LucideIcon
  group: "Workspace" | "Intelligence" | "System"
  /** Extra search keywords for the command dialog. */
  keywords: string[]
}

export const NAV_ITEMS: NavItem[] = [
  {
    to: "/",
    label: "Dashboard",
    description: "Overview of your local scan activity",
    icon: LayoutDashboard,
    group: "Workspace",
    keywords: ["home", "overview", "stats", "activity"],
  },
  {
    to: "/linkguard",
    label: "LinkGuard",
    description: "Analyze a URL for heuristic warning signs",
    icon: Link2,
    group: "Workspace",
    keywords: ["url", "link", "scan", "phishing", "website"],
  },
  {
    to: "/messageguard",
    label: "MessageGuard",
    description: "Analyze a message for scam patterns",
    icon: MessageSquareWarning,
    group: "Workspace",
    keywords: ["message", "sms", "email", "scam", "text"],
  },
  {
    to: "/domain-intel",
    label: "Domain Intel",
    description: "DNS records and URL structure breakdown",
    icon: Globe2,
    group: "Workspace",
    keywords: ["domain", "dns", "whois", "records", "lookup"],
  },
  {
    to: "/threat-monitor",
    label: "Threat Monitor",
    description: "Signal sources and what is not connected",
    icon: Radar,
    group: "Intelligence",
    keywords: ["threat", "feeds", "monitor", "sources", "status"],
  },
  {
    to: "/history",
    label: "Scan History",
    description: "Your locally stored URL and message analyses",
    icon: Clock3,
    group: "Intelligence",
    keywords: ["history", "saved", "past", "scans", "export"],
  },
  {
    to: "/community",
    label: "Community Reports",
    description: "Public URL reports submitted to this server",
    icon: Users,
    group: "Intelligence",
    keywords: ["community", "reports", "report", "moderation"],
  },
  {
    to: "/settings",
    label: "Settings",
    description: "Appearance, local data and API status",
    icon: Settings2,
    group: "System",
    keywords: ["settings", "theme", "privacy", "api", "health", "data"],
  },
]

export const NAV_GROUPS: Array<NavItem["group"]> = [
  "Workspace",
  "Intelligence",
  "System",
]

const NOT_FOUND_ITEM: Pick<NavItem, "label" | "description"> = {
  label: "Page not found",
  description: "This page does not exist",
}

export function getNavItem(pathname: string): Pick<NavItem, "label" | "description"> {
  if (pathname === "/dashboard") return NAV_ITEMS[0]!
  const normalized =
    pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname
  return (
    NAV_ITEMS.find((item) => item.to === normalized) ?? NOT_FOUND_ITEM
  )
}

export function isNavActive(pathname: string, to: string): boolean {
  if (to === "/") return pathname === "/" || pathname === "/dashboard"
  return pathname === to || pathname.startsWith(`${to}/`)
}
