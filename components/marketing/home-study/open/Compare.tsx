import Link from 'next/link'
import { formatFullDay } from '@/lib/format-date'
import { COMPARED_COMPANIES, type ComparedCompany } from './compared-companies'
import styles from './Compare.module.css'

const MEASURES = [
  { key: 'profit', label: 'Profit' },
  { key: 'debt', label: 'Debt' },
  { key: 'dividends', label: 'Dividends' },
] as const satisfies readonly { key: keyof ComparedCompany; label: string }[]

const ROWS = COMPARED_COMPANIES
  .map((company) => ({ ...company, per100: MEASURES.map(({ key }) => (company[key] / company.sales) * 100) }))
  .sort((one, other) => other.per100[0]! - one.per100[0]!)

/** Whole dollars, and cents only for an amount under one. */
const dollars = (value: number) => `$${value < 1 ? value.toFixed(2) : Math.round(value)}`

/** Real companies in the ranking board's own rows. Every bar has the same length: $100 of sales. */
export default function Compare() {
  return (
    <div className={styles.table}>
      <div className={styles.head} aria-hidden="true">
        <span>Company</span>
        {MEASURES.map(({ key, label }) => <span key={key} className={styles.measure} data-measure={key}>{label}</span>)}
        <span className={styles.filed}>Report filed</span>
      </div>
      <ol className={styles.list} aria-label="Profit, debt and dividends for every $100 of sales, by company">
        {ROWS.map((row) => (
          <li key={row.ticker}>
            <Link prefetch={false} href={`/stocks/${row.ticker}`} className={styles.row}>
              <span className={styles.name}>{row.name}</span>
              {MEASURES.map(({ key, label }, index) => {
                const value = row.per100[index]!
                return (
                  <span key={key} className={styles.measure} data-measure={key}>
                    <span className="sr-only">{label} </span>
                    <span className={styles.value}>{dollars(value)}</span>
                    <span className={styles.track} aria-hidden="true"><span style={{ width: `${value.toFixed(2)}%` }} /></span>
                  </span>
                )
              })}
              <span className={styles.filed}><span className="sr-only">Report filed </span>{formatFullDay(row.filed)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  )
}
