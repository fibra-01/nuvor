import { useId } from "react"

import { cn } from "@/lib/utils"

type BrandMarkProps = {
  className?: string
  /** Show the small cyan status dot in the lower-right corner of the mark. */
  pulse?: boolean
}

/**
 * NUVOR mark: an angular shield outline with a stylised "N" and a scan notch.
 * Gradient IDs are unique per instance so multiple marks can share a page.
 */
export function BrandMark({ className, pulse = false }: BrandMarkProps) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "")
  const gradientId = `nuvor-grad-${id}`
  const glowId = `nuvor-glow-${id}`

  return (
    <span
      className={cn("relative inline-flex shrink-0", className)}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="size-full overflow-visible"
      >
        <defs>
          <linearGradient
            id={gradientId}
            x1="6"
            y1="4"
            x2="42"
            y2="44"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#A78BFA" />
            <stop offset="0.55" stopColor="#67A8FF" />
            <stop offset="1" stopColor="#FF8FAD" />
          </linearGradient>
          <linearGradient
            id={glowId}
            x1="24"
            y1="2"
            x2="24"
            y2="46"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#A78BFA" stopOpacity="0.28" />
            <stop offset="1" stopColor="#0C1020" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Shield body */}
        <path
          d="M24 3.2 40.4 9.4v12.9c0 10.1-6.6 17.5-16.4 22.5C14.2 39.8 7.6 32.4 7.6 22.3V9.4L24 3.2Z"
          fill={`url(#${glowId})`}
          stroke={`url(#${gradientId})`}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />

        {/* Stylised N */}
        <path
          d="M16.6 31.2V16.8l14.8 14.4V16.8"
          stroke={`url(#${gradientId})`}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Scan tick on the shoulder */}
        <path
          d="M31.4 8.6h4.2v4.2"
          stroke="#A78BFA"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {pulse ? (
        <span className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full border-2 border-sidebar bg-primary" />
      ) : null}
    </span>
  )
}

type BrandProps = {
  className?: string
  compact?: boolean
  showPulse?: boolean
}

/** Full NUVOR wordmark with tagline for the sidebar and topbar. */
export function NuvorBrand({ className, compact = false, showPulse = false }: BrandProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <BrandMark className="size-9" pulse={showPulse} />
      <span className="flex flex-col leading-none">
        <span className="brand-gradient-text text-[1.08rem] font-bold tracking-[0.24em]">
          NUVOR
        </span>
        {!compact ? (
          <span className="mt-1.5 font-mono text-[0.56rem] font-medium tracking-[0.2em] text-muted-foreground uppercase">
            Security Console
          </span>
        ) : null}
      </span>
    </span>
  )
}
