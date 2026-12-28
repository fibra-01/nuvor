import { useState } from "react"
import { CheckIcon, CopyIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
      return true
    }
  } catch {
    // Fall through to the legacy path.
  }
  try {
    const area = document.createElement("textarea")
    area.value = value
    area.setAttribute("readonly", "")
    area.style.position = "fixed"
    area.style.opacity = "0"
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand("copy")
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}

type CopyButtonProps = {
  value: string
  label?: string
  copiedLabel?: string
  size?: "default" | "sm" | "xs" | "icon-sm" | "icon-xs" | "lg"
  variant?: "default" | "outline" | "secondary" | "ghost" | "destructive" | "link"
  className?: string
}

export function CopyButton({
  value,
  label = "Copy",
  copiedLabel = "Copied",
  size = "sm",
  variant = "outline",
  className,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    const ok = await copyText(value)
    if (!ok) {
      toast.error("Could not copy to the clipboard.")
      return
    }
    setCopied(true)
    toast.success("Copied to clipboard")
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={() => void handleCopy()}
      className={cn(className)}
      aria-label={label}
    >
      {copied ? <CheckIcon className="text-risk-low" /> : <CopyIcon />}
      {size === "icon-sm" || size === "icon-xs" ? null : (
        <span>{copied ? copiedLabel : label}</span>
      )}
    </Button>
  )
}
