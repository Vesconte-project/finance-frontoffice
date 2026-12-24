import Link from 'next/link'
import type { CoastChartData } from './coast-chart'
import styles from './CoastChart.module.css'

/** The chart: ruled lines, islands, ties, shore, then the names. Each name is live text and leads to its company. */
export default function CoastChart({ chart, className }: { chart: CoastChartData; className: string }) {
  const { width, height, bleed } = chart
  return (
    <svg
      className={`${styles.chart} ${className}`}
      viewBox={`${-bleed} 0 ${width + 2 * bleed} ${height}`}
      width={width + 2 * bleed}
      height={height}
      role="group"
      aria-label="Chart of Manhattan with the names of companies written in the water beside their head offices"
    >
      <g fill="none" aria-hidden="true">
        <path className={styles.half} d={chart.half} />
        <path className={styles.quarter} d={chart.quarter} />
        {/* The land covers the ruled lines: they stop at the shore. */}
        <path className={styles.islands} d={chart.islands} />
        <path className={styles.land} d={chart.shore} />
        <path className={styles.ties} d={chart.ties} />
        <path className={styles.greatTies} d={chart.greatTies} />
        <path className={styles.places} d={chart.places} />
        <path className={styles.shore} d={chart.shore} />
        <path className={styles.lead} d={chart.lead} />
      </g>
      {chart.names.map(({ symbol, name, x, y, end, great }) => (
        <Link key={symbol} href={`/stocks/${symbol}`} prefetch={false} className={styles.link}>
          <text className={styles.name} data-great={great ? '' : undefined} x={x} y={y} dy=".34em" textAnchor={end ? 'end' : 'start'}>{name}</text>
        </Link>
      ))}
    </svg>
  )
}
