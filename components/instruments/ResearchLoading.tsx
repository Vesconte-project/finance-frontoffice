'use client'

import { useLayoutEffect, useRef } from 'react'
import LoadingPulse from '@/components/ui/LoadingPulse'
import styles from './ResearchLoading.module.css'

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
 * What a tab shows while its route loads. `announce` is the tab's name, read aloud: no heading is drawn, because the band and the
 * tab row name the page. Usage: through `InstrumentLoading`.
 */
export default function ResearchLoading({ announce }: { announce: string }) {
  const mark = useOneMark()
  return (
    <section ref={mark} className={styles.root} data-ticker-research-loading="">
      <LoadingPulse label={`Loading ${announce}`} />
    </section>
  )
}
