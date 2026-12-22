'use client'

import Link from 'next/link'
import { formatFullDay } from '@/lib/format-date'
import type { FiledYear } from '../apple-accounts'
import { pointed, useAccountsReading } from './AccountsReading'
import { LINES, YEARS, amountOf, money, percent, printed, shareOf, type LineKey } from './accounts'
import story from './Story.module.css'
import styles from './OneFiling.module.css'

type Filed = 'sales' | 'costOfSales' | 'grossProfit' | 'research' | 'selling' | 'operatingIncome' | 'otherIncome' | 'incomeTax' | 'netIncome'

/** The statement in the filing's own order. `line` is the record's line a figure belongs to; `rule` is printed over a subtotal. */
const STATEMENT: readonly { key: Filed; name: string; line?: LineKey; rule?: true }[] = [
  { key: 'sales', name: 'Net sales' },
  { key: 'costOfSales', name: 'Cost of sales', line: 'cost' },
  { key: 'grossProfit', name: 'Gross margin', rule: true },
  { key: 'research', name: 'Research and development', line: 'research' },
  { key: 'selling', name: 'Selling, general and admin', line: 'selling' },
  { key: 'operatingIncome', name: 'Operating income', rule: true },
  { key: 'otherIncome', name: 'Other income, net' },
  { key: 'incomeTax', name: 'Provision for taxes', line: 'tax' },
  { key: 'netIncome', name: 'Net income', line: 'net', rule: true },
]

const SPOKEN: Record<LineKey, string> = { cost: 'cost of sales', research: 'research expense', selling: 'selling and admin', tax: 'tax provision', net: 'net income' }

/** The line being read in the record, where the filing prints it. Choosing it here moves the record too. */
export default function OneFiling() {
  const { shown, line, near, setLine, setNear } = useAccountsReading()
  const year: FiledYear = YEARS[shown]
  const row = STATEMENT.find((item) => item.line === line)!

  return (
    <section className={story.story} aria-labelledby="b-filing" data-b-story="filing">
      <header className={story.head}>
        <h2 id="b-filing" className={story.title}>One figure, one filing</h2>
        <p className={story.lead}><strong>{printed(year[row.key])}</strong><span>Apple’s {SPOKEN[line]}, fiscal {year.fiscalYear}</span></p>
      </header>
      <div className={styles.record}>
        <p className={styles.printed}><span>Year ended {formatFullDay(year.periodEnd)}</span><span>USD millions</span></p>
        <ol className={styles.statement} aria-label={`Apple, statement of operations, fiscal ${year.fiscalYear}`}>
          {STATEMENT.map((item) => {
            const figure = <><span>{item.name}</span><strong>{printed(year[item.key])}</strong></>
            const key = item.line
            return (
              <li key={item.key} data-rule={item.rule}>
                {key ? (
                  <button
                    type="button"
                    className={styles.row}
                    data-role={LINES.find((entry) => entry.key === key)!.role}
                    data-near={key === near || undefined}
                    aria-pressed={key === line}
                    onClick={() => setLine(key)}
                    onPointerMove={(event) => pointed(event) && setNear(key)}
                    onPointerLeave={() => setNear(null)}
                  >
                    {figure}
                  </button>
                ) : <span className={styles.row}>{figure}</span>}
              </li>
            )
          })}
        </ol>
        <p className={styles.shown}><span>Shown as</span><span>{money(amountOf(year, line))}, {line === 'tax' ? 'net of other income' : `${percent(shareOf(year, line))} of sales`}</span></p>
      </div>
      <footer className={story.foot}>
        <Link prefetch={false} href="/product#methodology" className={story.open}>Read the method</Link>
      </footer>
    </section>
  )
}
