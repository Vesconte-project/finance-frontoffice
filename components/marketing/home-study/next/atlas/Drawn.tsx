import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'
import Themed from '../../one/apple/Themed'
import Credit from '../../one/Credit'
import Play from '../../one/manhattan/Play'
import styles from './Atlas.module.css'
import type { Plan, Year } from './plans'

/** Milliseconds, as CSS reads them. */
export const when = (at: number, lasts?: number) => ({ '--at': `${Math.round(at)}ms`, ...(lasts === undefined ? {} : { '--for': `${Math.round(lasts)}ms` }) }) as CSSProperties

/** Where the line leaves the plan, and when, in milliseconds. It goes level to the column's edge, or straight down. */
export type Leaves = { x: number; y: number; at: number; level?: number }

export type Cut = {
  plan: Plan
  leaves: Leaves
  /** The drawn side comes with the line: from the left, from above, or all of it as the line goes round. */
  comes: { from: 'left' | 'top' | 'round'; at: number; lasts: number; ease?: string }
  /** When each year is passed. */
  passed: (year: Year) => number
  strokes: ReactNode
  /** What lies under the figures, only while the line is on its way. */
  over?: ReactNode
}

export type SheetProps = {
  id: string
  title: string
  symbol: string
  company: string
  /** After the company's name, in two parts. `two`: each on a line of its own. */
  what: ReactNode
  two?: boolean
  great: string
  last: number
  /** `first`: the first year of the drawing, which says what the money is when it is not dollars. */
  amount: (year: number, first: boolean) => string
  number: { side: 'above' | 'below'; away: number }
  relief: string
  drawing: string
  desk: Cut
  narrow: Cut
  credit: ReactNode
  short: ReactNode
}

function Years({ plan: { years }, passed, amount }: { plan: Plan; passed: Cut['passed']; amount: SheetProps['amount'] }) {
  return years.map((year, order) => {
    const side = year.side ?? 0
    return (
      <g key={year.year} className={styles.port} style={when(passed(year))}>
        {year.tick ? <path d={year.tick} /> : null}
        <text transform={`translate(${year.x} ${year.y}) rotate(${year.turn})`} dy=".35em" textAnchor={side ? (side < 0 ? 'end' : 'start') : 'middle'}>
          <tspan className={styles.year}>{year.year}</tspan> {amount(year.year, order === 0)}
        </text>
      </g>
    )
  })
}

function Half({ cut, name, phone, className, label, ...sheet }: { cut: Cut; name: string; phone?: string; className: string; label: string } & Pick<SheetProps, 'id' | 'relief' | 'drawing' | 'amount'>) {
  const { plan: { left, width, height, into }, comes, strokes, over, passed, plan } = cut
  const size = { width, height }
  const file = `next-atlas-${sheet.id}`
  return (
    <div className={`${styles.plan} ${className}`} data-plan data-into={into} data-from={comes.from} style={{ '--h': height } as CSSProperties}>
      <Themed file={`${file}-${name}`} narrow={phone && `${file}-${phone}`} {...size} className={styles.place} alt={sheet.relief} />
      {/* The drawn side: a sheet of plain ground with its lines, over the same place. The two boxes move against each other, so that the picture stays where it is and only its edge travels. */}
      <div className={styles.side} data-from={comes.from} style={{ ...when(comes.at, comes.lasts), ...(comes.ease ? { '--ease': comes.ease } : {}) } as CSSProperties}>
        <div><Themed file={`${file}-lines-${phone ? 'narrow' : name}`} type="svg" {...size} className={styles.drawing} alt={sheet.drawing} /></div>
      </div>
      {over ? <svg className={styles.figures} viewBox={`${left} 0 ${width} ${height}`} aria-hidden="true">{over}</svg> : null}
      <svg className={styles.figures} viewBox={`${left} 0 ${width} ${height}`} role="group" aria-label={label}>
        <g aria-hidden="true" fill="none">{strokes}</g>
        <Years plan={plan} passed={passed} amount={sheet.amount} />
      </svg>
    </div>
  )
}

/** How long the line takes down through the plate and the caption, and on a narrow screen down past the words. */
const DOWN = 150
const FALL = 280

/**
 * A company's place, seen on one side of a line and drawn on the other. The line is the place's own: it goes through the
 * years in their order, leaves the place, passes the last number and goes on down the page. What the server sends is the
 * finished picture; one/manhattan/Play lets it play once.
 */
export default function Drawn({ id, title, symbol, company, what, two, great, last, amount, number, relief, drawing, desk, narrow, credit, short }: SheetProps) {
  const label = `${title.split(',')[0]} by year`
  const way = ({ x, y, at, level = 0 }: Leaves, name: string, fall: number) => ({
    [`--${name}-x`]: x,
    [`--${name}-y`]: y,
    [`--${name}-level-at`]: `${Math.round(at)}ms`,
    [`--${name}-level-for`]: `${Math.round(level)}ms`,
    [`--${name}-down-at`]: `${Math.round(at + level)}ms`,
    [`--${name}-down-for`]: `${fall}ms`,
  })
  // On a wide screen the number comes while the line passes it.
  const comes = desk.leaves.at + (desk.leaves.level ? desk.leaves.level * 0.6 : DOWN * 0.5)
  const ends = Math.max(desk.leaves.at + (desk.leaves.level ?? 0) + DOWN, narrow.leaves.at + (narrow.leaves.level ?? 0) + FALL)
  return (
    <Play
      className={styles.section}
      aria-labelledby={`atlas-${id}`}
      data-exit={narrow.leaves.level ? 'right' : 'left'}
      start={0.62}
      lasts={Math.ceil(ends)}
      style={{ '--number-at': `${Math.round(comes)}ms`, ...way(desk.leaves, 'desk', DOWN), ...way(narrow.leaves, 'narrow', FALL) } as CSSProperties}
    >
      <h2 id={`atlas-${id}`} className="sr-only">{title}</h2>
      <div className={styles.run}>
        <i className={styles.start} data-start aria-hidden="true" />
        <Half cut={desk} name="desk" className={styles.desk} {...{ id, relief, drawing, amount, label }} />
        <Half cut={narrow} name="tablet" phone="phone" className={styles.narrow} {...{ id, relief, drawing, amount, label }} />
        <p className={styles.number} data-side={number.side} data-two={two || undefined} style={{ '--away': number.away } as CSSProperties}>
          <span className={styles.first}><span className={styles.year}>{last}</span> <strong>{great}</strong></span>
          <span className={styles.what}><Link href={`/stocks/${symbol}`} prefetch={false}>{company}</Link>{what}</span>
        </p>
      </div>
      {/* Each plate has its own credit, which says the years that plate shows: they change with it, not where Credit's own two do. */}
      <Credit className={styles.credit}><span className={styles.wide}>{credit}</span><span className={styles.short}>{short}</span></Credit>
      <div className={styles.line} aria-hidden="true">
        <i className={styles.level} />
        <i className={styles.down} />
      </div>
    </Play>
  )
}
