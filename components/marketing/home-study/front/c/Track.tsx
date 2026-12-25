import type { CSSProperties } from 'react'
import { UP, type Railway } from '../../next/atlas/plans'
import LEAD from './drawn/lead.json'
import YEARS from './drawn/years.json'
import { FROM, signed, type Run } from './example'
import styles from './Thesis.module.css'

/** Where the railway leaves the button, on the wide sheet, and how long it is from there to the top of the plate. */
export const STATION = 446
const LONG = STATION - LEAD.x + LEAD.length
/** The level the last row runs on: that of the railway where it comes round the hill. */
export const LOW = LEAD.y

const when = (at: number, lasts?: number) => ({ '--at': Math.round(at), ...(lasts === undefined ? {} : { '--for': Math.round(lasts) }) }) as CSSProperties

/** One railway in four strokes: the bed, its crown, the rails and the crown between them. */
function Road({ plan, roads, at, long }: { plan: Railway; roads: string[]; at: number; long: number }) {
  const { band, gauge } = plan
  const kinds = [[styles.bed, band + 0.6], [styles.crown, band * 0.6], [styles.rail, gauge + 0.7], [styles.crown, gauge - 0.6]] as const
  return kinds.map(([kind, width], order) => (
    <g key={order} className={kind} strokeWidth={width} style={when(at, long)}>
      {roads.map((road) => <path key={road} className={styles.pen} pathLength="1" d={road} />)}
    </g>
  ))
}

/** `tick`: a place whose words begin beside the line, with its tick drawn; without it they are set off here. */
type Place = { x: number; y: number; turn: number; side?: number; at?: number; tick?: string }

/** What a run did in each year, where the line passes that year. */
function Years({ places, run, lead }: { places: readonly Place[]; run: Run; lead: number }) {
  return places.map(({ x, y, turn, side = 1, at = 0, tick }, order) => (
    <g key={order} className={styles.year} style={when(lead + at)}>
      {tick ? <path d={tick} /> : <path d="M5 0h7" transform={`translate(${x} ${y}) rotate(${turn}) scale(${side} 1)`} />}
      <text transform={`translate(${x} ${y}) rotate(${turn})`} x={tick ? 0 : side * 17} dy=".35em" textAnchor={side < 0 ? 'end' : 'start'}>
        <tspan>{FROM + order}</tspan> {signed(run.years[order])}
      </text>
    </g>
  ))
}

function Hill({ plan, lead }: { plan: Railway; lead: number }) {
  return (
    <>
      {plan.tunnel.map(({ d, at }) => <path key={at} className={styles.gold} strokeWidth="1.5" style={when(lead + at)} d={d} />)}
      <Road plan={plan} roads={plan.above} at={lead + plan.loop[0]} long={plan.loop[1] - plan.loop[0]} />
      {plan.portals.map(({ d, at }) => <path key={at} className={styles.gold} strokeWidth="1.5" style={when(lead + at)} d={d} />)}
      <path className={styles.solid} style={when(lead + plan.taperAt)} d={plan.taper} />
    </>
  )
}

/** How far a point ahead is drawn from the level, so that the whole run has room. */
const scaleOf = (path: number[], room: number) => Math.min(9, room / Math.max(...path.map(Math.abs)))

/** The run against its benchmark: the benchmark is the level, and the line that comes off the railway is above it or below. */
function Against({ run, from, to, level, at, name }: { run: Run; from: number; to: number; level: number; at: number; name: string }) {
  const { path } = run
  const scale = scaleOf(path, 104)
  const point = (value: number, order: number) => `${(from + ((to - from) * order) / (path.length - 1)).toFixed(1)} ${(level - value * scale).toFixed(1)}`
  const end = path[path.length - 1]
  return (
    <>
      <path className={styles.level} style={when(at)} d={`M${from} ${level}H${to}`} />
      <text className={styles.level} style={when(at)} x={to} y={level + (end < 0 ? -9 : 20)} textAnchor="end">{name}</text>
      <path className={`${styles.result} ${styles.pen}`} style={when(at, 900)} pathLength="1" d={`M${path.map(point).join('L')}`} />
      <text className={styles.mine} style={when(at + 900)} x={to} y={level - end * scale + (end < 0 ? 24 : -14)} textAnchor="end">This run</text>
    </>
  )
}

/** The wide sheet: from the button round the hill, through ten years, and out at the report. */
export function Wide({ run, name }: { run: Run; name: string }) {
  const plan = UP.desk
  const comes = `M${STATION} ${LOW}H${LEAD.x}${LEAD.way}`
  return (
    <>
      <path className={styles.ground} d={`M${LEAD.x} ${LOW}H-960`} />
      {/* At rest it goes a little further and is cut at the upper edge of the plate, which has its own from there on. */}
      <clipPath id="front-c-above"><rect x="-960" y="-100" width="1920" height="100.4" /></clipPath>
      <path className={styles.rests} strokeWidth={plan.band} clipPath="url(#front-c-above)" d={`${comes}l-34.4 20.2`} />
      <Road plan={plan} roads={[comes + plan.below![0].replace(/^M\S+ \S+?(?=l)/, '')]} at={0} long={LONG + plan.low![1]} />
      <Hill plan={plan} lead={LONG} />
      <Against run={run} from={plan.exit[0]} to={676} level={plan.exit[1]} at={LONG + plan.exitAt} name={name} />
      <Years places={YEARS} run={run} lead={LONG} />
    </>
  )
}

/** On a narrow sheet the line comes out of the tunnel, goes round, and leaves down the page. */
export function Narrow({ run }: { run: Run }) {
  const plan = UP.narrow
  return (
    <>
      <Hill plan={plan} lead={120} />
      <path className={`${styles.result} ${styles.pen}`} pathLength="1" style={when(120 + plan.exitAt, 200)} d={`M${plan.exit[0]} ${plan.exit[1]}V${plan.height}`} />
      <Years places={plan.years} run={run} lead={120} />
    </>
  )
}

/** Its foot, under the words of the report: down beside them and into the run. */
export function Foot({ run, name }: { run: Run; name: string }) {
  const [from] = UP.narrow.exit
  return (
    <>
      <path className={styles.result} d={`M${from} 0V124`} />
      <Against run={run} from={from} to={175} level={124} at={1500} name={name} />
    </>
  )
}

/** When the report is there, in the same time as the line. */
export const ARRIVES = { wide: LONG + UP.desk.exitAt, narrow: 120 + UP.narrow.exitAt + 200 }
