'use client'

import { createContext, useContext, useState, type MouseEvent, type ReactNode } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { useAddedChoice } from '@/hooks/useAddedChoice'
import type { Chosen } from '@/lib/added-choice'
import { cn } from '@/lib/utils'

const Go = createContext<(chooses: Chosen, href: string) => void>(() => {})
/** Opens the same page with another choice in its address, and says that it is being worked out. */
export const useChoose = () => useContext(Go)

/** The page's own address, with its choices. */
export function useRunAddress(): string {
  const pathname = usePathname()
  const query = useSearchParams()?.toString()
  return query ? `${pathname}?${query}` : pathname ?? ''
}

/**
 * The part of a run's page that follows the reader's choices. The figures on screen stay until the
 * new ones are all there, faded and named as such, so no figure ever stands beside another choice's
 * and the keyboard keeps its place.
 */
export default function RunViewRegion({ children }: { children: ReactNode }) {
  const [wanted, choose] = useAddedChoice()
  // A choice of what the figures are read in is on its way, and not a tab alone. One that is put back to what is drawn asks for nothing.
  const [asked, setAsked] = useState(false), waiting = asked && wanted !== null
  if (asked && wanted === null) setAsked(false)
  const go = (chooses: Chosen, href: string) => {
    setAsked(true)
    choose(chooses, href)
  }
  const watch = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if ((event.target as Element).closest?.('a[data-view-choice], a[data-currency-option]')) setAsked(true)
  }
  return (
    <Go.Provider value={go}>
      <div onClickCapture={watch} aria-busy={waiting} className="relative" data-run-view-region={waiting ? 'waiting' : 'ready'}>
        <p role="status" className={cn('pointer-events-none sticky top-20 z-20 h-0 text-right', !waiting && 'invisible')}>
          <span className="inline-block rounded-sm border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-caption text-content-primary">{waiting ? 'Working out the figures…' : ''}</span>
        </p>
        <div className={cn('space-y-4 transition-opacity motion-reduce:transition-none', waiting && 'opacity-50')}>{children}</div>
      </div>
    </Go.Provider>
  )
}
