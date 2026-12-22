'use client'

import { pointing } from './pointing'
import { rove } from './roving'
import { COMPANIES, SECTORS, TIES, type Tie } from './sample-week'
import { useGlide } from './use-glide'
import styles from './Drawings.module.css'

/** The outer edge of the scale: no tie of five on the atlas comes near it. */
export const TIE_REACH = 0.8
const RINGS = [0.2, 0.4, 0.6, 0.8]

/** The five ties as they stand round the company: sector by sector, the sector of the strongest first. */
export function around(company: number): Tie[] {
  const ties = TIES[company]
  const order = [...new Set(ties.map((tie) => COMPANIES[tie.company].sector))]
  return [...ties].sort((a, b) => order.indexOf(COMPANIES[a.company].sector) - order.indexOf(COMPANIES[b.company].sector) || b.value - a.value)
}

/** Angles run the way the petals are read: left to right over the company, or, on a phone, top to bottom beside it. */
type Frame = { cx: number; cy: number; tall: boolean }
const placeOf = ({ cx, cy, tall }: Frame, radius: number, angle: number) => (tall
  ? { x: cx + radius * Math.sin(angle), y: cy - radius * Math.cos(angle) }
  : { x: cx - radius * Math.cos(angle), y: cy - radius * Math.sin(angle) })
const point = (frame: Frame, radius: number, angle: number) => { const { x, y } = placeOf(frame, radius, angle); return `${x.toFixed(2)},${y.toFixed(2)}` }
const arc = (frame: Frame, radius: number, from: number, to: number, sweep: 0 | 1) => `A${radius.toFixed(2)},${radius.toFixed(2)} 0 0 ${sweep} ${point(frame, radius, sweep ? to : from)}`
const ringPart = (frame: Frame, inner: number, outer: number, from: number, to: number) => `M${point(frame, inner, from)}L${point(frame, outer, from)}${arc(frame, outer, from, to, 1)}L${point(frame, inner, to)}${arc(frame, inner, from, to, 0)}Z`

/** A company and the five it moves with most: the further a petal reaches, the closer the two move. */
export default function TiesDrawing({ company, width, height, tall, rise, pointed, onChoose, onPoint }: {
  company: number
  width: number
  height: number
  tall: boolean
  rise: boolean
  pointed: number | null
  onChoose: (company: number) => void
  onPoint: (company: number | null) => void
}) {
  const ties = around(company)
  const values = useGlide(ties.map((tie) => tie.value), { rise })
  // Names stand beside the petals; a phone too narrow for them reads the tickers.
  const named = !tall || width >= 296
  const frame: Frame = tall ? { cx: 28, cy: height / 2 - 6, tall } : { cx: width / 2, cy: height - 34, tall }
  const { cx, cy } = frame
  const outer = tall ? Math.min(cy - 4, width - cx - (named ? 104 : 44)) : Math.min(cy - 52, width / 2 - 190)
  const core = tall ? 40 : 50
  const inner = core + 5
  const reach = (value: number) => inner + ((outer - inner) * value) / TIE_REACH
  // A wider gap where one sector gives way to another.
  const gaps = ties.slice(1).map((tie, index) => (COMPANIES[tie.company].sector === COMPANIES[ties[index].company].sector ? 0.012 : 0.05))
  const each = (Math.PI - gaps.reduce((sum, gap) => sum + gap, 0)) / ties.length
  const starts = ties.map((_, index) => each * index + gaps.slice(0, index).reduce((sum, gap) => sum + gap, 0))
  const subject = COMPANIES[company]
  return (
    <div className={styles.ties} role="group" aria-label={`The five companies ${subject.name} moves with most`} data-tall={tall || undefined} onKeyDown={rove} onPointerLeave={() => onPoint(null)}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
        {ties.map((tie, index) => {
          const from = starts[index], to = from + each, tip = reach(values[index] ?? 0), rim = Math.min(NODE_RIM, Math.max(0, tip - inner))
          return (
            <g
              key={index} className={styles.petal} data-tone={COMPANIES[tie.company].sector} data-off={(pointed !== null && pointed !== tie.company) || undefined}
              onPointerMove={(event) => { if (pointing(event)) onPoint(tie.company) }} onClick={() => onChoose(tie.company)}
            >
              <path className={styles.track} d={ringPart(frame, inner, outer, from, to)} />
              <path className={styles.leaf} d={ringPart(frame, inner, Math.max(inner, tip), from, to)} />
              <path className={styles.rim} d={ringPart(frame, Math.max(inner, tip - rim), Math.max(inner, tip), from, to)} />
            </g>
          )
        })}
        {RINGS.map((ring) => <path key={ring} className={styles.ring} d={`M${point(frame, reach(ring), 0)}${arc(frame, reach(ring), 0, Math.PI, 1)}`} />)}
        <path className={styles.axis} d={`M${point(frame, outer, 0)}L${point(frame, outer, Math.PI)}`} />
        {RINGS.map((ring) => (tall
          ? <text key={ring} className={styles.scaleText} x={cx - 6} y={cy + reach(ring) + 4} textAnchor="end">{ring.toFixed(1)}</text>
          : <text key={ring} className={styles.scaleText} x={cx + reach(ring)} y={cy + 18} textAnchor="middle">{ring.toFixed(1)}</text>))}
        <path className={styles.core} d={`M${point(frame, core, 0)}${arc(frame, core, 0, Math.PI, 1)}Z`} />
        <text className={styles.coreText} x={tall ? cx + 17 : cx} y={tall ? cy + 5 : cy - 15} textAnchor="middle">{subject.ticker}</text>
        {tall ? null : <text className={styles.subject} x={cx} y={cy + 20} textAnchor="middle">{subject.name}</text>}
      </svg>
      {ties.map((tie, index) => {
        const angle = starts[index] + each / 2, across = -Math.cos(angle)
        const side = tall ? 'start' : Math.abs(across) < 0.3 ? 'middle' : across < 0 ? 'end' : 'start'
        const at = placeOf(frame, outer + (tall ? 8 : 12), angle)
        // Beside the rose, the first and last names need to clear its curve.
        if (tall) at.y -= Math.cos(angle) * 15
        const other = COMPANIES[tie.company]
        return (
          <button
            key={index} type="button" data-mark="" className={styles.tieLabel} data-side={side}
            tabIndex={index === 0 ? 0 : -1} data-lit={pointed === tie.company || undefined}
            style={{ left: at.x, top: at.y }}
            aria-label={`${other.name}, ${SECTORS.find((item) => item.key === other.sector)?.label}: ${tie.value.toFixed(2)}. Put at the centre`}
            onPointerMove={(event) => { if (pointing(event)) onPoint(tie.company) }}
            onFocus={() => onPoint(tie.company)} onBlur={() => onPoint(null)} onClick={() => onChoose(tie.company)}
          >
            <span>{named ? other.name : other.ticker}</span>
            <strong>{tie.value.toFixed(2)}</strong>
          </button>
        )
      })}
    </div>
  )
}

const NODE_RIM = 10
