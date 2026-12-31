import type { RefObject } from 'react'
import type { Phase } from '@/lib/companies/choice'
import { figuresFrom } from '@/lib/companies/figures'
import type { Order } from '@/lib/companies/order'
import { METHOD, OWN_ORDER, OWN_SHARES } from '@/lib/companies/words'
import { formatFullDay } from '@/lib/format-date'
import type { BoardState } from './board'
import DotField from './DotField'
import { BarKey } from './Lead'
import { useShared } from './shared'
import type { Size } from './useSize'
import styles from './Field.module.css'

/** Beside the list: every company as a dot, whose order this is, and how it is worked out. */
export default function Aside({ board, order, phase, size, stageRef }: { board: BoardState; order: Order | null; phase: Phase; size: Size; stageRef: RefObject<HTMLElement | null> }) {
  const { catalogue } = useShared()
  return (
    <aside className={styles.aside} aria-label="Every company as a dot">
      <div className={styles.card}>
        <DotField order={order} open={board.open ? catalogue.placeOf(board.open) : null} size={size} touched={board.touched} stageRef={stageRef} />
        {order && size === 'phone' ? <span className={styles.date}>{formatFullDay(catalogue.asOf)}</span> : null}
      </div>
      <div className={styles.note}>
        <p>{phase === 'ordered' ? `${OWN_ORDER} ` : ''}{OWN_SHARES}</p>
        <Method asOf={catalogue.asOf} from={figuresFrom(catalogue.sources)} />
        {size === 'phone' && board.folded && board.choice.counted.length > 1 ? <p className={styles.barKey}><BarKey /></p> : null}
      </div>
    </aside>
  )
}

function Method({ asOf, from }: { asOf: string; from: string | null }) {
  return (
    <details className={styles.method}>
      <summary>How the order works</summary>
      <ol>{METHOD.map((step) => <li key={step}>{step}</li>)}</ol>
      <p>{[from, `Updated ${formatFullDay(asOf)}.`].filter(Boolean).join(' ')}</p>
    </details>
  )
}
