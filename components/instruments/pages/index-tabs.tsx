'use client'

import { Suspense, use, type ReactNode } from 'react'
import Link from 'next/link'
import DensityStrips from '@/components/charts/DensityStrips'
import Answered from '@/components/instruments/Answered'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import SortTable, { type SortColumn } from '@/components/instruments/SortTable'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import MissingValue from '@/components/ui/MissingValue'
import type { Answer } from '@/lib/instruments/answer'
import { changeTone, formatInstrumentChange, formatInstrumentDate } from '@/lib/instruments/format'
import type { BlockAt, StudyAnswer, WorldMarkets, WorldRow } from '@/lib/instruments/markets'
import styles from './Market.module.css'

/** What only an index of shares has. Before the answer says that this is another, the place is kept. */
export function OfShares({ study, children }: { study: StudyAnswer; children: ReactNode }) {
  return <Suspense fallback={children}><Shares study={study}>{children}</Shares></Suspense>
}
function Shares({ study, children }: { study: StudyAnswer; children: ReactNode }) {
  const came = use(study)
  return came.state === 'ready' && !came.data.shares ? null : children
}

/** Every index of shares, one table for those that count dividends and one for those that do not. The page's own row is always there; the other line of the same index is a link. */
export function WorldBlock({ name, page, first, id, line, world }: BlockAt & { id: string; /** Which line of it the address asks for. */ line: string; world: Promise<Answer<WorldMarkets>> }) {
  const title = 'World markets'
  const columns = (periods: readonly string[], own: string): SortColumn<WorldRow>[] => [
    { key: 'name', label: 'Index', value: (row) => row.name, cell: (row) => <span className={styles.market}>{row.key === own ? <strong>{row.name}</strong> : <Link prefetch={false} href={row.href}>{row.name}</Link>}{row.date ? <small>to {formatInstrumentDate(row.date)}</small> : null}</span> },
    ...periods.map((period): SortColumn<WorldRow> => ({
      key: period, label: period, numeric: true, value: (row) => row.changes[period],
      cell: (row) => { const value = row.changes[period]; return value === null ? <MissingValue reason="Not that old" /> : <span data-tone={changeTone(value, 'price')}>{formatInstrumentChange({ value, unit: 'percent' })}</span> },
    })),
  ]
  return (
    <Answered answer={world} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="48rem">
      {({ date, periods, groups }) => {
        // A line this index does not have opens the one people quote.
        const asked = `${id} ${line}`, own = groups.some(({ rows }) => rows.some(({ key }) => key === asked)) ? asked : `${id} level`
        return <InstrumentPanel meta={`Each in its own currency, to ${formatInstrumentDate(date)}`}>
          {groups.map(({ basis, rows }) => {
            const heading = basis === 'with dividends' ? 'With dividends' : 'Without dividends'
            return (
              <section key={basis} className={styles.group}>
                <h3>{heading}</h3>
                <SortTable ariaLabel={`${title}, ${basis}`} columns={columns(periods, own)} rows={rows} rowKey={(row) => row.key} first="1Y" keep={(row) => row.key === own} />
              </section>
            )
          })}
        </InstrumentPanel>
      }}
    </Answered>
  )
}

/** How many days an index stood at each level. */
export function LevelsBlock({ name, page, first, study }: BlockAt & { study: StudyAnswer }) {
  const title = 'Days at each level'
  return (
    <Answered answer={study} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="23rem">
      {({ levels }) => (
        <InstrumentPanel>
          {levels ? <DensityStrips ariaLabel={title} unit={levels.unit} value={levels.value} valueLabel={formatInstrumentDate(levels.date)} rows={levels.rows} /> : <MissingValue variant="label" subject={title} reason="Not published" />}
        </InstrumentPanel>
      )}
    </Answered>
  )
}

/** The same for one whose first answer came after the page was laid out as that of an index of shares. */
export function LateLevels(props: BlockAt & { study: StudyAnswer }) {
  return <Suspense fallback={null}><Late {...props} /></Suspense>
}
function Late(props: BlockAt & { study: StudyAnswer }) {
  const came = use(props.study)
  return came.state === 'ready' && came.data.levels ? <ResearchChapter id="levels" label="Days at each level"><LevelsBlock {...props} /></ResearchChapter> : null
}
