/**
 * Quarterly exploration, round 4 (`?qv=4`): growth, pace and inflation as their own
 * blocks, each answering one question. PROTOTYPE.
 *
 * - Growth: how fast is it growing? Reported growth (`revenue_growth_yoy`, served by
 *   the backend for years; for quarters it is a fixture, not served today).
 * - Pace: is that pace steady or fading? The average yearly rate over the whole period
 *   against the last three years. DERIVED (compound rates): feature store in
 *   production; worked out here from reported revenue for the prototype only.
 * - After inflation: is it real growth? The same average rate less consumer-price
 *   inflation. DERIVED, and CPI is a fixture (`lib/prototype-cpi.ts`).
 */
import type { CSSProperties } from 'react'
import ReportedBars from '@/components/stocks/research/ReportedBars'
import { ChapterCard } from '@/components/stocks/research/ResearchChapter'
import { formatFraction, type ReportedPoint } from '@/lib/statement-reading'
import { InflationChart } from './Lenses'
import type { QuarterPoint } from './PeriodCharts'
import fundamentals from './Fundamentals.module.css'
import styles from './PeriodCharts.module.css'

const signed = (value: number) => `${value > 0 ? '+' : ''}${formatFraction(value)}`
const yy = (year: number) => `'${String(year).slice(-2)}`

/** Compound yearly rate between two reported values. DERIVED: prototype only. */
function rate(from: number, to: number, years: number): number {
  return (to / from) ** (1 / years) - 1
}

function Proto({ children }: { children: string }) {
  return <span className={styles.protoMark}>{children}</span>
}

/* ------------------------------------------------------------------ Growth */

function growthBars(points: readonly ReportedPoint[] | readonly QuarterPoint[], quarterly: boolean, ariaLabel: string) {
  return (
    <ReportedBars
      slim
      ariaLabel={ariaLabel}
      bars={points.map((point, index) => ({
        key: point.periodEnd,
        value: point.value,
        valueLabel: formatFraction(point.value),
        axisLabel: quarterly ? `${(point as QuarterPoint).quarter} ${yy(point.year)}` : String(point.year),
        axisShort: quarterly ? `${(point as QuarterPoint).quarter}` : yy(point.year),
        highlighted: index === points.length - 1,
      }))}
    />
  )
}

function growthWords(latest: ReportedPoint | QuarterPoint, quarterly: boolean): string {
  return quarterly
    ? `${(latest as QuarterPoint).quarter} FY${latest.year} on the same quarter a year earlier`
    : `in fiscal ${latest.year}, on the year before`
}

/** Side card: the latest growth and a small bar chart of it. */
export function GrowthCard({ points, quarterly }: { points: ReportedPoint[] | QuarterPoint[]; quarterly: boolean }) {
  const shown = quarterly ? points.slice(-8) : points.slice(-10)
  const latest = shown.at(-1)
  if (!latest) return null
  return (
    <ChapterCard title="Growth" meta={quarterly ? 'Quarterly' : 'Yearly'}>
      <p className={fundamentals.cardFigure} data-card-figure="">
        <strong className={latest.value < 0 ? styles.down : undefined}>{signed(latest.value)}</strong>
        <span>{growthWords(latest, quarterly)}</span>
      </p>
      {growthBars(shown, quarterly, quarterly ? 'Revenue growth on the same quarter a year earlier' : 'Revenue growth on the year before')}
      {quarterly ? <Proto>Prototype: quarterly growth not served yet</Proto> : null}
    </ChapterCard>
  )
}

/** Full-width block under the main chart: the growth bars at full size. */
export function GrowthBlock({ points, quarterly }: { points: ReportedPoint[] | QuarterPoint[]; quarterly: boolean }) {
  const shown = quarterly ? points.slice(-20) : points
  const latest = shown.at(-1)
  if (!latest) return null
  return (
    <section className={`${fundamentals.chartPanel} ${styles.block}`} data-block="growth" aria-label="Growth">
      <div className={styles.blockHead}>
        <h3 className={styles.blockTitle}>Growth</h3>
        <p className={styles.blockFigure}>
          <strong className={latest.value < 0 ? styles.down : undefined}>{signed(latest.value)}</strong>
          <span>{growthWords(latest, quarterly)}</span>
        </p>
      </div>
      {growthBars(shown, quarterly, quarterly ? 'Revenue growth on the same quarter a year earlier' : 'Revenue growth on the year before')}
      {quarterly ? <Proto>Prototype: quarterly growth not served yet</Proto> : null}
    </section>
  )
}

/* -------------------------------------------------------------------- Pace */

export function paceOf(revenue: readonly ReportedPoint[]) {
  const first = revenue[0]
  const last = revenue.at(-1)!
  const recentFrom = revenue.at(-4) ?? first
  const long = rate(first.value, last.value, last.year - first.year)
  const recent = rate(recentFrom.value, last.value, last.year - recentFrom.year)
  const gap = recent - long
  const word = gap < -0.01 ? 'Slowing' : gap > 0.01 ? 'Speeding up' : 'Steady'
  return { first, last, recentFrom, long, recent, word }
}

/** Is the pace steady or fading? Two rates side by side; no log axis, no caption. */
export function PaceCard({ revenue }: { revenue: ReportedPoint[] }) {
  if (revenue.length < 5) return null
  const pace = paceOf(revenue)
  const top = Math.max(pace.long, pace.recent, 0.0001)
  const rows = [
    { key: 'long', label: `Since ${pace.first.year}`, value: pace.long },
    { key: 'recent', label: `Last 3 years`, value: pace.recent },
  ]
  return (
    <ChapterCard title="Pace" meta="A year, on average">
      <p className={fundamentals.cardFigure} data-card-figure="">
        <strong>{pace.word}</strong>
        <span>{`${formatFraction(pace.recent)} a year lately, ${formatFraction(pace.long)} since ${pace.first.year}`}</span>
      </p>
      <div className={styles.paceRows} role="img" aria-label={`Average yearly growth: ${formatFraction(pace.long)} since ${pace.first.year}, ${formatFraction(pace.recent)} over the last three years`}>
        {rows.map((row) => (
          <div key={row.key} className={styles.paceRow} data-pace={row.key}>
            <span className={styles.paceLabel}>{row.label}</span>
            <span className={styles.paceTrack}><span className={styles.paceFill} style={{ '--w': `${Math.max(2, (Math.max(0, row.value) / top) * 100)}%` } as CSSProperties} /></span>
            <span className={styles.paceValue}>{formatFraction(row.value)}</span>
          </div>
        ))}
      </div>
      <Proto>Prototype: worked out in the browser</Proto>
    </ChapterCard>
  )
}

/* --------------------------------------------------------- After inflation */

export function InflationCard({ revenue, cpi, currency }: { revenue: ReportedPoint[]; cpi: Record<number, number>; currency: string }) {
  const shown = revenue.filter((p) => cpi[p.year] !== undefined)
  if (shown.length < 5) return null
  const first = shown[0]
  const last = shown.at(-1)!
  const years = last.year - first.year
  const nominal = rate(first.value, last.value, years)
  const prices = rate(cpi[first.year], cpi[last.year], years)
  const real = (1 + nominal) / (1 + prices) - 1
  return (
    <ChapterCard title="After inflation" meta={`Since ${first.year}`}>
      <p className={fundamentals.cardFigure} data-card-figure="">
        <strong className={real < 0 ? styles.down : undefined}>{`${signed(real)} a year`}</strong>
        <span>{`real growth; prices rose ${formatFraction(prices)} a year`}</span>
      </p>
      <InflationChart points={shown} cpi={cpi} currency={currency} mark={false} />
      <Proto>Prototype: CPI from a fixture</Proto>
    </ChapterCard>
  )
}
