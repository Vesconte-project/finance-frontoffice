import type { BayChart } from './bay-chart'
import styles from './HomeWindow.module.css'

const at = (value: number) => Math.round(value * 10) / 10

/*
 * The ruled lines of a sea chart: the thirty-two winds of one point, and sixteen points on a circle round it,
 * each ruled to the others and on to the edge of the sheet. Here the one point is Apple Park.
 */
function ruled(radius: number, reach: number) {
  const points = Array.from({ length: 16 }, (_, k) => [radius * Math.sin((k * Math.PI) / 8), -radius * Math.cos((k * Math.PI) / 8)] as const)
  let net = ''
  points.forEach(([ax, ay], i) => points.slice(i + 1).forEach(([bx, by], n) => {
    const j = i + 1 + n
    if (j - i === 8 || (i % 2 && j % 2)) return
    const length = Math.hypot(bx - ax, by - ay)
    const [ux, uy] = [((bx - ax) / length) * reach, ((by - ay) / length) * reach]
    net += `M${at(ax - ux)} ${at(ay - uy)}L${at(bx + ux)} ${at(by + uy)}`
  }))
  const winds = (of: (k: number) => boolean) => Array.from({ length: 32 }, (_, k) => k).filter(of)
    .map((k) => `M0 0L${at(reach * Math.sin((k * Math.PI) / 16))} ${at(-reach * Math.cos((k * Math.PI) / 16))}`).join('')
  return { net, minor: winds((k) => k % 2 === 1), half: winds((k) => k % 4 === 2), main: winds((k) => k % 4 === 0 && k % 16 !== 8), level: `M${-reach} 0H${reach}` }
}

function Ruled({ radius }: { radius: number }) {
  const { net, minor, half, main, level } = ruled(radius, 2400)
  return (
    <g className={styles.ruled}>
      <path d={net} className={styles.net} />
      <path d={minor} className={styles.minor} />
      <path d={half} className={styles.half} />
      <path d={main} className={styles.main} />
      <path d={level} className={styles.level} />
    </g>
  )
}

/** The same lines carried on past the window, over the whole screen. */
export function ChartGround({ chart, radius }: { chart: BayChart; radius: number }) {
  return (
    <svg className={styles.ground} width={chart.width} height={chart.height} viewBox={`0 0 ${chart.width} ${chart.height}`} aria-hidden="true">
      <g transform={`translate(${chart.x} ${chart.y})`}><Ruled radius={radius} /></g>
    </svg>
  )
}

/** A coast, the companies along it, and the lines that leave from one of them. */
export default function Chart({ chart, radius, size, label }: { chart: BayChart; radius: number; size: number; label: string }) {
  const { width, height, x, y, coast, names } = chart
  return (
    <svg className={styles.chart} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      <g transform={`translate(${x} ${y})`}><Ruled radius={radius} /></g>
      <path d={coast} className={styles.coast} />
      {names.map(({ name, at: [ox, oy], label: [lx, ly], side, great }) => (
        <g key={name} className={great ? styles.great : undefined}>
          <path className={styles.lead} d={`M${ox} ${oy}L${lx + (side === 'e' ? -7 : 7)} ${ly}`} />
          <path className={styles.office} d={`M${ox - 2.5} ${oy}h5m-2.5-2.5v5`} />
          <text x={lx} y={ly + size * 0.34} fontSize={size} textAnchor={side === 'e' ? 'start' : 'end'}>{name}</text>
        </g>
      ))}
      <text className={styles.apple} x={x - 14} y={y + 34} textAnchor="end">Apple</text>
    </svg>
  )
}
