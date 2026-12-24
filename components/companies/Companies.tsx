'use client'

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { useRouter } from 'next/navigation'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import RankingsUniverse from '@/components/picks/RankingsUniverse'
import LoadingPulse from '@/components/ui/LoadingPulse'
import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'
import { LEDE, LEDE_PHONE, OWN_SHARES } from '@/lib/companies/words'
import { marketLimitWait } from '@/lib/market-limit'
import { stateCopy } from '@/lib/state-copy'
import Board from './Board'
import { useInk } from './ink'
import Lead from './Lead'
import { focusPart } from './parts'
import { useCompanyFigures, type FiguresRead } from './useCompanyFigures'
import { useSize } from './useSize'
import styles from './Companies.module.css'

/**
 * The ranking the reader builds. The browser asks once for every company with its figures and
 * works out the order itself: nothing the reader chooses leaves it, so no part of the page is
 * measured (`data-analytics-ignore`) or recorded (`ph-no-capture`).
 */
export default function Companies() {
  const { read, retry } = useCompanyFigures()
  const asked = useRef(false)
  const router = useRouter()
  const ink = useInk()
  const stageRef = useRef<HTMLDivElement>(null)
  useScrolled(stageRef)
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
    const again = read.status === 'failed' ? stage.querySelector<HTMLElement>('button:enabled') : null
    if (again) again.focus()
    else focusPart(stage, 'title')
  }, [read])
  const openPage = useCallback((symbol: string) => router.push(`/stocks/${encodeURIComponent(symbol)}`), [router])
  return (
    <div ref={stageRef} className={`${styles.stage} ph-no-capture`} data-analytics-ignore="" data-companies-stage="">
      {read.status === 'ready' && ink
        ? <Board key={read.answer.version} answer={read.answer} ink={ink} onOpenPage={openPage} />
        : <Waiting read={read} onRetry={askAgain} />}
    </div>
  )
}

/** `data-scrolled` once the page left its top: from there on it passes under the site's header. */
function useScrolled(stageRef: RefObject<HTMLElement | null>) {
  const { runtime } = useScrollRuntime()
  useEffect(() => {
    const stop = runtime.subscribeScroll(({ scroll }) => stageRef.current?.toggleAttribute('data-scrolled', scroll > 0))
    return () => {
      stop()
    }
  }, [runtime, stageRef])
}

/** The page's own frame while the figures are on their way, and when they did not come. */
function Waiting({ read, onRetry }: { read: FiguresRead; onRetry: () => void }) {
  const size = useSize()
  return (
    <div className={styles.board} data-phase="blank">
      <RankingsUniverse seed="Your ranking" signals={false} fades />
      <div className={styles.page}>
        <Lead>{size === 'phone' ? LEDE_PHONE : LEDE}</Lead>
        <p className="sr-only" role="status">{read.status === 'failed' ? stateCopy('companies.failed').title : null}</p>
        <div className={styles.waiting}>
          {read.status === 'failed' ? <Failed waitMs={read.waitMs} onRetry={onRetry} /> : <LoadingPulse label="Loading companies" />}
        </div>
        <p className={styles.ownShares}>{OWN_SHARES}</p>
      </div>
    </div>
  )
}

function Failed({ waitMs, onRetry }: { waitMs: number | null; onRetry: () => void }) {
  const [waits, setWaits] = useState(waitMs !== null && waitMs > 0)
  useEffect(() => {
    if (!waits || waitMs === null) return
    const over = window.setTimeout(() => setWaits(false), waitMs)
    return () => window.clearTimeout(over)
  }, [waitMs, waits])
  const wait = waits && waitMs !== null ? marketLimitWait({ minutes: Math.max(1, Math.ceil(waitMs / 60_000)) }) : null
  return (
    <StatePrompt
      id={wait ? 'companies.failed.wait' : 'companies.failed'}
      params={wait ? { wait } : undefined}
      headingLevel="h2"
      actions={(copy) => <RetryButton onRetry={onRetry} feedback={false} disabled={wait !== null}>{copy.primary}</RetryButton>}
    />
  )
}
