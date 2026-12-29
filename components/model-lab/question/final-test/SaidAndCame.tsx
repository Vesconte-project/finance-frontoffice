'use client'

import { useNarrow } from '@/components/account/house/useNarrow'
import { formatMonth } from '@/lib/format-date'
import { drawn } from '@/lib/model-lab/question/numbers'
import type { Drawing } from '@/lib/model-lab/question/types'
import ChartTable from '@/components/charts/ChartTable'
import styles from './FinalTest.module.css'

type Forecast = Extract<Drawing, { kind: 'forecast' }>
/** A phone has its own size, so that its letters stay 12 px and every month is in view. */
const WIDE = { W: 1180, H: 230, LEFT: 52, RIGHT: 14, EDGE: 26, R: 4, STEPS: 6 }
const PHONE = { W: 310, H: 170, LEFT: 38, RIGHT: 2, EDGE: 8, R: 3, STEPS: 4 }

/** Each month kept apart: what the forecast said and what came, joined by a thin line. An answer that waits has only what was said. */
export default function SaidAndCame({ drawing }: { drawing: Forecast }) {
  const { W, H, LEFT, RIGHT, EDGE, R, STEPS } = useNarrow() ? PHONE : WIDE
  const { change_unit: unit } = drawing.said
  // A case whose change is not known has no dot.
  const rows = drawing.said.on.flatMap((day, index) => { const said = drawing.said.change[index]; return said === null ? [] : [{ day, said, came: drawing.said.came_change[index] }] })
  const on = rows.map((row) => row.day), change = rows.map((row) => row.said), came = rows.map((row) => row.came)
  const all = [...change, ...came.filter((v) => v !== null), 0]
  const step = [0.1, 0.25, 0.5, 1, 2, 5, 10, 20, 50].find((s) => (Math.max(...all) - Math.min(...all)) / s <= STEPS) ?? 100
  const low = Math.floor(Math.min(...all) / step) * step
  const high = Math.ceil(Math.max(...all) / step) * step
  const ticks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + i * step)
  const x = (i: number) => LEFT + EDGE + (i * (W - LEFT - RIGHT - 2 * EDGE)) / Math.max(1, on.length - 1)
  const y = (v: number) => 10 + ((high - v) / (high - low || 1)) * (H - 20)
  const labels = [0, Math.floor((on.length - 1) / 2), on.length - 1]
  const places = step < 1 ? (step === 0.25 ? 2 : 1) : 0
  if (!rows.length) return null
  return (
    <figure className={styles.figure} aria-label={drawing.title_of_change ?? drawing.title}>
      <figcaption className={styles.key}>
        <span><i className={styles.saidDot} aria-hidden="true" />What it said</span>
        <span><i className={styles.cameDot} aria-hidden="true" />What came</span>
        <span className={styles.what}>{drawing.title_of_change ?? drawing.title}</span>
      </figcaption>
      <div className={styles.scroll}>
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
              <g key={`${day}-${i}`}>
                {c !== null ? <line x1={x(i)} x2={x(i)} y1={y(change[i])} y2={y(c)} className={styles.join} /> : null}
                {c !== null ? <circle cx={x(i)} cy={y(c)} r={R} className={styles.came} /> : null}
                <circle cx={x(i)} cy={y(change[i])} r={R} className={styles.said} />
              </g>
            )
          })}
          {[...new Set(labels)].map((i, n, list) => <text key={i} x={x(i)} y={H + 18} textAnchor={n === 0 ? 'start' : n === list.length - 1 ? 'end' : 'middle'} className={styles.axis}>{formatMonth(on[i])}</text>)}
        </svg>
      </div>
      <ChartTable caption={drawing.title_of_change ?? drawing.title} head={['Month', 'It said', 'Came']} rows={() => on.map((day, i) => ({ key: `${day}-${i}`, cells: [formatMonth(day), drawn(change[i], unit, { signed: true }), came[i] === null ? 'Not known yet' : drawn(came[i]!, unit, { signed: true })] }))} />
    </figure>
  )
}
