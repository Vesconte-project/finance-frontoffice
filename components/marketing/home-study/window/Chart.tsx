import type { BayChart } from './bay-chart'
import styles from './Chart.module.css'

const at = (value: number) => Math.round(value * 10) / 10

/*
 * The ruled lines of a sea chart: the sixteen winds of one point, and sixteen points on a circle round it, each
 * ruled to the others and on to the edge of the sheet.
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
  const winds = (of: (k: number) => boolean) => Array.from({ length: 16 }, (_, k) => k).filter(of)
    .map((k) => `M0 0L${at(reach * Math.sin((k * Math.PI) / 8))} ${at(-reach * Math.cos((k * Math.PI) / 8))}`).join('')
  return { net, half: winds((k) => k % 2 === 1), main: winds((k) => k % 2 === 0 && k % 8 !== 4) }
}

function Lines({ x, y, radius }: { x: number; y: number; radius: number }) {
  const { net, half, main } = ruled(radius, 1400)
  return (
    <g transform={`translate(${x} ${y})`} className={styles.ruled}>
      <path d={net} className={styles.net} />
      <path d={half} className={styles.half} />
      <path d={main} className={styles.main} />
    </g>
  )
}

/** The water, the land, the companies on it, and the lines that leave from one of them: Apple Park. `level` rules the line through it; on a wide screen the window does that, on whole pixels. */
export default function Chart({ chart, radius, label, level }: { chart: BayChart; radius: number; label: string; level?: boolean }) {
  const { width, height, x, y, size, lead, land, coast, offices } = chart
  return (
    <svg className={styles.chart} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      <rect width={width} height={height} className={styles.water} />
      <path d={land} className={styles.land} />
      <Lines x={x} y={y} radius={radius} />
      {level ? <path d={`M0 ${y + 0.5}H${width}`} className={styles.level} /> : null}
      <path d={coast} className={styles.coast} />
      {offices.map(({ names, at: [ox, oy], label: [lx, ly], side }) => {
        const out = side === 'e' ? -8 : 8
        const half = ((names.length - 1) * lead) / 2
        return (
          <g key={names[0]} className={names.length > 1 && side === 'w' ? styles.afloat : undefined}>
            {/* Two names at one place stand on one short upright, and the line leaves from its middle. */}
            {half ? <path className={styles.lead} d={`M${lx + out} ${ly - half - size * 0.4}V${ly + half + size * 0.4}`} /> : null}
            <path className={styles.lead} d={`M${ox} ${oy}L${lx + out} ${ly}`} />
            <circle className={styles.office} cx={ox} cy={oy} r={width > 400 ? 3 : 2.5} />
            {names.map((name, index) => (
              <text key={name} x={lx} y={at(ly - half + index * lead + size * 0.34)} fontSize={size} textAnchor={side === 'e' ? 'start' : 'end'}>{name}</text>
            ))}
          </g>
        )
      })}
      <text className={styles.apple} x={x - 14} y={y + size * 2.1} fontSize={size * 1.9} textAnchor="end">Apple</text>
    </svg>
  )
}

/** Open water with the same ruled lines. They leave from the address, where the next name is written. */
export function OpenWater({ width, height, x, radius }: { width: number; height: number; x: number; radius: number }) {
  return (
    <svg className={`${styles.chart} ${styles.sheet}`} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <rect width={width} height={height} className={styles.water} />
      <Lines x={x} y={0} radius={radius} />
    </svg>
  )
}
