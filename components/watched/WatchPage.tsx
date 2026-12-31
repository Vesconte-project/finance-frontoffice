import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import RankingsUniverse from '@/components/picks/RankingsUniverse'
import FiguresFailed from '@/components/companies/FiguresFailed'
import { DrawingContext, type Drawing } from '@/components/companies/shared'
import { createSignal, useSignal } from '@/components/companies/signal'
import { useListPosition } from '@/components/companies/useListPosition'
import { useSize } from '@/components/companies/useSize'
import companies from '@/components/companies/Companies.module.css'
import LoadingPulse from '@/components/ui/LoadingPulse'
import type { FigureKey } from '@/lib/companies/contract'
import { countCompanies } from '@/lib/companies/words'
import { stateCopy } from '@/lib/state-copy'
import { cn } from '@/lib/utils'
import { isFlat } from '@/lib/watched/columns'
import { onceEach, type SavedCompany } from '@/lib/watched/order'
import { viewOf } from '@/lib/watched/view'
import { LOADING, SHOW_ONE, YOUR_COMPANIES } from '@/lib/watched/words'
import { createYears } from '@/lib/watched/years'
import { createWatchBoard } from './board'
import List from './List'
import Note from './Note'
import Nothing from './Nothing'
import Rail from './Rail'
import { ChangeFailed, Removed } from './Removal'
import { WatchContext, type WatchShared } from './shared'
import { askYear } from './watch-api'
import WatchLead, { PanelButton } from './WatchLead'
import styles from './Watchlist.module.css'

type Failure = { againAt: number | null; onRetry: () => void }

/** The page of a list that has, or had, a company in it. The list stands without its figures: while they are on their way, and when they do not come. */
export default function WatchPage({ list, readAt, drawing, failed }: {
  list: readonly SavedCompany[]
  readAt: string
  /** What the figures are drawn with, once they are here. */
  drawing: Drawing | null
  failed: Failure | null
}) {
  const [{ page, years, pointed, explained }] = useState(() => {
    const pointed = createSignal<number | null>(null)
    const explained = createSignal<FigureKey | null>(null)
    return { pointed, explained, years: createYears(askYear), page: createWatchBoard(list, readAt, pointed, explained) }
  })
  const { runtime, reducedMotion: still } = useScrollRuntime()
  const catalogue = drawing?.catalogue ?? null
  const state = useSignal(page.state)
  const size = useSize()
  const boardRef = useRef<HTMLDivElement>(null)
  const skyRef = useRef<HTMLCanvasElement>(null)
  const view = useMemo(() => viewOf(state, catalogue), [catalogue, state])
  // Without the figures nothing can be chosen among them: the list shows its names, prices and days.
  const chosen = failed ? 0 : view.figures.length
  const phase = chosen > 0 ? 'ordered' : 'blank'
  const footed = size !== 'desk' && chosen > 0 && state.panel
  const isEmpty = state.saved.length === 0
  const read = failed ? 'failed' : catalogue ? 'ready' : 'loading'
  /** Where the reader's companies stand in every cloud; the same list until a company comes or goes. */
  const placed = onceEach(view.companies).map(({ place }) => place).join()
  const places = useMemo(() => (placed ? placed.split(',').map(Number) : []), [placed])

  const shared = useMemo<WatchShared>(
    () => ({ actions: page.actions, years, pointed, explained, isHeld: page.held.isHeld, drawn: page.drawn }),
    [explained, page, pointed, years],
  )

  // Before the browser draws: what this browser keeps is on the first picture of the page.
  useLayoutEffect(() => {
    if (!boardRef.current || !skyRef.current) return
    return page.attach({
      element: boardRef.current,
      sky: skyRef.current,
      still,
      scrollTo: (top, smooth) => runtime.scrollTo(top, { smooth }),
    })
  }, [page, runtime, still])
  useLayoutEffect(() => page.meet(catalogue), [catalogue, page])
  useEffect(() => years.stop, [years])
  useEffect(() => pointed.subscribe(() => boardRef.current?.toggleAttribute('data-pointing', pointed.get() !== null)), [pointed])
  useListPosition(boardRef)

  return (
    <WatchContext value={shared}>
      <DrawingContext value={drawing}>
        <div
          ref={boardRef}
          className={cn(companies.board, styles.board)}
          data-phase={phase}
          data-many={chosen}
          data-alone={state.saved.length === 1 ? '' : undefined}
          data-flat={isFlat(size, chosen) ? '' : undefined}
          data-panel={state.panel ? '' : undefined}
          data-figures={read}
          style={{ '--many': chosen || 1 } as CSSProperties}
          onClickCapture={(event) => {
            if (page.held.admits(event)) return
            event.preventDefault()
            event.stopPropagation()
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && !event.defaultPrevented) page.actions.fold(event.target as Element)
          }}
        >
          <p className="sr-only" aria-live="polite">{state.aloud}</p>
          <p className="sr-only" role="status">{failed ? stateCopy('watchlist.figures-failed').title : null}</p>
          {isEmpty ? (
            <div className={styles.empty}>
              {state.undone?.what === 'company' ? <Removed undone={state.undone} moving={state.moving} /> : null}
              <Nothing />
            </div>
          ) : (
            <>
              {/* Reduced motion draws one still sky for each place the node stands in. */}
              <RankingsUniverse key={still ? phase : 'turning'} seed="Your ranking" signals={false} fades pulses={state.orders} />
              <div className={companies.page}>
                <WatchLead state={state} chosen={chosen} catalogue={catalogue} size={size} read={read} />
                {size === 'phone' && !failed && (chosen === 0 || state.panel) ? <PanelButton chosen={chosen} open={state.panel} /> : null}
                {failed
                  ? <div className={styles.failed} data-figures-failed=""><FiguresFailed state="watchlist.figures-failed" {...failed} /></div>
                  : drawing
                    ? <Rail view={view} state={state} size={size} places={places} />
                    : <div className={styles.waiting}>{chosen > 0 && !footed ? null : <LoadingPulse label={LOADING} />}</div>}
                <section className={styles.tree} data-list-columns="" aria-label={YOUR_COMPANIES}>
                  <List state={state} view={view} chosen={chosen} size={size} catalogue={catalogue} places={places} read={read} />
                </section>
                <Note figures={chosen} order={view.order} sources={failed ? [] : catalogue?.sources ?? null} />
              </div>
            </>
          )}
          <canvas ref={skyRef} className={companies.flight} aria-hidden="true" hidden />
          {footed ? (
            <div className={companies.foot}>
              <button type="button" className={companies.show} data-at="show" onClick={page.actions.showList}>
                {state.saved.length === 1 ? SHOW_ONE : `Show ${countCompanies(state.saved.length)}`}
              </button>
            </div>
          ) : null}
          <ChangeFailed moving={state.moving} />
        </div>
      </DrawingContext>
    </WatchContext>
  )
}
