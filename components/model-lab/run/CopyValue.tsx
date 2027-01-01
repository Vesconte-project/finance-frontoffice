'use client'

import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'

/**
 * A receipt value: its short form on screen, the whole of it in the tip and on the
 * clipboard. The copy button says "Copied" to assistive technology as well.
 */
export default function CopyValue({ value, label, short = 12 }: { value: string; label: string; short?: number }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = window.setTimeout(() => setCopied(false), 1600)
    return () => window.clearTimeout(t)
  }, [copied])
  const shown = value.length > short ? value.slice(0, short) : value
  return (
    <span className="inline-flex min-w-0 items-center gap-1" data-copy-value="">
      <span className="truncate font-mono text-[13px] text-content-primary" title={value}>{shown}</span>
      <button
        type="button"
        data-in-person=""
        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-sm text-content-muted hover:text-content-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
        aria-label={copied ? `${label} copied` : `Copy ${label}`}
        onClick={() => {
          void navigator.clipboard?.writeText(value).then(() => setCopied(true), () => undefined)
        }}
      >
        {copied ? <Check aria-hidden="true" className="h-3.5 w-3.5" /> : <Copy aria-hidden="true" className="h-3.5 w-3.5" />}
      </button>
      <span className="sr-only" aria-live="polite">{copied ? 'Copied' : ''}</span>
    </span>
  )
}
