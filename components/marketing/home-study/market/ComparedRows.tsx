import type { CSSProperties } from 'react'
import Link from 'next/link'
import { formatFullDay } from '@/lib/format-date'
import { COMPARED, type ComparedCompany } from './compared-companies'
import { filingUrl } from './filing'
import styles from './ComparedRows.module.css'

const MEASURES = [
  { key: 'profit', label: 'Net profit' },
  { key: 'debt', label: 'Debt' },
  { key: 'paid', label: 'Paid to shareholders' },
] as const satisfies readonly { key: keyof ComparedCompany; label: string }[]

const per100 = (company: ComparedCompany, key: (typeof MEASURES)[number]['key']) => Math.round((company[key] / company.sales) * 100)
const ROWS = [...COMPARED].sort((a, b) => b.profit / b.sales - a.profit / a.sales)

/** Eight real companies on the ranking pages' rows: three measures, each in dollars for every $100 of sales. */
export default function ComparedRows() {
  return (
    <table className={styles.table}>
      <thead>
        <tr>
          <th scope="col"><span className="sr-only">Company</span></th>
          {MEASURES.map(({ key, label }) => <th key={key} scope="col">{label}</th>)}
          <th scope="col">Annual report</th>
        </tr>
      </thead>
      <tbody>
        {ROWS.map((company) => (
          <tr key={company.ticker}>
            <th scope="row"><Link prefetch={false} href={`/stocks/${company.ticker}`}>{company.name}</Link></th>
            {MEASURES.map(({ key }) => {
              const value = per100(company, key)
              return (
                <td key={key} data-measure={key}>
                  <span className={styles.bar} style={{ '--value': value } as CSSProperties} aria-hidden="true" />
                  <span className={styles.value}>${value}</span>
                </td>
              )
            })}
            <td className={styles.report}>
              <a href={filingUrl(company.cik, company.accession)} rel="noreferrer">Filed {formatFullDay(company.filed)}</a>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
