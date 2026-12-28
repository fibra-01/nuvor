import { Navigate, Route, Routes } from "react-router"

import { AppLayout } from "@/components/app-shell"
import { ErrorBoundary } from "@/components/error-boundary"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { HealthProvider } from "@/hooks/use-health"
import { useApplyAppearance } from "@/hooks/use-theme"
import { CommunityPage } from "@/pages/community"
import { DashboardPage } from "@/pages/dashboard"
import { DomainIntelPage } from "@/pages/domain-intel"
import { HistoryPage } from "@/pages/history"
import { LinkGuardPage } from "@/pages/linkguard"
import { MessageGuardPage } from "@/pages/messageguard"
import { NotFound } from "@/pages/not-found"
import { SettingsPage } from "@/pages/settings"
import { ThreatMonitorPage } from "@/pages/threat-monitor"

function AppRoutes() {
  useApplyAppearance()

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/dashboard" element={<Navigate to="/" replace />} />
        <Route path="/linkguard" element={<LinkGuardPage />} />
        <Route path="/messageguard" element={<MessageGuardPage />} />
        <Route path="/domain-intel" element={<DomainIntelPage />} />
        <Route path="/threat-monitor" element={<ThreatMonitorPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/community" element={<CommunityPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

// Every page is a route here. Hosting serves index.html for any path without a file
// extension, so deep links and reloads land on the right page.
export function App() {
  return (
    <ErrorBoundary>
      <TooltipProvider>
        <HealthProvider>
          <AppRoutes />
          <Toaster />
        </HealthProvider>
      </TooltipProvider>
    </ErrorBoundary>
  )
}
