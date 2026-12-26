'use client'

import type { ReactNode } from 'react'
import DotRows from '@/components/charts/DotRows'
import Answered from '@/components/instruments/Answered'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import type { Answer } from '@/lib/instruments/answer'
import { counted, leftOutWords, mayBeOther, whoWords, type CompaniesMoved } from '@/lib/instruments/commodity-companies'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { BlockAt } from '@/lib/instruments/markets'

const TITLE = 'Share price reaction'
const POINTS = { kind: 'points', decimals: 1 } as const
/** Rows that a wide screen opens with. */
const OPENS_WITH = 12

/** Each company in the months when the price rose a lot and in those when it fell a lot, on one scale around world shares. */
function Moved({ name, moved }: { name: string; moved: CompaniesMoved }) {
  const { move, rows, world, leftOut } = moved, least = formatInstrumentValue(move, { kind: 'percent', decimals: 0, most: 1 })
  const fell = `${name} fell ${least} or more, ${counted(moved.fell)}`, rose = `${name} rose ${least} or more, ${counted(moved.rose)}`
  return (
    <InstrumentPanel
      meta={`Points above or below ${world} in the middle month, in US dollars, ${formatInstrumentDate(moved.from)} to ${formatInstrumentDate(moved.to)}`}
      note={[`${whoWords(moved)}: those that failed are missing.`, mayBeOther(moved.industry, name), leftOutWords(leftOut)].filter(Boolean).join(' ')}
    >
      <DotRows
        ariaLabel={TITLE} unit={POINTS} signed zero joined rowName="Company" wide={OPENS_WITH} sides={['Below world shares', 'Above']}
        legend={[{ look: 'ring', label: fell }, { look: 'measureDot', label: rose }]}
        rows={rows.map((row) => ({
          key: row.key, label: row.name, href: row.href ?? undefined, basis: row.since ? `since ${formatInstrumentDate(row.since)}` : undefined, missing: row.missing ?? undefined,
          marks: row.rose === null || row.fell === null ? [] : [{ key: 'fell', label: fell, value: row.fell, look: 'ring' as const }, { key: 'rose', label: rose, value: row.rose, look: 'measureDot' as const }],
        }))}
      />
    </InstrumentPanel>
  )
}

/** The last block of its tab: one that comes late grows down from the top of its place, and moves only the line that says who published it. */
export function CompaniesMovedBlock({ moved, here, waiting, ...at }: Omit<BlockAt, 'first'> & {
  moved: Promise<Answer<CompaniesMoved | null>>
  /** The same, when it was here as the page was laid out. */
  here: Answer<CompaniesMoved | null> | null
  /** The place that waits, where there are none. */
  waiting: ReactNode
}) {
  return (
    <Answered answer={here ?? moved} ticker={at.name} {...at} name={TITLE} limit="instrument" compact around={(inside) => <InPlaceOf place={waiting}>{inside}</InPlaceOf>}>
      {(came) => (came ? <Moved name={at.name} moved={came} /> : waiting)}
    </Answered>
  )
}
