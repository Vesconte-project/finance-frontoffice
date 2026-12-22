'use client'

import { useLayoutEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import ResearchViewShell from '@/components/stocks/ResearchViewShell'
import {
  allStockResearchItems,
  stockResearchKeyFromPath,
} from '@/components/stocks/stock-nav-config'
import LoadingPulse from '@/components/ui/LoadingPulse'
import styles from './TickerResearchLoading.module.css'

function destination(pathname: string) {
  const item = allStockResearchItems.find(
    (candidate) => candidate.key === stockResearchKeyFromPath(pathname),
  )
  return {
    // An empty `loadingTitle` means the view has no page header of its own.
    // Read from the nav config rather than naming a route here, so a view that
    // drops its header does not have to be remembered in two places.
    title: item?.loadingTitle ?? item?.label ?? 'Research',
    // What is announced while it loads, which a view still needs even when it
    // shows no heading.
    announce: item?.label ?? 'Research',
  }
}

const endless = (animation: Animation) => animation.effect?.getTiming().iterations === Infinity

// When the last mark left the page, and where its beat was.
let left: { at: number; beat: Animation['startTime'] } | null = null
const HANDOVER_MS = 100

/**
 * The layout waits for the company, then the page for its data: two boundaries, one mark to the reader.
 * The second takes over where the first was instead of fading in again.
 */
function useOneMark() {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const mark = ref.current
    if (!mark) return
    const from = left && performance.now() - left.at < HANDOVER_MS ? left : null
    if (from) {
      for (const animation of mark.getAnimations({ subtree: true })) {
        if (!endless(animation)) animation.finish()
        else if (from.beat !== null) animation.startTime = from.beat
      }
    }
    return () => {
      left = { at: performance.now(), beat: mark.getAnimations({ subtree: true }).find(endless)?.startTime ?? null }
    }
  }, [])
  return ref
}

/**
 * What a tab shows while its route loads. `announce` is the tab's name, read aloud;
 * `title` draws a page heading and is left out by a page whose band already names it.
 *
 * Usage, in a `loading.tsx`: `<ResearchLoading announce="Overview" />`.
 */
export function ResearchLoading({ title = '', announce }: { title?: string; announce: string }) {
  const mark = useOneMark()

  const indicator = (
    <section ref={mark} className={styles.root} data-ticker-research-loading="">
      <LoadingPulse label={`Loading ${announce}`} />
    </section>
  )

  if (!title) return indicator

  return (
    <ResearchViewShell title={title} busy>
      {indicator}
    </ResearchViewShell>
  )
}

/** A company tab on its way, named from its address. */
export default function TickerResearchLoading() {
  return <ResearchLoading {...destination(usePathname())} />
}
