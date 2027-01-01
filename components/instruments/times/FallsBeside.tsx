import type { CSSProperties } from 'react'
import ShowAll from '@/components/instruments/ShowAll'
import MissingValue from '@/components/ui/MissingValue'
import { formatInstrumentValue } from '@/lib/instruments/format'
import { lateRows } from '@/lib/instruments/rows'
import { fallDates, fallName, fallsBefore, linesOf, ownBack, ownChange, ownNone, NOT_YET, sharesName, sideOf, wholeOf, type FallList, type TimesFalls } from '@/lib/instruments/times'
import styles from './Times.module.css'

/** One bar from the line of zero. `zero`: where that line is, in a column whose bars go to both sides of it. */
const across = (value: number, most: number, zero?: number) => { const long = Math.abs(value) / most; return { '--from': zero === undefined ? '0%' : value < 0 ? zero - long : zero, '--long': long } as CSSProperties }

/**
 * Each fall of shares, and what the instrument did from the same high day to the same low day: two bars from one line on one
 * scale, and when it was back at its price before. Where one of its own is a rise, they go to both sides of a line of zero.
 * A figure in points has a scale and a colour of its own: a rise is no gain.
 * What it did not live through is one row that says since when it has a price. A phone opens on five rows.
 *
 * Usage: `<FallsBeside falls={falls} list={falls.list} name="Bitcoin" />`
 */
export default function FallsBeside({ falls: { rows, before }, list, name }: { falls: Pick<TimesFalls, 'rows' | 'before'>; list: FallList; name: string }) {
  const own = rows.flatMap(({ own }) => (own ? [own] : [])), points = own.some(({ unit }) => unit === 'points'), late = lateRows(rows.length), lines = linesOf(own)
  const most = (values: readonly number[]) => Math.max(1e-9, ...values.map(Math.abs)), changes = own.flatMap(({ change }) => (change === null ? [] : [change])), shares = rows.map(({ change }) => change)
  // A rise on one side of zero and a fall on the other: as long as both together.
  const sided = changes.some((change) => change > 0), least = Math.min(0, ...changes), wide = sided ? Math.max(...changes) - least : most(changes)
  const [ofShares, ofOwn] = points ? [most(shares), wide] : [Math.max(most(shares), wide), Math.max(most(shares), wide)], zero = sided ? -least / ofOwn : undefined
  // Every bar leaves the room of the longest figure after it, and so both columns keep one scale.
  const chars = Math.max(4, ...shares.map((value) => formatInstrumentValue(value, wholeOf(value)).length), ...own.flatMap(({ change, unit }) => (change === null ? [] : [ownChange({ change, unit }).length])))
  const earlier = before && fallsBefore(before, points ? 'points' : 'percent')
  return (
    <div className={styles.table} data-table="falls" role="table" aria-label={`Falls of shares and ${name}`} style={{ '--chars': chars, '--zero': zero ?? 0, '--room-left': least < 0 ? 1 : 0, '--room-right': 1 } as CSSProperties}>
      {rows.length ? <div role="row" className={styles.row} data-head="">
        <span role="columnheader"><span className="sr-only">Fall</span></span><span role="columnheader">{sharesName(list)}</span><span role="columnheader">{name}</span>
        <span role="columnheader" className={styles.back}>{name} back at its {points ? 'level' : 'price'} before</span>
      </div> : null}
      <ShowAll late={late}>
        {rows.map((fall, index) => {
          const { own } = fall, back = own && ownBack(own), line = lines.of(own)
          return (
            <div key={fall.from} role="row" className={styles.row} data-late={late[index]}>
              <span role="rowheader" className={styles.name}>{fallName(fall)} <small>{fallDates(fall)}{line ? `, ${line}` : ''}</small></span>
              <span role="cell" className={styles.track} data-bar="shares" data-one-scale={sided && !points ? '' : undefined} style={across(fall.change, ofShares)}><i /><b>{formatInstrumentValue(fall.change, wholeOf(fall.change))}</b></span>
              {own && own.change !== null
                ? <span role="cell" className={styles.track} data-two-sided={sided ? '' : undefined} data-side={sided && own.change < 0 ? 'left' : undefined} data-bar={sideOf(own.change, own.unit)} style={across(own.change, ofOwn, zero)}><i /><b>{ownChange({ change: own.change, unit: own.unit })}</b></span>
                : <span role="cell" className={styles.missing}>{own ? <MissingValue variant="label" subject={name} reason={ownNone(own)} /> : null}</span>}
              <span role="cell" className={styles.back}>{back ? <>{back.dated ? <><em>Back</em> </> : null}{back.when}{back.when === NOT_YET ? <em> back</em> : null} {back.after ? <small>{back.after}</small> : null}</> : null}</span>
            </div>
          )
        })}
      </ShowAll>
      {earlier ? <div role="row" className={styles.row}><span role="rowheader" className={styles.name}>{earlier.name} <small>{earlier.dates}</small></span><span role="cell" className={styles.none}>{earlier.says.split(/(\d{4}–\d+)/).map((part, at) => (at % 2 ? <span key={part} className={styles.years}>{part}</span> : part))}</span></div> : null}
    </div>
  )
}
