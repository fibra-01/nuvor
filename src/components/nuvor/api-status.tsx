import { useHealth } from "@/hooks/use-health"
import { formatTime } from "@/lib/format"
import { cn } from "@/lib/utils"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

export function ApiStatusPill({ className }: { className?: string }) {
  const { status, data, error, lastCheckedAt, refresh } = useHealth()

  const tone =
    status === "online"
      ? "border-risk-low/30 bg-risk-low/10 text-risk-low"
      : status === "checking"
        ? "border-risk-suspicious/30 bg-risk-suspicious/10 text-risk-suspicious"
        : "border-risk-high/30 bg-risk-high/10 text-risk-high"

  const label =
    status === "online" ? "online" : status === "checking" ? "checking" : "offline"

  const ai = data?.features?.aiExplanation

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={() => void refresh()}
          className={cn(
            "inline-flex h-8 shrink-0 items-center gap-2 rounded-full border px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
            tone,
            className,
          )}
          aria-label={`API status: ${label}. Click to refresh.`}
        >
          <span
            className={cn(
              "size-1.5 rounded-full bg-current",
              status !== "offline" && "pulse-soft",
            )}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">API</span>
          <span className="capitalize">{label}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-xs text-left">
        {status === "online" ? (
          <span>
            {data?.service ?? "NUVOR API"}
            {data?.version ? ` v${data.version}` : ""} is reachable
            {lastCheckedAt ? ` · checked ${formatTime(lastCheckedAt)}` : ""}.
            {ai
              ? ai.enabled
                ? ` AI explanations: enabled (${ai.model ?? "configured model"}).`
                : " AI explanations: disabled."
              : ""}{" "}
            Click to refresh.
          </span>
        ) : status === "checking" ? (
          <span>Contacting the NUVOR API…</span>
        ) : (
          <span>
            {error ?? "NUVOR API is unavailable."} Click to retry.
          </span>
        )}
      </TooltipContent>
    </Tooltip>
  )
}
