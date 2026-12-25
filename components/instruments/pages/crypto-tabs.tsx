'use client'

import DotRows from '@/components/charts/DotRows'
import EntryExitGrid from '@/components/charts/EntryExitGrid'
import Answered from '@/components/instruments/Answered'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MissingValue from '@/components/ui/MissingValue'
import type { Answer } from '@/lib/instruments/answer'
import { formatInstrumentValue } from '@/lib/instruments/format'
import type { BlockAt, CoinYears, DailyMoves } from '@/lib/instruments/markets'
import { moneyWords } from '@/lib/instruments/money-words'

const MOVE = { kind: 'percent', decimals: 2 } as const

/** Five years back, as a buyer then would ask, or the coin's first whole year. */
const OWN_YEARS = 5
export function YearsBlock({ name, page, first, years }: BlockAt & { years: Promise<Answer<CoinYears>> }) {
  const title = 'Return per year'
  return (
    <Answered answer={years} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="30rem">
      {({ grid, money, missing }) => (
        <InstrumentPanel title={title} meta={`In ${moneyWords(money)}`}>
          {grid
            ? <EntryExitGrid key={money} ariaLabel={`${name}, return per year by year bought and sold`} data={grid} ownYear={Math.max(grid.from, grid.to - OWN_YEARS)} full={100} />
            : <MissingValue variant="label" subject={title} reason={missing ? 'No rate' : 'Too new'} />}
        </InstrumentPanel>
      )}
    </Answered>
  )
}

export function MovesBlock({ name, page, first, moves }: BlockAt & { moves: Promise<Answer<DailyMoves>> }) {
  const title = 'Usual daily move'
  return (
    <Answered answer={moves} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="20rem">
      {({ rows }) => (
        <InstrumentPanel title={title} meta="In US dollars, over 3 months">
          {rows.length ? (
            <DotRows
              ariaLabel={title} unit={MOVE} zero joined rowName="Asset" endName="Now, written"
              legend={[{ look: 'measureDot', label: 'Now' }, ...(rows.some(({ before }) => before !== null) ? [{ look: 'dot' as const, label: 'Five years ago' }] : [])]}
              rows={rows.map(({ key, name: asset, now, before }) => ({
                key, label: asset, end: formatInstrumentValue(now, MOVE),
                marks: [{ key: 'now', label: 'Now', value: now, look: 'measureDot' as const }, ...(before === null ? [] : [{ key: 'before', label: 'Five years ago', value: before, look: 'dot' as const }])],
              }))}
            />
          ) : <MissingValue variant="label" subject={title} reason="Too new" />}
        </InstrumentPanel>
      )}
    </Answered>
  )
}
