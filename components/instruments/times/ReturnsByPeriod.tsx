import type { CSSProperties } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import { formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { inflationName, inflationOf, levelOf, linesOf, deepestName, noRuns, periodName, periodNone, periodsWords, runsBefore, runsName, sideOf, todayName, wholeOf, type Measure, type TimesPeriod, type TimesPeriods } from '@/lib/instruments/times'
import styles from './Times.module.css'

/**
 * What an instrument did over 1, 3 and 10 years and since its first one, and in each run of years of high inflation: all on one
 * scale, so that no short period is read alone. A figure in points has its level and its highest one in the place of a fall.
 *
 * Usage: `<ReturnsByPeriod periods={periods} measure="after_inflation" kind="index" currency="USD" label="Returns by period" />`
 */
export default function ReturnsByPeriod({ periods, measure, kind, currency, label }: { periods: TimesPeriods; measure: Measure; kind: string; currency: string | null; label: string }) {
  const { today, runs, before, inflation } = periods, beside = !periods.ofInflation && (inflation || periods.moneyInflation) ? inflationName(periods) : null
  const rows = [...today, ...runs], points = measure === 'points', { change: counted } = periodsWords({ measure, today, runs }, { kind, currency }), lines = linesOf(rows)
  const changes = rows.flatMap(({ change }) => (change === null ? [] : [change])), least = Math.min(0, ...changes), most = Math.max(0, ...changes), whole = most - least || 1
  const deepest = Math.max(1e-9, ...rows.map(({ fall }) => Math.abs(fall ?? 0))), earlier = before && runsBefore(before, measure)
  // The figure of a bar stands after its end, so a side with bars keeps room for one.
  const zero = -least / whole
  const row = (period: TimesPeriod) => {
    const { key, change, fall, level, highest, why } = period, rose = inflationOf(period, periods), line = lines.of(period), size = change === null ? 0 : Math.abs(change) / whole, written = change === null ? '' : formatSignedInstrumentValue(change, points ? { kind: 'index', decimals: 2 } : { kind: 'percent' })
    return (
      <div key={key} role="row" className={styles.row}>
        <span role="rowheader" className={styles.name}>{periodName(period)}{line ? <> <small>{line}</small></> : null}</span>
        {beside ? <span role="cell" className={styles.number}>{rose === null ? <MissingValue subject={`${beside} a year`} reason="Not known" /> : <><em>{beside}</em> {formatInstrumentValue(rose, { kind: 'percent' })}</>}</span> : null}
        {change === null
          ? <span role="cell" className={styles.missing}><MissingValue variant="label" subject={counted} reason={periodNone(why)} /></span>
          : <span role="cell" className={styles.track} data-two-sided="" data-bar={sideOf(change, points ? 'points' : 'percent', 1)} data-side={change < 0 ? 'left' : 'right'} style={{ '--from': change < 0 ? zero - size : zero, '--long': size } as CSSProperties}><i /><b>{written}</b></span>}
        {points
          ? <span role="cell" className={styles.levels}>{level === null ? null : <><em>At the end</em> <b>{levelOf(level, kind)}</b></>}{highest === null ? null : <><em>Highest</em> <b>{levelOf(highest, kind)}</b></>}</span>
          : <span role="cell" className={styles.track} data-bar="fall" style={{ '--from': '0%', '--long': Math.abs(fall ?? 0) / deepest } as CSSProperties}>{fall === null ? null : <><i /><b>{formatInstrumentValue(fall, wholeOf(fall))}</b></>}</span>}
      </div>
    )
  }
  return (
    <div className={styles.table} data-table="periods" data-plain={beside ? undefined : ''} role="table" aria-label={label} style={{ '--zero': zero, '--room-left': least < 0 ? 1 : 0, '--room-right': most > 0 ? 1 : 0 } as CSSProperties}>
      <div role="row" className={styles.row} data-head="">
        <span role="columnheader"><span className="sr-only">Period</span></span>{beside ? <span role="columnheader" className={styles.number}>{beside} a year</span> : null}<span role="columnheader">{counted}</span>
        {points ? <span role="columnheader" className={styles.levels}><span>At the end</span><span>Highest</span></span> : <span role="columnheader">{deepestName(measure)}</span>}
      </div>
      <div role="rowgroup"><div role="row" className={styles.group}><span role="rowheader">{todayName(periods)}</span></div>{today.map(row)}</div>
      {inflation ? (
        <div role="rowgroup">
          <div role="row" className={styles.group}><span role="rowheader">{runsName(inflation)}</span></div>
          {runs.map(row)}
          {earlier ? <div role="row" className={styles.row}><span role="rowheader" className={styles.name}>{earlier.name} <small>{earlier.dates}</small></span><span role="cell" className={styles.none}>{earlier.says}</span></div> : null}
          {!runs.length && !earlier ? <div role="row" className={styles.row}><span role="cell" className={styles.alone}>{noRuns(inflation)}</span></div> : null}
        </div>
      ) : null}
    </div>
  )
}
