import { useEffect } from "react"

/** Set the document title and meta description for the active page. */
export function usePageMeta(title: string, description?: string): void {
  useEffect(() => {
    document.title = title === "NUVOR" ? "NUVOR — Cybersecurity Analysis Console" : `${title} — NUVOR`
    if (description) {
      const meta = document.querySelector<HTMLMetaElement>(
        'meta[name="description"]',
      )
      if (meta) meta.setAttribute("content", description)
    }
  }, [title, description])
}
