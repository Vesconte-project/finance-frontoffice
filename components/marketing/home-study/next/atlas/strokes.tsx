import styles from './Atlas.module.css'
import { when } from './Drawn'
import type { Plan, Quarry, Railway, Roof, Tanks } from './plans'

/** `pace`: how many milliseconds the line takes for one unit of its way. */
type Paced<T> = { plan: Plan & T; pace: number }

/** The railway itself is the line: its beds, the crown of each and the rails. Where it is under the hill it is dashes. */
export function Track({ plan, pace }: Paced<Railway>) {
  const { above, below = [], low, loop, band, gauge, tunnel, portals, taper, taperAt, after, exitAt } = plan
  const [x1, y1, x2, y2] = after.fade
  const fades = `atlas-fade-${plan.width}`
  const kinds = [[styles.bed, band + 0.6], [styles.crown, band * 0.6], [styles.rail, gauge + 0.7], [styles.crown, gauge - 0.6]] as const
  const lay = (roads: string[], from: number, to: number) => kinds.map(([kind, width], order) => (
    <g key={order} className={kind} strokeWidth={width} style={when(from * pace, (to - from) * pace)}>
      {roads.map((road) => <path key={road} className={styles.pen} pathLength="1" d={road} />)}
    </g>
  ))
  return (
    <>
      {low ? lay(below, low[0], low[1]) : null}
      {tunnel.map(({ d, at }) => <path key={at} className={`${styles.gold} ${styles.shown}`} strokeWidth="1.5" style={when(at * pace)} d={d} />)}
      {lay(above, loop[0], loop[1])}
      {portals.map(({ d, at }) => <path key={at} className={`${styles.gold} ${styles.shown}`} strokeWidth="1.5" style={when(at * pace)} d={d} />)}
      {/* Past the point where the line leaves it the railway goes back to what it was. */}
      <linearGradient id={`${fades}-way`} gradientUnits="userSpaceOnUse" x1={x1} y1={y1} x2={x2} y2={y2}><stop stopColor="#fff" /><stop offset="1" stopColor="#000" /></linearGradient>
      <mask id={fades} maskUnits="userSpaceOnUse" x={plan.left} y="0" width={plan.width} height={plan.height}><rect x={plan.left} width={plan.width} height={plan.height} fill={`url(#${fades}-way)`} /></mask>
      <g className={styles.shown} style={when(exitAt * pace)}>
        <g mask={`url(#${fades})`}>{kinds.map(([kind, width], order) => <path key={order} className={kind} strokeWidth={width} d={after.d} />)}</g>
      </g>
      <path className={`${styles.solid} ${styles.shown}`} style={when(taperAt * pace)} d={taper} />
    </>
  )
}

/** Down the cut, and each year's bench runs out from it as the line comes past. */
export function Benches({ plan, pace, bench }: Paced<Quarry> & { bench: number }) {
  return (
    <>
      {plan.years.map(({ year, bench: strokes = [], long, at = 0 }) => {
        const [first, second] = long as number[]
        return strokes.map((d, order) => (
          <path key={`${year}-${order}`} className={`${styles.ring} ${styles.pen}`} pathLength="1" style={when(at * pace + (order ? first * bench : 0), (order ? second : first) * bench)} d={d} />
        ))
      })}
      <path className={`${styles.gold} ${styles.pen}`} strokeWidth="2" strokeLinecap="square" pathLength="1" style={when(0, plan.level * pace)} d={`M${plan.cut} 0V${plan.level}`} />
    </>
  )
}

/** Down the ridge of the roof, and each year's rib runs out from it to the eaves. */
export function Ribs({ plan, pace }: Paced<Roof>) {
  const { way, long, years } = plan
  return (
    <>
      {years.map(({ year, rib, long: length, at = 0 }) => <path key={year} className={`${styles.edge} ${styles.pen}`} pathLength="1" style={when(at * pace, (length as number) * pace * 1.5)} d={rib} />)}
      <path className={`${styles.ground} ${styles.pen}`} strokeWidth="5" strokeLinejoin="round" pathLength="1" style={when(0, long * pace)} d={way} />
      <path className={`${styles.gold} ${styles.pen}`} strokeWidth="2" strokeLinejoin="round" pathLength="1" style={when(0, long * pace)} d={way} />
    </>
  )
}

/** From tank to tank: the line stops at the edge of each and goes on from the other side. */
export function Pipes({ plan, pace, from }: Paced<Tanks> & { from: [number, number] }) {
  const { chain, reach, r } = plan
  const stops = [from, ...chain]
  return chain.map((to, order) => {
    const start = stops[order]
    const long = Math.hypot(to[0] - start[0], to[1] - start[1])
    const [dx, dy] = [(to[0] - start[0]) / long, (to[1] - start[1]) / long]
    const out = order ? r : 0
    const began = order ? reach[order - 1] : 0
    const d = `M${(start[0] + dx * out).toFixed(1)} ${(start[1] + dy * out).toFixed(1)}L${(to[0] - dx * r).toFixed(1)} ${(to[1] - dy * r).toFixed(1)}`
    return <path key={order} className={`${styles.gold} ${styles.pen}`} strokeWidth="2" pathLength="1" style={when((began + out) * pace, (long - out - r) * pace)} d={d} />
  })
}

/** The tanks the line has not reached yet are in the shade. */
export function Shades({ plan: { chain, reach, r }, pace }: Paced<Tanks>) {
  return chain.map(([x, y], order) => <circle key={order} className={styles.shade} cx={x} cy={y} r={r + 1.5} style={when((reach[order] - r) * pace, 2 * r * pace)} />)
}
