import Link from 'next/link'
import type { CoastChartData } from './coast-chart'
import styles from './CoastChart.module.css'

/** The chart: ruled lines, shore, then the names, each one the way to its company. The names are live text. */
export default function CoastChart({ chart, className }: { chart: CoastChartData; className: string }) {
  const { width, height, bleed, point, lead } = chart
  return (
    <svg
      className={`${styles.chart} ${className}`}
      viewBox={`${-bleed} 0 ${width + 2 * bleed} ${height}`}
      width={width + 2 * bleed}
      height={height}
      role="group"
      aria-label="Chart of San Francisco Bay with company names written along its shore"
    >
      <g fill="none" aria-hidden="true">
        <path className={styles.half} d={chart.half} />
        <path className={styles.quarter} d={chart.quarter} />
        <path className={styles.rays} d={chart.rays} />
        <path className={styles.coast} d={chart.coast} />
        {chart.islands ? <path className={styles.islands} d={chart.islands} /> : null}
        <path className={styles.lead} d={`M${point[0]} ${lead}V${height}`} />
      </g>
      {chart.names.map(({ symbol, name, x, y, turn, end, great }) => (
        <Link key={symbol} href={`/stocks/${symbol}`} prefetch={false} className={styles.name} data-great={great ? '' : undefined} data-open={symbol === 'AAPL' ? '' : undefined}>
          <text transform={`translate(${x} ${y}) rotate(${turn})`} dy=".34em" textAnchor={end ? 'end' : 'start'}>{name}</text>
        </Link>
      ))}
    </svg>
  )
}
