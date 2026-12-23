import Link from 'next/link'
import { KEPT_COMPANIES } from './companies-kept'
import styles from './KeptBoard.module.css'

const billions = (millions: number) => `$${millions < 10_000 ? (millions / 1000).toFixed(1) : Math.round(millions / 1000)}B`

const ROWS = KEPT_COMPANIES
  .map((company) => ({ ...company, kept: (company.profit / company.sales) * 100 }))
  .sort((one, other) => other.kept - one.kept)

/** Real companies on one measure, in the ranking board's own rows: each bar is $100 of sales. */
export default function KeptBoard() {
  return (
    <div className={styles.board}>
      <div className={styles.head} aria-hidden="true">
        <span>Company</span>
        <span className={styles.number}>Left</span>
        <span className={styles.number}>Costs and tax</span>
        <span className={styles.number}>Sales</span>
        <span className={styles.number}>Profit</span>
      </div>
      <ol className={styles.list} aria-label="What is left of every $100 in sales, by company">
        {ROWS.map((row) => (
          <li key={row.ticker} data-subject={row.ticker === 'AAPL' || undefined}>
            <Link prefetch={false} href={`/stocks/${row.ticker}`} className={styles.row}>
              <span className={styles.name}>{row.name} <span>{row.ticker}</span></span>
              <strong className={styles.kept}>${Math.round(row.kept)}</strong>
              <span className={styles.bar} aria-hidden="true"><span style={{ width: `${row.kept.toFixed(2)}%` }} /></span>
              <span className={styles.sales}><span className="sr-only">Sales </span>{billions(row.sales)}</span>
              <span className={styles.profit}><span className="sr-only">Profit </span>{billions(row.profit)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  )
}
