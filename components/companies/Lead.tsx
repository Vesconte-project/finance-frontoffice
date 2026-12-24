import type { ReactNode } from 'react'
import { isComplete, type Phase } from '@/lib/companies/choice'
import { figureSentence } from '@/lib/companies/figures'
import { sameRanking } from '@/lib/companies/keep'
import type { Order } from '@/lib/companies/order'
import { BAR_KEY, countCompanies, ledeOf, TITLE, TITLE_ORDERED } from '@/lib/companies/words'
import { formatFullDay } from '@/lib/format-date'
import type { BoardState } from './board'
import { useShared } from './shared'
import { useSignal } from './signal'
import type { Size } from './useSize'
import styles from './Companies.module.css'

/** The page's own node, its name and a line beside it. */
export default function Lead({ title = TITLE, beside, tools, children }: { title?: string; beside?: ReactNode; tools?: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.lead}>
      <span className={styles.node} aria-hidden="true" data-rankings-anchor="" />
      <span className={styles.band} aria-hidden="true" data-rankings-band="" />
      <h1 tabIndex={-1} data-at="title">{title}</h1>
      {beside}
      <p className={styles.lede}>{children}</p>
      {tools}
    </div>
  )
}

export function BarKey() {
  return (
    <span className={styles.barKey}>
      <span aria-hidden="true"><i /></span>
      {BAR_KEY}
    </span>
  )
}

export function BoardLead({ board, order, phase, size }: { board: BoardState; order: Order | null; phase: Phase; size: Size }) {
  return (
    <Lead title={phase === 'ordered' ? TITLE_ORDERED : TITLE} tools={<Tools board={board} phase={phase} size={size} />}>
      <Lede board={board} order={order} phase={phase} size={size} />
    </Lead>
  )
}

function Lede({ board: { choice, folded, notice }, order, phase, size }: { board: BoardState; order: Order | null; phase: Phase; size: Size }) {
  const { catalogue, explained, actions } = useShared()
  const figure = useSignal(explained)
  if (notice) return notice
  if (figure && phase === 'ordered' && size === 'desk') return figureSentence(figure)
  if (order && size === 'phone' && folded) {
    return (
      <>
        <b>{countCompanies(order.rows.length)}</b>
        {order.missing.length > 0 ? <> · <MissingLink count={order.missing.length} onGo={actions.toMissing} /></> : null}
      </>
    )
  }
  const words = ledeOf({ phase, size, folded, chosen: choice.chosen.length, counted: choice.counted.length, offered: catalogue.keys.length })
  return words === BAR_KEY ? <BarKey /> : words
}

/** From the count to the companies without a position, which are far down the page. */
export function MissingLink({ count, onGo }: { count: number; onGo: () => void }) {
  return (
    <a
      className={styles.missingLink}
      href="#missing"
      onClick={(event) => {
        event.preventDefault()
        onGo()
      }}
    >
      {count} missing a figure
    </a>
  )
}

function Tools({ board, phase, size }: { board: BoardState; phase: Phase; size: Size }) {
  const { catalogue, actions } = useShared()
  const { choice, folded, kept, undone } = board
  const ordered = phase === 'ordered'
  const reading = ordered && folded && size !== 'desk'
  const saved = kept !== null && isComplete(choice) && sameRanking(choice.chosen, kept)
  const replace = size === 'phone' ? 'Replace' : 'Replace saved'
  const save = saved ? 'Saved' : kept ? replace : 'Save'
  const saveTool = (
    <button
      type="button"
      className={reading ? styles.tool : styles.mainTool}
      aria-disabled={!isComplete(choice) || undefined}
      aria-label={save === 'Replace' ? 'Replace saved' : undefined}
      data-widest={kept ? replace : undefined}
      onClick={actions.save}
    >
      {save}
    </button>
  )
  return (
    <div className={styles.tools}>
      {choice.chosen.length > 0 ? (
        <>
          {reading ? null : <button type="button" className={styles.tool} onClick={actions.clear}>Clear</button>}
          {ordered ? saveTool : null}
          {reading ? <button type="button" className={styles.mainTool} onClick={actions.editFigures}>Edit</button> : null}
        </>
      ) : (
        <>
          {undone ? (
            <button type="button" className={kept ? styles.tool : styles.mainTool} data-at="undo" data-once="" onClick={actions.undo}>Undo</button>
          ) : kept ? (
            <button type="button" className={styles.tool} onClick={actions.deleteSaved}>Delete saved</button>
          ) : null}
          {kept ? <button type="button" className={styles.mainTool} onClick={actions.openSaved}>Open saved</button> : null}
        </>
      )}
      <span className={styles.date}>{formatFullDay(catalogue.asOf)}</span>
    </div>
  )
}
