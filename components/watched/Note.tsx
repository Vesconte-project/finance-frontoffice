import { OWN_SHARES } from '@/lib/companies/words'
import type { ListOrder } from '@/lib/watched/order'
import { METHOD, ownChoice, SOURCES } from '@/lib/watched/words'
import styles from './Watchlist.module.css'

/** Under the list: whose the choice is, where the figures come from, and how the order of a ranking works. */
export default function Note({ figures, order }: { figures: number; order: ListOrder }) {
  return (
    <div className={styles.note}>
      <p>{[ownChoice(figures, order), OWN_SHARES, SOURCES].filter(Boolean).join(' ')}</p>
      {order.by === 'ranking' ? (
        <details className={styles.method}>
          <summary>How the order works</summary>
          <ol>{METHOD.map((step) => <li key={step}>{step}</li>)}</ol>
        </details>
      ) : null}
    </div>
  )
}
