'use client'

import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { cn } from '@/lib/utils'
import CurrencyWord from './CurrencyWord'
import { YEARS, currencyOf, fullDay, longReading, steps, yearAt, type LongReading } from './money-data'
import { useMoney } from './MoneyChoice'
import PlotReader from './PlotReader'
import { hairlines, line, ring, useGlide } from './useGlide'
import plot from './Plot.module.css'
import styles from './WhatWasLeft.module.css'

const whole = (value: number) => String(Math.round(value))

/** Two values for every week, the top of the scale, and whether there is a second line: 1 or 0. Without one, both lines are the same. */
function frameOf({ points }: LongReading): Float64Array {
  const count = points.length, frame = new Float64Array(count * 2 + 2)
  points.forEach(({ own, kept }, index) => { frame[index] = own; frame[count + index] = kept ?? own })
  frame.set([Math.max(...points.map(({ own }) => own)) * 1.07, points[count - 1].kept === null ? 0 : 1], count * 2)
  return frame
}

function shapes(frame: Float64Array, xs: readonly number[]) {
  const count = xs.length, [top, second] = frame.subarray(count * 2), y = (value: number) => (1 - value / top) * 100
  const own = Array.from(frame.subarray(0, count), y), kept = Array.from(frame.subarray(count, count * 2), y), last = count - 1
  return {
    y,
    ends: { '--end': xs[last], '--first': own[last], '--second': kept[last], '--middle': (own[last] + kept[last]) / 2, '--half': (kept[last] - own[last]) / 2, '--side': second, '--shown': second },
    paths: {
      left: `${line(xs, kept)}L${xs[last].toFixed(2)} 100L0 100Z`,
      between: ring(xs, own, kept), gaps: hairlines(xs, own, kept, 4), fewer: hairlines(xs, own, kept, 13), kept: line(xs, kept), own: line(xs, own),
    },
  }
}

/** 100 at the end of 2015, carried to the last date; for euros, also what that money buys, in the prices of the first date. */
export default function WhatWasLeft() {
  const { currency, year } = useMoney()
  const { plural, the } = currencyOf(currency)
  const reading = useMemo(() => longReading(currency), [currency])
  const xs = useMemo(() => reading.points.map(({ at }) => at * 100), [reading])
  const target = useMemo(() => frameOf(reading), [reading])
  const now = useMemo(() => shapes(target, xs), [target, xs])
  const [first] = useState(now)
  const root = useRef<HTMLDivElement>(null)
  const { kept, prices } = reading

  useGlide(target, (frame) => {
    const box = root.current
    if (!box) return
    const shape = shapes(frame, xs)
    box.querySelectorAll<SVGPathElement>('[data-path]').forEach((path) => path.setAttribute('d', shape.paths[path.dataset.path as 'own']))
    box.querySelectorAll<HTMLElement>('[data-tick]').forEach((tick) => { tick.style.top = `${shape.y(Number(tick.dataset.tick))}%` })
    for (const [name, value] of Object.entries(shape.ends)) box.style.setProperty(name, String(value))
  })

  return (
    <section className={styles.left} aria-labelledby="money-left">
      <div className={styles.words}>
        <h2 id="money-left" className={styles.title}>
          <span className={plot.clear} data-field-obstacle="">100 <CurrencyWord /> in US shares became <em>{whole(reading.own)}</em>.</span>
          {kept === null ? null : <>{' '}<span className={plot.clear} data-field-obstacle="">It buys what {whole(kept)} {plural} bought in 2015.</span></>}
        </h2>
        <p>
          <span className={plot.clear} data-field-obstacle="">
            From the end of 2015 to {fullDay(reading.to)}. {prices === null ? `Prices rose too, so ${the.replace('the', 'a')} buys less than it did.` : `Prices in the euro area rose ${Math.round(prices * 100)}%.`}
          </span>
        </p>
      </div>
      <div className={styles.drawing}>
        <div ref={root} className={plot.plot} style={first.ends as CSSProperties}>
          <span className={plot.room} data-field-obstacle="" />
          <i className={styles.chosen} style={{ left: `${yearAt(year) * 100}%`, width: `${(yearAt(year + 1) - yearAt(year)) * 100}%` }} />
          <div aria-hidden="true">
            {steps(0, target[target.length - 2], 100).map((tick) => (
              <span key={tick} data-tick={tick} data-base={tick === 0 || tick === 100 ? '' : undefined} className={plot.tick} style={{ top: `${now.y(tick)}%` }}><span>{tick}</span></span>
            ))}
          </div>
          <svg className={plot.lines} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {(['left', 'between', 'gaps', 'fewer', 'kept', 'own'] as const).map((name) => <path key={name} data-path={name} d={first.paths[name]} className={cn(plot[name], styles[name])} />)}
          </svg>
          <i className={plot.dot} data-tone="own" /><i className={cn(plot.dot, styles.second)} data-place="second" data-tone="kept" />
          <p className={plot.end} data-tone="own"><b>{whole(reading.own)}</b> {plural}</p>
          {kept === null ? null : <p className={cn(plot.end, styles.second)} data-place="second" data-tone="kept"><b>{whole(kept)}</b> in 2015 money</p>}
          <div className={styles.years} aria-hidden="true">
            {/* Where there is room for every second or third year only, the chosen one is among them. */}
            {YEARS.map((each) => <span key={each} data-chosen={each === year ? '' : undefined} data-second={(each - year) % 2 ? undefined : ''} data-third={(each - year) % 3 ? undefined : ''} style={{ left: `${((yearAt(each) + yearAt(each + 1)) / 2) * 100}%` }}>{each}</span>)}
          </div>
          <PlotReader
            own
            name={`100 ${plural} in US shares since the end of 2015, week by week`}
            stops={reading.points.map((point) => ({
              date: fullDay(point.date), at: point.at,
              marks: [{ y: now.y(point.own), text: whole(point.own), tone: 'own' as const }, ...(point.kept === null ? [] : [{ y: now.y(point.kept), text: `${whole(point.kept)} in 2015 money`, tone: 'kept' as const }])],
              spoken: `${fullDay(point.date)}: ${whole(point.own)} ${plural}${point.kept === null ? '' : `, ${whole(point.kept)} in 2015 money`}`,
            }))}
          />
        </div>
      </div>
      <p className={styles.source}>
        <span className={plot.clear} data-field-obstacle="">
          Dividends included, before tax and costs. Shares: Kenneth R. French Data Library. Exchange rates: European Central Bank.{prices === null ? '' : ' Prices: Eurostat.'}
        </span>
      </p>
    </section>
  )
}
