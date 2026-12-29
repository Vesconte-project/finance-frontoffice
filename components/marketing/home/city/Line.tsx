import type { CSSProperties } from 'react'
import type { City, Turn } from './city'
import styles from './City.module.css'

/** Milliseconds: the line leaves when the last name in gold has come, and how long it takes to the number. */
const LEAVES = 1200
const TAKES = 520
/** The whole motion of a city with its number. */
export const LASTS = LEAVES + TAKES + 160

/**
 * The middle of each drawing, and where the words stand on it at its own size: that only shares the time out among the
 * line's parts. The places themselves are counted in CSS, because the words keep to the page's margin and the names to the
 * drawing, and the two part a little on other screens.
 */
const CUTS = {
  desk: { middle: 720, words: { right: 964, left: 44 }, beside: -16, after: 0, level: 760 },
  phone: { middle: 195, words: { right: 20, left: 20 }, beside: -12, after: 240, level: 620 },
}

type Cut = keyof typeof CUTS

const across = (x: Turn[0], cut: Cut) => (typeof x === 'number' ? `calc(50cqw + ${+(x - CUTS[cut].middle).toFixed(1)} * var(--d) + var(--shift, 0px))` : `var(--${x})`)
const down = (y: Turn[1]) => (typeof y === 'number' ? `calc(${y} * var(--d))` : 'var(--level)')

function legsOf({ number, words }: City, cut: Cut) {
  const { beside, after, level, words: sides } = CUTS[cut]
  const left = sides[words ?? 'right']
  const about = ([x, y]: Turn) => [typeof x === 'number' ? x : left + { beside, number: -6, after }[x], y === 'number' ? level : y] as const
  const way = number.way[cut]
  const long = way.slice(1).map((to, at) => { const [a, b] = [about(way[at]), about(to)]; return Math.hypot(b[0] - a[0], b[1] - a[1]) })
  const whole = long.reduce((sum, one) => sum + one)
  return way.slice(1).map((to, at) => {
    const from = way[at]
    const passed = long.slice(0, at).reduce((sum, one) => sum + one, 0)
    return {
      to,
      style: {
        '--x1': across(from[0], cut), '--y1': down(from[1]), '--x2': across(to[0], cut), '--y2': down(to[1]),
        '--at': `${Math.round(LEAVES + (TAKES * passed) / whole)}ms`, '--for': `${Math.round((TAKES * long[at]) / whole)}ms`,
      } as CSSProperties,
    }
  })
}

/** The company's own line goes on from its name to its number. */
export default function Line({ city }: { city: City }) {
  return (['desk', 'phone'] as const).map((cut) => (
    <div key={cut} className={styles.way} data-cut={cut} data-city={city.id} data-words={city.words} aria-hidden="true">
      {legsOf(city, cut).map(({ to, style }, at) => (to[0] === 'after' ? null : <i key={at} style={style} />))}
    </div>
  ))
}

/** Its last part, when it comes from the right: from the edge back to the number's own end, so it stands in the number. */
export function Arrives({ city }: { city: City }) {
  return (['desk', 'phone'] as const).map((cut) => {
    const last = legsOf(city, cut).at(-1)!
    return last.to[0] === 'after' ? <i key={cut} className={styles.arrives} data-cut={cut} style={last.style} aria-hidden="true" /> : null
  })
}
