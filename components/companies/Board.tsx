import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import RankingsUniverse from '@/components/picks/RankingsUniverse'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { catalogueOf } from '@/lib/companies/catalogue'
import { phaseOf } from '@/lib/companies/choice'
import type { CompanyFigures, FigureKey } from '@/lib/companies/contract'
import { countCompanies } from '@/lib/companies/words'
import { answerRankingPicks } from '@/lib/ranking-pick'
import Aside from './Aside'
import { createBoard } from './board'
import { createCompanyCards } from './company-cards'
import CompanyList from './CompanyList'
import type { Ink } from './ink'
import { BoardLead } from './Lead'
import ListHeading from './ListHeading'
import Rail from './Rail'
import { SharedContext, type Shared } from './shared'
import { createSignal, useSignal } from './signal'
import { useListPosition } from './useListPosition'
import { useSize } from './useSize'
import styles from './Companies.module.css'

/** The page once the figures are here. */
export default function Board({ answer, ink, onOpenPage }: { answer: CompanyFigures; ink: Ink; onOpenPage: (symbol: string) => void }) {
  const [{ catalogue, page, cards, pointed, explained }] = useState(() => {
    const catalogue = catalogueOf(answer)
    const pointed = createSignal<number | null>(null)
    const explained = createSignal<FigureKey | null>(null)
    return { catalogue, pointed, explained, page: createBoard(catalogue, pointed, explained), cards: createCompanyCards() }
  })
  const { runtime, reducedMotion: still } = useScrollRuntime()
  const board = useSignal(page.state)
  const size = useSize()
  const stageRef = useRef<HTMLDivElement>(null)
  const skyRef = useRef<HTMLCanvasElement>(null)
  const { choice } = board
  const phase = phaseOf(choice)
  const order = catalogue.orderFor(choice)
  const footed = size !== 'desk' && phase === 'ordered' && !board.folded && order !== null && order.rows.length > 0

  const shared = useMemo<Shared>(
    () => ({ catalogue, cards, ink, still, pointed, explained, actions: page.actions, drawn: page.drawn, isHeld: page.held.isHeld }),
    [cards, catalogue, explained, ink, page, pointed, still],
  )

  // Before the browser draws, and while the list is still there on the way out: the board keeps the place in it.
  useLayoutEffect(() => {
    if (!stageRef.current || !skyRef.current) return
    return page.attach({
      element: stageRef.current,
      sky: skyRef.current,
      still,
      scrollTo: (top, smooth) => runtime.scrollTo(top, { smooth }),
    })
  }, [page, runtime, still])

  // The site's search finds a company in this list; one that is not here opens its page, as elsewhere.
  useEffect(() => answerRankingPicks((symbol) => {
    const company = catalogue.find(symbol)
    if (company) page.actions.findCompany(company.symbol)
    else onOpenPage(symbol)
  }), [catalogue, onOpenPage, page])

  useListPosition(stageRef)

  return (
    <SharedContext value={shared}>
      <div
        ref={stageRef}
        className={styles.board}
        data-phase={phase}
        data-many={choice.chosen.length}
        data-folded={board.folded ? '' : undefined}
        data-footed={footed ? '' : undefined}
        style={{ '--many': choice.chosen.length } as React.CSSProperties}
        onClickCapture={(event) => {
          if (page.held.admits(event)) return
          event.preventDefault()
          event.stopPropagation()
        }}
      >
        {/* Reduced motion draws one still sky for each place the node stands in. */}
        <RankingsUniverse key={still ? phase : 'turning'} seed="Your ranking" signals={false} fades pulses={board.orders} />
        <div className={styles.page}>
          <BoardLead board={board} order={order} phase={phase} size={size} />
          <p className="sr-only" aria-live="polite">{board.aloud}</p>
          {board.folded && size !== 'desk' ? null : <Rail choice={choice} phase={phase} size={size} first={!board.touched} />}
          <div className={styles.columns} data-list-columns="">
            <Aside board={board} order={order} phase={phase} size={size} stageRef={stageRef} />
            <section className={styles.main} aria-label="Companies">
              <ListHeading choice={choice} order={order} phase={phase} size={size} orders={board.orders} />
              <CompanyList choice={choice} phase={phase} order={order} open={board.open} grows={board.grows} moving={page.moving} />
            </section>
          </div>
        </div>
        <canvas ref={skyRef} className={styles.flight} aria-hidden="true" hidden />
        {footed ? (
          <div className={styles.foot}>
            <button type="button" className={styles.show} data-at="show" onClick={page.actions.showList}>Show {countCompanies(order.rows.length)}</button>
          </div>
        ) : null}
      </div>
    </SharedContext>
  )
}
