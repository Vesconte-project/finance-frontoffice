import type { CSSProperties } from 'react'
import { chartOf, HIGH } from './chart'
import loop from './drawn/loop.json'
import { LAST, runOf } from './example'
import styles from './Idea.module.css'
import type { Shown } from './useShow'

/** How long each part of the way takes, in milliseconds: out of the window, to the tunnel, through it, round the hill, and on to the report. */
const TAKES = { lead: 80, into: 100, tunnel: 70, road: 920, out: 80 }
/** Where the hill stands under the window. */
export const STACKED = '(max-width: 1199px)'
/** From the button to the hill, and from there to the report. */
export const ROAD = TAKES.lead + TAKES.into + TAKES.tunnel
export const ROUND = TAKES.road + TAKES.out
/** A tick for each. */
export const YEARS = loop.wide.ticks.length

/** The chart's height in units of the wide plan. */
const TALL = 186
/** The wide report stands so that the first run's level meets the railway's own. */
export const HOME = chartOf(runOf(LAST).path).level / HIGH

const time = (at: number, lasts?: number) => ({ '--at': `${Math.round(at)}ms`, ...(lasts === undefined ? {} : { '--for': `${Math.round(lasts)}ms` }) }) as CSSProperties

type State = Pick<Shown, 'runs' | 'turn' | 'ran'>

/** The railway at rest and the line that runs on it. Wide, it comes from the window at the left; tall, it comes down the page's edge and goes back to it. */
function Plan({ plan, goes, box, className, runs, turn }: Omit<State, 'ran'> & { plan: typeof loop.wide; goes: string; box: string; className: string }) {
  const { band, gauge } = plan
  const road = TAKES.road * (plan.long / plan.all)
  return (
    <svg className={`${styles.plan} ${className}`} viewBox={box} fill="none" aria-hidden="true">
      {plan.rest.map((d) => <path key={d} className={styles.rest} strokeWidth={band} d={d} />)}
      <path className={styles.fade} d={plan.fade} />
      <path className={`${styles.rest} ${styles.thin}`} d={goes} />
      {plan.ticks.map(({ d }) => <path key={d} className={styles.tick} d={d} />)}
      <g key={`into ${turn}`} className={styles.ran} data-gone={runs === 'wait' ? '' : undefined} data-runs={runs === 'there' ? undefined : ''}>
        <path className={`${styles.line} ${styles.pen}`} pathLength="1" style={time(TAKES.lead, TAKES.into)} d={plan.into} />
        <path className={`${styles.line} ${styles.comes}`} style={time(TAKES.lead + TAKES.into, TAKES.tunnel)} d={plan.tunnel + plan.portals.join('')} />
      </g>
      <g key={`round ${turn}`} className={styles.ran} data-gone={runs === 'wait' || runs === 'leaves' ? '' : undefined} data-runs={runs === 'goes' ? '' : undefined}>
        {([[styles.bed, band + 0.6], [styles.crown, band * 0.6], [styles.rail, gauge + 0.7], [styles.crown, gauge - 0.6]] as const).map(([kind, width], order) => (
          <g key={order} className={kind} strokeWidth={width} style={time(0, road)}>
            {plan.roads.map((d) => <path key={d} className={styles.pen} pathLength="1" d={d} />)}
          </g>
        ))}
        {plan.tapers.map((d, order) => <path key={order} className={`${[styles.bed, styles.crown, styles.rail, styles.crown][order]} ${styles.joins} ${styles.comes}`} style={time(road, 40)} d={d} />)}
        {plan.ticks.map(({ d, at }) => <path key={d} className={`${styles.tick} ${styles.comes}`} data-past="" style={time((TAKES.road * at) / plan.all, 60)} d={d} />)}
        <path className={`${styles.line} ${styles.pen}`} pathLength="1" style={time(TAKES.road, TAKES.out)} d={goes} />
      </g>
    </svg>
  )
}

/** Where a tick ends and which way it points. */
const ends = (d: string) => {
  const [x, y, to, down] = d.slice(1).split(/[ L]/).map(Number)
  const long = Math.hypot(to - x, down - y)
  return [to, down, (to - x) / long, (down - y) / long] as const
}
const MARKS = loop.wide.ticks.map(({ d, at }, order) => {
  const wide = ends(d), tall = ends(loop.tall.ticks[order].d)
  return {
    ...Object.fromEntries((['x', 'y', 'right', 'down'] as const).flatMap((name, part) => [[`--wide-${name}`, wide[part]], [`--tall-${name}`, tall[part]]])),
    ...time((TAKES.road * at) / loop.wide.all),
  } as CSSProperties
})
/** A year's points as an instrument writes them, with its sign. */
const points = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}`

export default function Loop({ ran, ...state }: State) {
  const step = TALL * (chartOf(runOf(ran).path).level / HIGH - HOME)
  const to = (803.4 + step).toFixed(1)
  return (
    <>
      {/* A run with another level leaves the railway's end for it, as over a switch. */}
      <Plan {...state} plan={loop.wide} goes={Math.abs(step) < 0.5 ? loop.wide.goes : `M86.9 803.4C230 803.4 180 ${to} 340 ${to}`} box="-960 -100 1920 1040" className={styles.wide} />
      <Plan {...state} plan={loop.tall} goes={loop.tall.goes} box="-530 -390 1050 870" className={styles.tall} />
    </>
  )
}

/** What each year of the run brought, at its tick, when the line has passed it, and `pass` is told which. The narrowest screens have room for the years alone. */
export function Years({ ran, runs, pass }: Omit<State, 'turn'> & { pass: (year: number) => void }) {
  const gone = runs === 'wait' || runs === 'leaves'
  return (
    <ol className={`${styles.years} ${styles.ran}`} data-gone={gone ? '' : undefined} data-runs={runs === 'goes' ? '' : undefined} aria-hidden={gone || undefined} aria-label="Points ahead of SPY, year by year">
      {runOf(ran).years.map((value, order) => (
        <li key={order} className={styles.comes} onAnimationStart={() => pass(order + 1)} data-above={value > 0 ? '' : undefined} style={{ ...MARKS[order], '--says': points(value).length, '--digits': `${order + 1}`.length } as CSSProperties}>
          <span>{points(value)}</span>
          <b aria-hidden="true">{order + 1}</b>
        </li>
      ))}
    </ol>
  )
}
