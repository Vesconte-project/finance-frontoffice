import { figuresFrom } from '@/lib/companies/figures'
import { OWN_SHARES } from '@/lib/companies/words'
import type { ListOrder } from '@/lib/watched/order'
import { METHOD, ownChoice } from '@/lib/watched/words'
import styles from './Watchlist.module.css'

/** For the room it takes until the answer says its own, so that nothing under the note moves. */
const USUAL = figuresFrom(['filings', 'yahoo'])

/** Under the list: whose the choice is, where the figures come from, and how the order of a ranking works. `sources`: null while the figures load. */
export default function Note({ figures, order, sources }: { figures: number; order: ListOrder; sources: readonly (string | null)[] | null }) {
  return (
    <div className={styles.note}>
      <p>
        {[ownChoice(figures, order), OWN_SHARES, sources && figuresFrom(sources)].filter(Boolean).join(' ')}
        {sources ? null : <span className={styles.room} data-room={USUAL} />}
      </p>
      {order.by === 'ranking' ? (
        <details className={styles.method}>
          <summary>How the order works</summary>
          <ol>{METHOD.map((step) => <li key={step}>{step}</li>)}</ol>
        </details>
      ) : null}
    </div>
  )
}
