'use client'

import Link from 'next/link'
import { useMemo, useState, type CSSProperties } from 'react'
import { ordinal } from '@/components/dashboard/watchlist-view'
import { measureIcon } from '@/components/picks/ranking/measure-icons'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { formatDayMonth, formatDayRange, formatWeekday } from '@/lib/format-date'
import { pointed } from './AccountsReading'
import { COMPANIES, MEASURES, ORDERS, RANKED, TIES, WEEK_DAYS, tiesOf, type Order } from './week-sample'
import { useTweened } from './useTweened'
import story from './Story.module.css'
import styles from './OneWeek.module.css'

const NAMES = Object.keys(ORDERS) as Order[]
const LINK: Record<Order, { href: string; label: string }> = {
  Ranking: { href: '/picks/long-term', label: 'Open long-term ranking' },
  Calendar: { href: '/calendar', label: 'Open calendar' },
  Relationships: { href: '/markets/network', label: 'Open correlation' },
}

/** The rows, and the longest tie among them: the widest arc fills the column in every order. */
const placesOf = (order: Order): number[] => {
  const places = COMPANIES.map((_, index) => ORDERS[order].indexOf(index))
  return [...places, Math.max(...TIES.map((tie) => Math.abs(places[tie.left] - places[tie.right])))]
}

/** An arc from one row to another; `x` runs 0 to 100, `y` counts rows. */
function arc(from: number, to: number, longest: number): string {
  const reach = (12 + 86 * Math.min(1, Math.abs(from - to) / longest)) / 0.75
  return `M0,${from + 0.5}C${reach},${from + 0.5} ${reach},${to + 0.5} 0,${to + 0.5}`
}

/** Ten companies on ten ruled lines. The switch re-sorts them; the lines, the days and the arcs' column stay where they are. */
export default function OneWeek() {
  const [order, setOrder] = useState<Order>('Ranking')
  /** The order the rows last left, and how many times they have changed: a row that keeps its line does not move. */
  const [turn, setTurn] = useState<{ from: Order; count: number } | null>(null)
  const [picked, setPicked] = useState(0)
  const [peek, setPeek] = useState<number | null>(null)
  const shown = peek ?? picked
  const company = COMPANIES[shown]
  const ties = useMemo(() => new Map(tiesOf(shown).map((tie) => [tie.other, tie.value])), [shown])
  const [closest] = tiesOf(shown)

  const rows = ORDERS[order]
  const target = useMemo(() => placesOf(order), [order])
  const at = useTweened(target, 320, true)
  /** Reading another row ends the turn: the row that was being read takes its place among the others without a second pass. */
  const point = (index: number | null) => {
    if (index === peek) return
    setTurn(null)
    setPeek(index)
  }
  const change = (next: Order) => {
    setTurn({ from: order, count: (turn?.count ?? 0) + 1 })
    setPeek(null)
    setOrder(next)
  }

  const reading = {
    Ranking: { figure: String(company.score), phrase: `${company.name}, ${ordinal(company.rank)} of ${RANKED} companies` },
    Calendar: { figure: formatDayMonth(WEEK_DAYS[company.day])!, phrase: `${company.name}, ${company.event.toLowerCase()} on ${formatWeekday(WEEK_DAYS[company.day], 'long')}` },
    Relationships: { figure: closest.value.toFixed(2), phrase: `${company.name} with ${COMPANIES[closest.other].name}` },
  }[order]

  return (
    <section className={story.story} aria-labelledby="b-week" data-b-story="week">
      <header className={`${story.head} ${styles.head}`}>
        <h2 id="b-week" className={story.title}>Ten companies, one week</h2>
        <div className={styles.switch}><SegmentedControl options={NAMES} value={order} onChange={change} ariaLabel="Order the ten companies by" /></div>
        <div className={styles.reading}>
          <p className={story.lead}><strong>{reading.figure}</strong><span>{reading.phrase}{order === 'Relationships' ? <span className={styles.tail}>, from 0 to 1</span> : null}</span></p>
          <p className={styles.date}><span className={story.sample}>Sample</span> {formatDayRange(WEEK_DAYS[0], WEEK_DAYS[4])}</p>
        </div>
      </header>

      <div className={styles.table} data-order={order} onPointerLeave={() => point(null)}>
        <div className={styles.heads} aria-hidden="true">
          <span className={styles.headParts}>
            {MEASURES.map((measure, index) => {
              const Icon = measureIcon(measure.key)
              return <span key={measure.key} data-measure={index + 1}><Icon size={15} strokeWidth={1.7} />{measure.brief ?? measure.short}</span>
            })}
          </span>
          <span className={styles.headScore}>Score</span>
          <span className={styles.headDays}>
            {WEEK_DAYS.map((day, index) => <span key={day} data-lit={index === company.day || undefined}>{formatWeekday(day)}<b>{Number(day.slice(8))}</b></span>)}
          </span>
          <span className={styles.headTies}>Moves with</span>
        </div>

        <div className={styles.ruled} aria-hidden="true"><span>{WEEK_DAYS.map((day) => <i key={day} />)}</span></div>

        <ol className={styles.rows}>
          {rows.map((index, place) => {
            const item = COMPANIES[index]
            const tie = ties.get(index)
            const own = index === shown
            const moved = turn !== null && ORDERS[turn.from].indexOf(index) !== place
            return (
              <li key={item.name} data-own={own || undefined} data-moved={moved && !own ? turn.count % 2 : undefined} style={{ '--shift': (at[index] - place).toFixed(4) } as CSSProperties}>
                <button type="button" className={styles.row} aria-pressed={index === picked} onClick={() => { setTurn(null); setPicked(index); setPeek(null) }} onPointerMove={(event) => { if (pointed(event)) point(index) }}>
                  <span className={styles.rank}>{item.rank}</span>
                  <span className={styles.name}>{item.name}</span>
                  <span className={styles.parts}>
                    {MEASURES.map((measure, part) => (
                      <span key={measure.key} data-measure={part + 1}>
                        <i aria-hidden="true"><b style={{ width: `${item.parts[part]}%` }} /></i>
                        <span className="sr-only">{measure.label}: {item.parts[part]}</span>
                      </span>
                    ))}
                  </span>
                  <span className={styles.score}><span className="sr-only">Score: </span>{item.score}</span>
                  <span className={styles.days} style={{ '--day': item.day } as CSSProperties}>
                    <span className={styles.event}>
                      <i data-kind={item.event} aria-hidden="true" />
                      <span className="sr-only">{item.event}, {formatWeekday(WEEK_DAYS[item.day], 'long')}</span>
                    </span>
                  </span>
                  <span className={styles.tie}>{tie !== undefined ? <>{tie.toFixed(2)}<span className="sr-only"> with {company.name}</span></> : null}</span>
                </button>
              </li>
            )
          })}
        </ol>

        <svg className={styles.arcs} viewBox={`0 0 100 ${COMPANIES.length}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
          {[...TIES].sort((left, right) => Number(left.left === shown || left.right === shown) - Number(right.left === shown || right.right === shown)).map((tie) => (
            <path key={`${tie.left}-${tie.right}`} d={arc(at[tie.left], at[tie.right], at[COMPANIES.length])} data-lit={tie.left === shown || tie.right === shown || undefined} style={{ strokeWidth: 1 + (tie.value - 0.3) * 8 }} />
          ))}
          <path className={styles.origin} d={`M0,${at[shown] + 0.5}h0.01`} />
        </svg>
      </div>

      <footer className={story.foot}>
        <Link prefetch={false} href={LINK[order].href} className={story.open}>{LINK[order].label}</Link>
        <p className={styles.key} aria-hidden="true"><span><i data-kind="Results" />Results</span><span><i data-kind="Dividend" />Dividend</span></p>
      </footer>
    </section>
  )
}
