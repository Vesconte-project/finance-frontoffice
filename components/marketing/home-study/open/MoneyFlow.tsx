import type { CSSProperties } from 'react'
import { plotPercent } from '@/lib/chart-labels'
import { APPLE_FILING, APPLE_TAX, billions, layFlow, lineUpEnds, type FlowBand, type FlowBar, type FlowPlan } from './money-flow'
import styles from './MoneyFlow.module.css'

const PER_BILLION = 0.98

/** Left to right; every end of the money stands on one line, with its name and amount beside it. */
const WIDE: FlowPlan = {
  width: 900,
  height: 600,
  perBillion: PER_BILLION,
  bar: 14,
  places: {
    sales: [96, 48],
    gross: [232, 318],
    operating: [384, 414],
    net: [548, 450],
    ...lineUpEnds(690, PER_BILLION, 600),
  },
}

/** Top to bottom, for a phone. */
const TALL: FlowPlan = {
  width: 318,
  height: 580,
  perBillion: 0.622,
  bar: 10,
  places: {
    sales: [58, 10],
    cost: [176, 0],
    gross: [176, 172.6],
    research: [294, 32],
    selling: [294, 116],
    operating: [294, 219.6],
    tax: [412, 92],
    net: [412, 235.6],
    buybacks: [530, 110],
    dividends: [530, 194],
    kept: [530, 278],
  },
  labels: { selling: 'Selling, admin', tax: 'Tax, other', buybacks: 'Buybacks' },
}

function bandPath({ from, to, start, end, size }: FlowBand, tall: boolean) {
  const middle = (from + to) / 2
  const point = (along: number, across: number) => (tall ? `${across.toFixed(1)} ${along}` : `${along} ${across.toFixed(1)}`)
  return `M${point(from, start)}C${point(middle, start)} ${point(middle, end)} ${point(to, end)}L${point(to, end + size)}C${point(middle, end + size)} ${point(middle, start + size)} ${point(from, start + size)}Z`
}

/** A name on the wide drawing: in the band that leaves its bar, or beside the bar where the money ends. */
function wideLabel({ key, along, across, size, widest }: FlowBar, bars: readonly FlowBar[]): CSSProperties {
  const x = (value: number) => plotPercent(value, WIDE.width)
  const after = along + WIDE.bar
  if (key === 'sales') return { left: 0, top: plotPercent(across + size / 2, WIDE.height) }
  if (widest === null) return { left: x(after), right: 0, top: plotPercent(across + size / 2, WIDE.height) }
  const next = Math.min(...bars.filter((bar) => bar.tone === 'profit' && bar.along > along).map((bar) => bar.along))
  return { left: x(after), width: x(next - after), top: plotPercent(widest, WIDE.height) }
}

/** On the tall one a profit stands on the band that arrives at its bar; an end is named under its bar. */
function tallLabel({ key, along, across, size, widest }: FlowBar): CSSProperties {
  const x = (value: number) => plotPercent(value, TALL.width)
  if (key === 'sales') return { left: x(across), top: 0, height: plotPercent(along, TALL.height) }
  if (widest === null) return { left: x(across), top: plotPercent(along + TALL.bar, TALL.height) }
  return { right: x(TALL.width - across - size), width: x(size), bottom: plotPercent(TALL.height - along, TALL.height) }
}

function Drawing({ plan, tall = false }: { plan: FlowPlan; tall?: boolean }) {
  const { bars, bands } = layFlow(plan)
  const sales = bars[0]!
  const box = (along: number, across: number, length: number, size: number) => (tall ? { x: across, y: along, width: size, height: length } : { x: along, y: across, width: length, height: size })
  return (
    <div className={styles.drawing} data-shape={tall ? 'tall' : 'wide'} aria-hidden="true">
      <svg viewBox={`0 0 ${plan.width} ${plan.height}`} preserveAspectRatio="none" focusable="false">
        <rect {...box(0, sales.across, sales.along, sales.size)} className={styles.band} data-tone="sales" />
        {bands.map((band) => <path key={band.key} d={bandPath(band, tall)} className={styles.band} data-tone={band.tone} />)}
        {bars.map(({ key, tone, along, across, size }) => <rect key={key} {...box(along, across, plan.bar, size)} className={styles.bar} data-tone={tone} />)}
      </svg>
      {bars.map((bar) => (
        <span key={bar.key} className={styles.label} data-place={bar.key === 'sales' ? 'sales' : bar.widest === null ? 'end' : 'within'} style={tall ? tallLabel(bar) : wideLabel(bar, bars)}>
          <span>{bar.label}</span>
          <strong>{billions(bar.amount)}</strong>
        </span>
      ))}
    </div>
  )
}

const FLOW = layFlow(WIDE).bars
export const PROFIT_PER_100 = Math.round((FLOW.find(({ key }) => key === 'net')!.amount / FLOW[0]!.amount) * 100)
const exact = (amount: number) => `$${(amount / 1000).toFixed(1)}B`

/** Where Apple's sales went in its latest filed year. */
export default function MoneyFlow() {
  return (
    <figure className={styles.flow} aria-label={`Where Apple’s sales went in fiscal ${APPLE_FILING.fiscalYear}`}>
      <p className="sr-only">{FLOW.map(({ label, amount }) => `${label} ${billions(amount)}`).join(', ')}.</p>
      <Drawing plan={WIDE} />
      <Drawing plan={TALL} tall />
      <figcaption>Tax and other: {exact(APPLE_TAX.incomeTax)} of tax less {exact(APPLE_TAX.otherIncome)} of other income.</figcaption>
    </figure>
  )
}
