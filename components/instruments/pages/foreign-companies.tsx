'use client'

import { useState } from 'react'
import Link from 'next/link'
import Answered from '@/components/instruments/Answered'
import { ChoiceControl } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import SortTable, { type SortColumn } from '@/components/instruments/SortTable'
import styles from '@/components/instruments/country/ForeignCompanies.module.css'
import { InRoom } from '@/components/instruments/pages/events'
import DocumentLink from '@/components/ui/DocumentLink'
import MissingValue from '@/components/ui/MissingValue'
import { everyOption } from '@/lib/choice'
import type { Answer } from '@/lib/instruments/answer'
import { amountParts, commonYear, foreignNotes, inCountry, NO_SHARE, sectorsOf, yearIfOther, type ForeignCompanies, type ForeignCompany } from '@/lib/instruments/dependence'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'

const SHARE = { kind: 'percent', part: true } as const
/** As many bars as a phone draws without a button. */
const LEADING = 7
/** As tall as a long list opens. The wide one is in the stylesheet: it depends on whether the table has columns. */
const ROOM = { phone: '100rem', wide: 'var(--opened)' }

/** What a country is to the companies based elsewhere: the share of their sales that each says it makes there, the largest first. */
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
  const inRoom = (inside: React.ReactNode) => <div className={styles.block}><InRoom room={ROOM} kept={!here}>{inside}</InRoom></div>
  return (
    <Answered answer={here ?? foreign} name="Foreign companies" ticker={name} page={page} limit="instrument" minHeight="calc(var(--notice) - 4rem)" around={inRoom}>
      {(came) => inRoom(came ? <Foreign came={came} country={name} /> : waiting)}
    </Answered>
  )
}

const UNKNOWN = <MissingValue variant="label" reason="Not known" />
const columnsOf = (country: string): readonly SortColumn<ForeignCompany>[] => [
  { key: 'name', label: 'Company', value: (row) => row.name, cell: (row) => <div className={styles.name}>{row.href ? <Link prefetch={false} href={row.href}>{row.name}</Link> : row.name}{row.note ? <small>{row.note}</small> : null}</div> },
  { key: 'share', label: 'Share of sales', numeric: true, value: (row) => row.share, cell: (row) => (row.share === null ? <MissingValue subject={row.name} {...NO_SHARE} /> : formatInstrumentValue(row.share, SHARE)) },
  // In several currencies, so there is no order by it.
  { key: 'amount', label: `Sales ${inCountry(country)}`, numeric: true, cell: (row) => { const [amount, more] = amountParts(row.amounts); return <span className={styles.amount}>{amount}{more ? <small>{more}</small> : null}</span> } },
  { key: 'sector', label: 'Sector', value: (row) => row.sector, cell: (row) => row.sector ?? UNKNOWN },
  { key: 'based', label: 'Based in', value: (row) => row.based, cell: (row) => row.based ?? UNKNOWN },
  { key: 'report', label: 'Year to', cell: ({ name, report }) => <DocumentLink href={report.href} of={`${report.form} of ${name}`}>{formatInstrumentDate(report.period)}</DocumentLink> },
]

function Foreign({ came, country }: { came: ForeignCompanies; country: string }) {
  const [asked, setAsked] = useState('All'), sectors = sectorsOf(came.rows), sector = sectors.includes(asked) ? asked : 'All'
  const rows = came.rows.filter((row) => sector === 'All' || row.sector === sector), leading = rows.filter(({ share }) => share !== null).slice(0, LEADING), year = commonYear(came.rows)
  const share = `Share of sales made ${inCountry(country)}`, meta = `${share}${came.on ? `, as of ${formatInstrumentDate(came.on)}` : ''}`
  if (!came.rows.length) return <InstrumentPanel meta={meta}><p className={styles.none}>No foreign company had named {country} in its sales by then.</p></InstrumentPanel>
  return (
    <InstrumentPanel meta={meta} note={foreignNotes(came).join(' ')} actions={<ChoiceControl listed label="Sector" value={sector} options={everyOption(sectors)} onChange={setAsked} />}>
      {leading.length ? (
        <RankedBars
          even ariaLabel={share} unit={SHARE} max={came.rows[0].share ?? undefined}
          rows={leading.map((row) => ({ key: row.key, name: row.name, href: row.href ?? undefined, value: row.share, basis: [row.based, row.sector, row.note, yearIfOther(row.report, year)].filter(Boolean).join(' · ') }))}
        />
      ) : null}
      <div className={styles.list}><SortTable ariaLabel="Foreign companies" rows={rows} rowKey={(row) => row.key} columns={columnsOf(country)} first="share" phone={5} /></div>
    </InstrumentPanel>
  )
}
