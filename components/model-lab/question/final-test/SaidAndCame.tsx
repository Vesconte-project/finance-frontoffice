'use client'

import { formatMonth } from '@/lib/format-date'
import { drawn } from '@/lib/model-lab/question/numbers'
import type { Drawing } from '@/lib/model-lab/question/types'
import ChartTable from '@/components/charts/ChartTable'
import styles from './FinalTest.module.css'

type Forecast = Extract<Drawing, { kind: 'forecast' }>
const W = 1180
const H = 230
const LEFT = 52
const RIGHT = 14

/** Each month kept apart: what the forecast said and what came, joined by a thin line. An answer that waits has only what was said. */
export default function SaidAndCame({ drawing }: { drawing: Forecast }) {
  const { on, change, came_change: came, change_unit: unit } = drawing.said
  const all = [...change, ...came.filter((v) => v !== null), 0]
  const step = [0.1, 0.25, 0.5, 1, 2, 5, 10, 20, 50].find((s) => (Math.max(...all) - Math.min(...all)) / s <= 6) ?? 100
  const low = Math.floor(Math.min(...all) / step) * step
  const high = Math.ceil(Math.max(...all) / step) * step
  const ticks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + i * step)
  const x = (i: number) => LEFT + 26 + (i * (W - LEFT - RIGHT - 52)) / Math.max(1, on.length - 1)
  const y = (v: number) => 10 + ((high - v) / (high - low || 1)) * (H - 20)
  const labels = [0, Math.floor((on.length - 1) / 2), on.length - 1]
  const places = step < 1 ? (step === 0.25 ? 2 : 1) : 0
  return (
    <figure className={styles.figure} aria-label={drawing.title_of_change ?? drawing.title}>
      <figcaption className={styles.key}>
        <span><i className={styles.saidDot} aria-hidden="true" />What it said</span>
        <span><i className={styles.cameDot} aria-hidden="true" />What came</span>
        <span className={styles.what}>{drawing.title_of_change ?? drawing.title}</span>
      </figcaption>
      <div className={styles.scroll} data-scroll-x="" data-lenis-prevent-horizontal="" tabIndex={0} role="group" aria-label="The drawing, wider than a phone">
        <svg viewBox={`0 0 ${W} ${H + 24}`} aria-hidden="true" className={styles.svg}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={LEFT} x2={W - RIGHT} y1={y(t)} y2={y(t)} className={Math.abs(t) < 1e-9 ? styles.zero : styles.grid} />
              <text x={LEFT - 8} y={y(t) + 4} textAnchor="end" className={styles.axis}>{drawn(t, unit, { signed: true, places })}</text>
            </g>
          ))}
          {on.map((day, i) => {
            const c = came[i]
            return (
              <g key={day}>
                {c !== null ? <line x1={x(i)} x2={x(i)} y1={y(change[i])} y2={y(c)} className={styles.join} /> : null}
                {c !== null ? <circle cx={x(i)} cy={y(c)} r={4} className={styles.came} /> : null}
                <circle cx={x(i)} cy={y(change[i])} r={4} className={styles.said} />
              </g>
            )
          })}
          {[...new Set(labels)].map((i, n, list) => <text key={i} x={x(i)} y={H + 18} textAnchor={n === 0 ? 'start' : n === list.length - 1 ? 'end' : 'middle'} className={styles.axis}>{formatMonth(on[i])}</text>)}
        </svg>
      </div>
      <ChartTable caption={drawing.title_of_change ?? drawing.title} head={['Month', 'It said', 'Came']} rows={() => on.map((day, i) => ({ key: day, cells: [formatMonth(day), drawn(change[i], unit, { signed: true }), came[i] === null ? 'Not known yet' : drawn(came[i]!, unit, { signed: true })] }))} />
    </figure>
  )
}
