'use client'

import type { CSSProperties, ReactNode } from 'react'
import Answered from '@/components/instruments/Answered'
import FundRows, { type FundFigure } from '@/components/instruments/FundRows'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MissingValue from '@/components/ui/MissingValue'
import type { Answer } from '@/lib/instruments/answer'
import { coinsWritten, filedWords, leftOutWords, noCoinsWords, unreadWords, whyNoCoins, type CoinCompanies, type CoinCompany } from '@/lib/instruments/coin-companies'
import { sizeBars } from '@/lib/instruments/coin-funds'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import bars from './CoinFunds.module.css'
import styles from './CoinCompanies.module.css'
import cells from './FundCells.module.css'

/** Rows that a wide screen opens with. */
const OPENS_WITH = 12

/** A number of a report, with its day under it. */
const figure = (label: string, of: string, written: (held: NonNullable<CoinCompany['held']>) => string): FundFigure<CoinCompany> => ({ label, width: '7.5rem', cell: ({ held, without, name }) => (held
  ? <span className={cells.two}><span>{written(held)}</span><small>{formatInstrumentDate(held.date)}</small></span>
  : <MissingValue subject={`${of} ${name}`} reason={whyNoCoins(without ?? 'unknown')} />) })

const FIGURES: readonly FundFigure<CoinCompany>[] = [
  figure('Coins held', 'Coins of', ({ coins }) => coinsWritten(coins)),
  figure('Value that day', 'Value of the coins of', ({ worth }) => formatInstrumentValue(worth.value, { kind: 'money-compact', currency: worth.currency })),
  { label: 'Report', width: '8.5rem', cell: ({ report, name }) => (
    <span className={cells.two}>
      {report.href ? <a href={report.href} target="_blank" rel="noreferrer" className={styles.report} aria-label={`${report.form} of ${name}`}>{report.form}</a> : <span>{report.form}</span>}
      <small>{filedWords(report.filedOn)}</small>
    </span>
  ) },
]

/** What its figures leave to say: why there are none, a later report that they are not of, and what they include. */
function saysOf({ held, without, report, unread }: CoinCompany): ReactNode {
  if (!without && !unread && !held?.note) return null
  return (
    <>
      {without ? <span className={styles.line}>{noCoinsWords(without, report.periodEnd)}</span> : null}
      {held?.note ? <span className={styles.line}>{held.note}</span> : null}
      {unread ? <span className={styles.line}>{unread.href ? <a href={unread.href} target="_blank" rel="noreferrer" className={styles.later}>{unreadWords(unread)}</a> : unreadWords(unread)}.</span> : null}
    </>
  )
}

/** Each company with its coins beside those of the largest. One alone has nothing to be drawn beside. */
function Companies({ title, came }: { title: string; came: CoinCompanies }) {
  const long = sizeBars(came.companies.map(({ key, held }) => ({ key, size: held && { value: held.coins } })))
  return (
    <InstrumentPanel title={title} meta="From each company’s own report" note={leftOutWords(came)}>
      <FundRows
        ariaLabel={title} of="Company" funds={came.companies.map((company) => ({ ...company, says: saysOf(company) }))} wide={OPENS_WITH}
        drawing={long ? { head: 'Coins beside the largest', of: ({ key, held }) => (held
          ? <span className={bars.track} aria-hidden="true">{held.coins ? <i data-size-bar="" style={{ '--long': `${long.get(key)}%` } as CSSProperties} /> : null}</span>
          : null) } : undefined}
        figures={FIGURES}
      />
    </InstrumentPanel>
  )
}

/** The companies that hold a coin, under the funds that do. It comes with the tab, as they do (`pages/crypto.tsx`). */
export function CoinCompaniesBlock({ name, page, companies, waiting }: {
  name: string
  /** The address the reader is at. */
  page: string
  companies: Answer<CoinCompanies | null>
  /** The place that waits, where there are none. */
  waiting: ReactNode
}) {
  const title = `${name} companies`
  return (
    <Answered answer={companies} name={title} ticker={name} page={page} limit="instrument" compact around={(inside) => <InPlaceOf place={waiting}>{inside}</InPlaceOf>}>
      {(came) => (came ? <Companies title={title} came={came} /> : waiting)}
    </Answered>
  )
}
