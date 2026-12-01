'use client'

import type { ReactNode } from 'react'
import { buttonClass, type ButtonClassOptions } from '@/components/ui/Button'

/**
 * Opens the header's company search: focuses the field on wide screens, or
 * presses the header's search icon where the field is folded away. The search
 * stays the header's; this button only points the reader to it.
 */
export default function HeaderSearchButton({
  children,
  variant,
  size,
  analyticsId,
}: ButtonClassOptions & { children: ReactNode; analyticsId?: string }) {
  function openSearch() {
    const field = document.querySelector<HTMLInputElement>('[data-header-search] input')
    if (field && field.getClientRects().length > 0) {
      field.focus()
      return
    }
    document.querySelector<HTMLButtonElement>('button[aria-controls="site-header-search"]')?.click()
  }

  return (
    <button
      type="button"
      className={buttonClass({ variant, size })}
      onClick={openSearch}
      data-header-search-opener=""
      data-analytics-id={analyticsId}
    >
      {children}
    </button>
  )
}
