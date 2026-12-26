'use client'

import { useState } from 'react'
import Link from 'next/link'
import Answered from '@/components/instruments/Answered'
import { ChoiceControl } from '@/components/instruments/Choice'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import SortTable, { type SortColumn } from '@/components/instruments/SortTable'
import styles from '@/components/instruments/country/ForeignCompanies.module.css'
import DocumentLink from '@/components/ui/DocumentLink'
import MissingValue from '@/components/ui/MissingValue'
import { everyOption } from '@/lib/choice'
import type { Answer } from '@/lib/instruments/answer'
import { amountParts, foreignNotes, NO_SHARE, rowNote, sectorsOf, type ForeignCompanies, type ForeignCompany } from '@/lib/instruments/dependence'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'

const SHARE = { kind: 'percent', part: true } as const
/** What a country is to the companies based elsewhere: the share of its sales that each counts there, the largest first, each with its bar. */
export default function ForeignCompaniesBlock({ name, page, foreign, here, waiting }: {
  name: string
  /** The address the reader is at. */
  page: string
  foreign: Promise<Answer<ForeignCompanies | null>>
  /** The same, when it was here as the page was laid out. */
  here: Answer<ForeignCompanies | null> | null
  /** The place that waits, drawn where too few companies say they sell there. */
  waiting: React.ReactNode
}) {
  return (
    <Answered answer={here ?? foreign} name="Foreign companies" ticker={name} page={page} limit="instrument" compact around={(inside) => <InPlaceOf place={waiting}>{inside}</InPlaceOf>}>
      {(came) => (came ? <Foreign came={came} /> : waiting)}
    </Answered>
  )
}

const UNKNOWN = <MissingValue variant="label" reason="Not known" />
/** `most` is the largest share of them all, so a bar is as long in every sector. */
const columnsOf = (most: number): readonly SortColumn<ForeignCompany>[] => [
  { key: 'name', label: 'Company', value: (row) => row.name, cell: (row) => { const note = rowNote(row); return <div className={styles.name}>{row.href ? <Link prefetch={false} href={row.href}>{row.name}</Link> : row.name}{note ? <small>{note}</small> : null}</div> } },
  {
    key: 'share', label: 'Share of sales', numeric: true, value: (row) => row.share, cell: (row) => (row.share === null ? <MissingValue subject={row.name} {...NO_SHARE} /> : formatInstrumentValue(row.share, SHARE)),
    drawing: ({ share }) => (share === null ? null : <span data-bar="" aria-hidden="true"><i style={{ width: `${(share / most) * 100}%` }} /></span>),
  },
  // In several currencies, so there is no order by it.
  { key: 'amount', label: 'Sales counted there', numeric: true, cell: (row) => { const [amount, more] = amountParts(row.amounts); return <span className={styles.amount}>{amount}{more ? <small>{more}</small> : null}</span> } },
  { key: 'sector', label: 'Sector', value: (row) => row.sector, cell: (row) => row.sector ?? UNKNOWN },
  { key: 'based', label: 'Based in', value: (row) => row.based, cell: (row) => row.based ?? UNKNOWN },
  { key: 'report', label: 'Year to', cell: ({ name, report }) => <DocumentLink href={report.href} of={`${report.form} of ${name}`}>{formatInstrumentDate(report.period)}</DocumentLink> },
]

function Foreign({ came }: { came: ForeignCompanies }) {
  const [asked, setAsked] = useState('All'), sectors = sectorsOf(came.rows), sector = sectors.includes(asked) ? asked : 'All'
  const rows = came.rows.filter((row) => sector === 'All' || row.sector === sector), meta = `Share of sales each company counts in the country${came.on ? `, as of ${formatInstrumentDate(came.on)}` : ''}`
  if (!came.rows.length) return <InstrumentPanel meta={meta}><p className={styles.none}>No foreign company had named the country in its sales by then.</p></InstrumentPanel>
  return (
    <InstrumentPanel meta={meta} note={foreignNotes(came).join(' ')} actions={<ChoiceControl listed label="Sector" value={sector} options={everyOption(sectors)} onChange={setAsked} />}>
      <div className={styles.list}><SortTable ariaLabel="Foreign companies" rows={rows} rowKey={(row) => row.key} columns={columnsOf(came.rows[0].share || 1)} first="share" /></div>
    </InstrumentPanel>
  )
}
