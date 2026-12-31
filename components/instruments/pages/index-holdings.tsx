'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import Answered from '@/components/instruments/Answered'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import Placed, { type PlacedAt } from '@/components/instruments/Placed'
import SortTable from '@/components/instruments/SortTable'
import AllHoldings from '@/components/instruments/fund/AllHoldings'
import ConcentrationLines from '@/components/instruments/fund/ConcentrationLines'
import HoldingsMap from '@/components/instruments/fund/HoldingsMap'
import ListNote, { FundLink, HeldBy, leftOut, NotOfficial, Unsaid } from '@/components/instruments/fund/ListNote'
import PastHoldings from '@/components/instruments/fund/PastHoldings'
import { LeadStat } from '@/components/stocks/research/ResearchChapter'
import MissingValue from '@/components/ui/MissingValue'
import type { Answer } from '@/lib/instruments/answer'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { FundHoldings, FundMap, FundThrough, ListChanges, ListedShare } from '@/lib/instruments/fund'
import styles from './IndexHoldings.module.css'

/**
 * What an index has in place of its own members, which nobody publishes for free: the list of a fund that follows it, in the
 * drawings of the page of a fund. Every block says at its head whose list it is and of which day, and each tab says once
 * that it is not the official one. Without a list each block waits (`waiting`).
 */
type At<Came> = { name: string; page: string; first?: Promise<Answer<unknown>>; answer: Answer<Came | null>; waiting: ReactNode }

const WEIGHT = { kind: 'percent', decimals: 2, part: true } as const

export function SizeBlock(at: PlacedAt<FundMap>) {
  return <Placed {...at} title="Fund holdings by size" room={<div className={styles.mapRoom} />}>{(map) => <HoldingsMap map={map} />}</Placed>
}

/** One that is drawn with its tab, which waits for its answer. */
function Here<Came>({ title, answer, waiting, name, page, first, children }: At<Came> & { title: string; children: (came: Came) => ReactNode }) {
  return <Answered answer={answer} name={title} ticker={name} page={page} first={first} limit="instrument">{(came) => (came ? children(came) : waiting)}</Answered>
}

/** What the day of the list is among those of a block. A later one whose filing does not say what is a share leaves it the last that is drawn, and not the latest. */
const daysOf = ({ list, only, unsaid }: Pick<FundThrough, 'list' | 'only' | 'unsaid'>) => (only ? undefined : unsaid?.some((day) => day > list!.date) ? 'to' : 'latest')

export function PastBlock(at: At<FundThrough>) {
  const title = 'Fund holdings over time'
  return (
    <Here {...at} title={title}>
      {({ past, list, only, unsaid }) => (list?.through && (past || list.through.unsaid) ? (
        <InstrumentPanel title={title} meta={<HeldBy list={list} days={list.through.unsaid ? undefined : daysOf({ list, only, unsaid })} />} note={<><NotOfficial {...list.through} /><ListNote list={list} />{unsaid ? ` ${leftOut(unsaid)}` : null}</>}>
          {past ? <PastHoldings groupings={past} ariaLabel={`Largest shares held by ${list.through.code}`} /> : <Unsaid date={list.date} />}
        </InstrumentPanel>
      ) : at.waiting)}
    </Here>
  )
}

/** Nothing for a fund of ten shares or fewer: all of them are its largest. */
export function ConcentrationBlock(at: At<FundThrough>) {
  return (
    <Here {...at} title="Fund concentration">
      {({ concentration, list, only, unsaid }) => (concentration && list?.through ? (
        <InstrumentPanel meta={<HeldBy list={list} days={daysOf({ list, only, unsaid })} />} note={[concentration.actsLike === null ? null : `As spread as ${concentration.actsLike.toLocaleString('en-US')} equal shares${unsaid ? '.' : ''}`, unsaid ? leftOut(unsaid) : null].filter(Boolean).join(' ') || undefined}>
          <LeadStat value={formatInstrumentValue(concentration.lead.share, concentration.lead.unit)} context={concentration.lead.words} />
          <ConcentrationLines series={concentration.series} lead={concentration.lead} ariaLabel={`Weight of the largest shares held by ${list.through.code}`} />
        </InstrumentPanel>
      ) : list?.through?.unsaid ? <InstrumentPanel meta={<HeldBy list={list} />}><Unsaid date={list.date} /></InstrumentPanel> : null)}
    </Here>
  )
}

export function AllBlock({ alone, ...at }: At<FundHoldings> & { /** The block that says it for the tab did not come. */ alone: boolean }) {
  return (
    <Here {...at} title="All fund holdings">
      {({ list, table, itemName }) => (
        <InstrumentPanel meta={<HeldBy list={list} />} note={<>{alone && list.through ? <NotOfficial {...list.through} /> : null}<ListNote list={list} contracts /></>}>
          {list.through?.unsaid ? <Unsaid date={list.date} /> : <AllHoldings key={table.reference} table={table} itemName={itemName} page={at.page} ariaLabel={`All shares held by ${list.through?.code}`} counted={{ what: 'shares', whole: 'the fund' }} />}
        </InstrumentPanel>
      )}
    </Here>
  )
}

export function ChangesBlock(at: PlacedAt<ListChanges>) {
  const title = 'Fund holding changes'
  return (
    <Placed {...at} title={title} room={<div className={styles.changesRoom} />}>
      {({ list, from, entered, gone, unsaid }) => {
        const { code, href } = list.through!
        if (unsaid) return <InstrumentPanel meta={<HeldBy list={list} />}><Unsaid date={unsaid} /></InstrumentPanel>
        if (from === null) return <InstrumentPanel meta={<HeldBy list={list} />}><MissingValue variant="label" subject={title} reason="Only one list so far" /></InstrumentPanel>
        return (
          <InstrumentPanel
            meta={<>Lists of {href ? <FundLink code={code} href={href} /> : code} on {[from, list.date].map((date, index) => <span key={date}>{index ? ' and ' : ''}<time dateTime={date}>{formatInstrumentDate(date)}</time></span>)}{list.old ? ', more than 12 months ago' : null}</>}
            note="Only what differs between the two lists is known, not the day or the reason. A share with a new code can be on both sides."
          >
            <div className={styles.sides}>
              <Side title="New in the list" code={code} date={list.date} rows={entered} />
              <Side title="Gone from the list" code={code} date={from} rows={gone} />
            </div>
          </InstrumentPanel>
        )
      }}
    </Placed>
  )
}

function Side({ title, code, date, rows }: { title: string; code: string; /** The day of the list that has them. */ date: string; rows: readonly ListedShare[] }) {
  const on = formatInstrumentDate(date)
  return (
    <section>
      <h3>{title}</h3>
      {rows.length ? (
        <SortTable
          ariaLabel={`${title} of ${code}`} rows={rows} rowKey={(row) => row.key} first="weight" wide={8} phone={5}
          columns={[
            { key: 'name', label: 'Share', value: (row) => row.name, cell: (row) => (row.href ? <Link prefetch={false} href={row.href}>{row.name}</Link> : row.name) },
            { key: 'weight', label: `Weight, ${on}`, numeric: true, value: (row) => row.weight, cell: (row) => formatInstrumentValue(row.weight, WEIGHT) },
          ]}
        />
      ) : <p>None</p>}
    </section>
  )
}
