'use client'

import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { cn } from '@/lib/utils'
import { currencyOf, fullDay, shortDay, signed, steps, tickName, type Week } from './money-data'
import { useMoney } from './MoneyChoice'
import PlotReader from './PlotReader'
import { hairlines, line, ring, useGlide } from './useGlide'
import plot from './Plot.module.css'
import styles from './YearDrawing.module.css'

/* The lines live in a square of 100 by 100 stretched over the plot; words and dots are placed over it. */
const N = 54
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const

const scaleOf = (weeks: Week[]) => {
  const values = weeks.flatMap((week) => [week.usd, week.own])
  const low = Math.min(0, ...values), high = Math.max(0, ...values), room = Math.max(0.12, high - low)
  return [low - room * 0.1, high + room * 0.1] as const
}
const stepOf = (span: number) => (span > 0.62 ? 0.2 : span > 0.28 ? 0.1 : 0.05)

/** Every number the drawing is made of: N places, N returns in dollars, N in the chosen currency, the scale, and which is ahead at the end. */
function frameOf(weeks: Week[]): Float64Array {
  const frame = new Float64Array(N * 3 + 3), last = weeks.length - 1
  for (let i = 0; i < N; i += 1) {
    const at = (i * last) / (N - 1), a = weeks[Math.floor(at)], b = weeks[Math.min(last, Math.floor(at) + 1)], k = at % 1
    frame[i] = (a.at + (b.at - a.at) * k) * 100
    frame[N + i] = a.usd + (b.usd - a.usd) * k
    frame[N * 2 + i] = a.own + (b.own - a.own) * k
  }
  const [low, high] = scaleOf(weeks)
  frame.set([low, high, weeks[last].usd >= weeks[last].own ? 1 : -1], N * 3)
  return frame
}

function shapes(frame: Float64Array) {
  const [low, high, side] = frame.subarray(N * 3), y = (value: number) => ((high - value) / (high - low)) * 100
  const xs = frame.subarray(0, N), usd = Array.from(frame.subarray(N, N * 2), y), own = Array.from(frame.subarray(N * 2, N * 3), y)
  const ends = {
    '--end': xs[N - 1], '--first': usd[N - 1], '--second': own[N - 1],
    '--middle': (usd[N - 1] + own[N - 1]) / 2, '--half': Math.abs(usd[N - 1] - own[N - 1]) / 2, '--side': side,
  }
  return { y, xs, usd, own, ends, paths: { usd: line(xs, usd), own: line(xs, own), between: ring(xs, usd, own), gaps: hairlines(xs, usd, own) } }
}

/** The year on the first screen: the same shares in dollars and in the visitor's currency, from the same start. */
export default function YearDrawing() {
  const { currency, reading } = useMoney()
  const { plural } = currencyOf(currency), { weeks, year } = reading
  const target = useMemo(() => frameOf(weeks), [weeks])
  const now = useMemo(() => shapes(target), [target])
  const [first] = useState(now)
  const root = useRef<HTMLDivElement>(null)
  const [low, high] = scaleOf(weeks), ticks = steps(low, high, stepOf(high - low))
  const start = Date.UTC(year - 1, 11, 31), length = Date.UTC(year, 11, 31) - start

  useGlide(target, (frame) => {
    const box = root.current
    if (!box) return
    const shape = shapes(frame)
    box.querySelectorAll<SVGPathElement>('[data-path]').forEach((path) => path.setAttribute('d', shape.paths[path.dataset.path as 'usd']))
    box.querySelectorAll<HTMLElement>('[data-tick]').forEach((tick) => { tick.style.top = `${shape.y(Number(tick.dataset.tick))}%` })
    for (const [name, value] of Object.entries(shape.ends)) box.style.setProperty(name, String(value))
  })

  return (
    <div ref={root} className={cn(plot.plot, styles.arrives)} style={first.ends as CSSProperties}>
      <span className={plot.room} data-field-obstacle="" />
      <div aria-hidden="true">
        {ticks.map((tick) => (
          <span key={tick.toFixed(2)} data-tick={tick} data-base={tickName(tick) === '0%' ? '' : undefined} className={plot.tick} style={{ top: `${now.y(tick)}%` }}>
            <span>{tickName(tick)}</span>
          </span>
        ))}
      </div>
      <svg className={plot.lines} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {(['between', 'gaps', 'usd', 'own'] as const).map((name) => <path key={name} data-path={name} d={first.paths[name]} className={plot[name]} />)}
      </svg>
      <i className={plot.dot} /><i className={plot.dot} data-place="second" data-tone="own" />
      <p className={plot.end}><b>{signed(reading.usd)}</b> in dollars</p>
      <p className={plot.end} data-place="second" data-tone="own"><b>{signed(reading.own)}</b> in {plural}</p>
      <div className={styles.months} aria-hidden="true">
        {MONTHS.map((month, index) => <span key={month} style={{ left: `${((Date.UTC(year, index, 1) - start) / length) * 100}%` }}>{month}</span>)}
      </div>
      <PlotReader
        name={`US shares in ${year}, week by week`}
        stops={weeks.map((week) => ({
          date: shortDay(week.date), at: week.at,
          marks: [{ y: now.y(week.usd), text: signed(week.usd) }, { y: now.y(week.own), text: signed(week.own), tone: 'own' }],
          spoken: `${fullDay(week.date)}: ${signed(week.usd)} in dollars, ${signed(week.own)} in ${plural}`,
        }))}
      />
    </div>
  )
}
