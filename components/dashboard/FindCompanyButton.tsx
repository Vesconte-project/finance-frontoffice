'use client'

import type { ReactNode } from 'react'
import { buttonClass } from '@/components/ui/Button'

/**
 * Opens the header's company search: focuses the field on wide screens, or
 * presses the header's search icon where the field is folded away. The search
 * itself stays the header's; this button only points the reader to it.
 */
export default function FindCompanyButton({ children }: { children: ReactNode }) {
  function openSearch() {
    const field = document.querySelector<HTMLInputElement>('[data-header-search] input')
    if (field && field.getClientRects().length > 0) {
      field.focus()
      return
    }
    document.querySelector<HTMLButtonElement>('button[aria-controls="site-header-search"]')?.click()
  }

  return (
    <button type="button" className={buttonClass()} onClick={openSearch} data-find-company="">
      {children}
    </button>
  )
}
