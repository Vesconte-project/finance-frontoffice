'use client'

import { use, useState, Suspense } from 'react'
import Link from 'next/link'
import Answered from '@/components/instruments/Answered'
import { ChoiceControl } from '@/components/instruments/Choice'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import SortTable, { type SortColumn } from '@/components/instruments/SortTable'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import DocumentLink from '@/components/ui/DocumentLink'
import MissingValue from '@/components/ui/MissingValue'
import { everyOption } from '@/lib/choice'
import type { Answer } from '@/lib/instruments/answer'
import { amountParts, listNotes, LISTS, NO_SHARE, rowNote, sectorsOf, type NamedKind, type NamingCompanies, type NamingCompany } from '@/lib/instruments/dependence'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import styles from './Companies.module.css'

const SHARE = { kind: 'percent', part: true } as const
type Companies = Answer<NamingCompanies | null>
type Asked = {
  answer: Promise<Companies>
  /** The same, when it was here as the page was laid out. */
  here: Companies | null
}
type At = Asked & {
  name: string
  /** The address the reader is at. */
  page: string
  /** The place that waits, drawn where too few companies say so. */
  waiting: React.ReactNode
}

/** What a country is to the companies based elsewhere: the share of its sales that each counts there, the largest first, each with its bar. */
export function ForeignCompaniesBlock({ name, page, answer, here, waiting }: At) {
  return (
    <Answered answer={here ?? answer} name="Foreign companies" ticker={name} page={page} limit="instrument" compact around={(inside) => <InPlaceOf place={waiting}>{inside}</InPlaceOf>}>
      {(came) => (came ? <CompanyList came={came} label="Foreign companies" /> : waiting)}
    </Answered>
  )
}

/**
 * The companies that sell a commodity, first on its tab. An answer that is on its way is given a room, and keeps it whatever it
 * brings, so that nothing under it moves until the reader asks for all the rows.
 */
export function SellersBlock({ name, page, answer, here, waiting }: At) {
  const title = `${name} sellers`, inRoom = (inside: React.ReactNode) => <div className={styles.room} data-kept={!here || undefined}>{inside}</div>
  return (
    <Answered answer={here ?? answer} name={title} ticker={name} page={page} limit="instrument" minHeight="var(--notice)" around={inRoom}>
      {(came) => inRoom(came ? <CompanyList came={came} label={title} title={title} wide={10} phone={5} /> : waiting)}
    </Answered>
  )
}

type Debt = Asked & { /** What the currency is called: "euros". */ money?: string }
/** What companies owe in a currency, last on its tab and not announced while it is read: for most currencies too few say so, and it is never there. */
export function DebtChapter(props: Debt) {
  return <Suspense fallback={null}><Debt {...props} /></Suspense>
}
function Debt({ answer, here, money }: Debt) {
  // One that failed may be of a currency without the chapter, so nothing is said to be missing.
  const came = here ?? use(answer), label = money ? `Company debt in ${money}` : 'Company debt'
  return came.state === 'ready' && came.data ? <ResearchChapter id="debt" label={label}><CompanyList came={came.data} label={label} money={money} /></ResearchChapter> : null
}

const UNKNOWN = <MissingValue variant="label" reason="Not known" />
/** `most` is the largest share of them all, so a bar is as long in every sector. */
const columnsOf = ({ share, amount }: (typeof LISTS)[NamedKind], most: number): readonly SortColumn<NamingCompany>[] => [
  { key: 'name', label: 'Company', value: (row) => row.name, cell: (row) => { const note = rowNote(row); return <div className={styles.name}>{row.href ? <Link prefetch={false} href={row.href}>{row.name}</Link> : row.name}{note ? <small>{note}</small> : null}</div> } },
  {
    key: 'share', label: share, numeric: true, value: (row) => row.share, cell: (row) => (row.share === null ? <MissingValue subject={row.name} {...NO_SHARE} /> : formatInstrumentValue(row.share, SHARE)),
    drawing: ({ share }) => (share === null ? null : <span data-bar="" aria-hidden="true"><i style={{ width: `${(share / most) * 100}%` }} /></span>),
  },
  // In several currencies, so there is no order by it.
  { key: 'amount', label: amount, numeric: true, cell: (row) => { const [first, more] = amountParts(row.amounts); return <span className={styles.amount}>{first}{more ? <small>{more}</small> : null}</span> } },
  { key: 'sector', label: 'Sector', value: (row) => row.sector, cell: (row) => row.sector ?? UNKNOWN },
  { key: 'based', label: 'Based in', value: (row) => row.based, cell: (row) => row.based ?? UNKNOWN },
  { key: 'report', label: 'Year to', cell: ({ name, report }) => <DocumentLink href={report.href} of={`${report.form} of ${name}`}>{formatInstrumentDate(report.period)}</DocumentLink> },
]

/** Companies by the share that each has of a country, a commodity or a currency. `LISTS` has the words of each. */
function CompanyList({ came, label, title, money, ...open }: { came: NamingCompanies; /** What a screen reader calls the table. */ label: string; /** For one that stands in no chapter. */ title?: string; money?: string; /** How many rows it opens with. */ wide?: number; phone?: number }) {
  const [asked, setAsked] = useState('All'), sectors = sectorsOf(came.rows), sector = sectors.includes(asked) ? asked : 'All', words = LISTS[came.by]
  const rows = came.rows.filter((row) => sector === 'All' || row.sector === sector), meta = `${words.says}${came.on ? `, as of ${formatInstrumentDate(came.on)}` : ''}`
  if (!came.rows.length) return <InstrumentPanel title={title} meta={meta}><p className={styles.none}>{words.none}</p></InstrumentPanel>
  return (
    <InstrumentPanel title={title} meta={meta} note={listNotes(came, money).join(' ')} actions={<ChoiceControl listed label="Sector" value={sector} options={everyOption(sectors)} onChange={setAsked} />}>
      <div className={styles.list}><SortTable ariaLabel={label} rows={rows} rowKey={(row) => row.key} columns={columnsOf(words, came.rows[0].share || 1)} first="share" {...open} /></div>
    </InstrumentPanel>
  )
}
