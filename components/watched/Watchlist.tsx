'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { useInk } from '@/components/companies/ink'
import { focusPart } from '@/components/companies/parts'
import type { Drawing } from '@/components/companies/shared'
import { useCompanyFigures } from '@/components/companies/useCompanyFigures'
import { useScrolled } from '@/components/companies/useScrolled'
import companies from '@/components/companies/Companies.module.css'
import { catalogueOf } from '@/lib/companies/catalogue'
import { cn } from '@/lib/utils'
import { isComingBack } from '@/lib/watched/changes'
import type { SavedCompany } from '@/lib/watched/order'
import Nothing from './Nothing'
import WatchPage from './WatchPage'
import styles from './Watchlist.module.css'

/**
 * The reader's companies among all the others, in the figures the reader chose. The browser asks
 * once for every company with its figures; nothing the reader chooses leaves it, so no part of
 * the page is measured (`data-analytics-ignore`) or recorded (`ph-no-capture`).
 */
export default function Watchlist({ list, readAt }: {
  /** The last company added first. */
  list: readonly SavedCompany[]
  /** When the server read it. */
  readAt: string
}) {
  // What a reader with no company sees asks for nothing; one who removes the last company here still has the way back.
  const [isEmpty, setEmpty] = useState(() => list.length === 0 && !isComingBack(readAt))
  // The page stays when its link is pressed again, and a company can have been saved in another tab.
  if (isEmpty && list.length > 0) setEmpty(false)
  return isEmpty ? <Nothing /> : <Filled list={list} readAt={readAt} />
}

function Filled({ list, readAt }: { list: readonly SavedCompany[]; readAt: string }) {
  const { read, retry } = useCompanyFigures()
  const ink = useInk()
  const { reducedMotion: still } = useScrollRuntime()
  const stageRef = useRef<HTMLDivElement>(null)
  const asked = useRef(false)
  useScrolled(stageRef)
  const catalogue = useMemo(() => (read.status === 'ready' ? catalogueOf(read.answer) : null), [read])
  const drawing = useMemo<Drawing | null>(() => (catalogue && ink ? { catalogue, ink, still } : null), [catalogue, ink, still])
  const askAgain = () => {
    asked.current = true
    retry()
  }
  // The button pressed is gone by now: the focus goes to the title, or back to the button when that failed too.
  useEffect(() => {
    const stage = stageRef.current
    if (!asked.current || read.status === 'loading' || !stage) return
    asked.current = false
    if (document.activeElement !== document.body) return
    const again = read.status === 'failed' ? stage.querySelector<HTMLElement>('[data-figures-failed] button:enabled') : null
    if (again) again.focus()
    else focusPart(stage, 'title')
  }, [read])
  return (
    <div ref={stageRef} className={cn(companies.stage, styles.stage, 'ph-no-capture')} data-analytics-ignore="" data-companies-stage="" data-watchlist-stage="">
      <WatchPage
        key={readAt}
        list={list}
        readAt={readAt}
        drawing={drawing}
        failed={read.status === 'failed' ? { againAt: read.againAt, onRetry: askAgain } : null}
      />
    </div>
  )
}
