'use client'

import Link from 'next/link'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import StatePrompt from '@/components/ui/StatePrompt'
import type { CompanyList, CompanySort } from '@/lib/instruments/country'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import styles from './Country.module.css'

const PERCENT = { kind: 'percent' } as const

/**
 * A country's companies, sorted and filtered by the page that asks for them. It draws the
 * rows it is given; how many more there are comes as a count, never as hidden rows.
 */
export default function CompanyTable({ list, sort, onSort, currency, country, showBased }: {
  list: CompanyList
  sort: CompanySort
  onSort: (sort: CompanySort) => void
  currency: string
  country: string
  /** Some of these are based elsewhere, and say where. */
  showBased: boolean
}) {
  const heads: readonly { key: CompanySort; label: string; bar?: boolean }[] = [
    { key: 'value', label: 'Market value', bar: true }, { key: 'salesHere', label: `Sales in ${country}` }, { key: 'dividendYield', label: 'Dividend yield' }, { key: 'nextResults', label: 'Next results' },
  ]
  const label = (key: CompanySort) => <span className={styles.label}>{heads.find((head) => head.key === key)!.label}</span>
  const hidden = list.total - list.rows.length
  return (
    <>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Company</th>
            <th scope="col">Sector</th>
            {heads.map((head) => (
              <th key={head.key} scope="col" className={head.bar ? undefined : styles.number} aria-sort={sort === head.key ? (head.key === 'nextResults' ? 'ascending' : 'descending') : undefined}>
                <button type="button" className={styles.sort} aria-pressed={sort === head.key} onClick={() => onSort(head.key)}>{head.label}</button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.rows.map((row) => (
            <tr key={row.key}>
              <th scope="row"><Link prefetch={false} href={row.href} className={styles.rowName}>{row.name}</Link></th>
              <td className={styles.wideCell}>{row.sector}{showBased && row.based ? ` · ${row.based}` : ''}</td>
              <td className={styles.wideCell}>
                <span className={styles.bar}><span><i style={{ display: 'block', width: `${Math.max(1, (row.value / list.largest) * 100)}%` }} /></span><span className={styles.number}>{formatInstrumentValue(row.value, { kind: 'money-compact', currency })}</span></span>
              </td>
              <td className={styles.number}>{label('salesHere')}{row.salesHere === null ? <MissingValue reason="Not disclosed" /> : formatInstrumentValue(row.salesHere, PERCENT)}</td>
              <td className={styles.number}>{label('dividendYield')}{row.dividendYield === null ? <MissingValue reason="Not reported" /> : row.dividendYield === 0 ? 'None paid' : formatInstrumentValue(row.dividendYield, PERCENT)}</td>
              <td className={`${styles.number} ${styles.wideCell}`}>{label('nextResults')}{row.nextResults === null ? <MissingValue reason="No date" /> : formatInstrumentDate(row.nextResults)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {hidden > 0 ? (
        <StatePrompt
          id="country.companies.more"
          params={{ count: hidden.toLocaleString('en-US') }}
          headingLevel="h3"
          actions={(copy) => <Link prefetch={false} href="/pricing" className={buttonClass({ variant: 'primary', size: 'sm' })}>{copy.primary}</Link>}
        />
      ) : null}
    </>
  )
}
