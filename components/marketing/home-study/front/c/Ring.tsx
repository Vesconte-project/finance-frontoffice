'use client'

import Link from 'next/link'
import { useState, type CSSProperties, type KeyboardEvent } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { APPLE_YEARS } from '../../apple-accounts'
import Themed from '../../one/apple/Themed'
import styles from './Ring.module.css'

/** A year of Apple's sales as shares of a hundred, in the order they are taken. What is neither cost, tax nor profit is a third of one in a hundred: it goes with the tax, so that the four make the whole. */
const SHARES = APPLE_YEARS.map(({ fiscalYear, sales, costOfSales, research, selling, netIncome }) => {
  const of = (amount: number) => (100 * amount) / sales
  const [cost, running, kept] = [of(costOfSales), of(research + selling), of(netIncome)]
  return { year: fiscalYear, net: netIncome, cost, running, tax: 100 - cost - running - kept, kept }
})
const LAST = SHARES.length - 1
const MOST = Math.max(...SHARES.map(({ net }) => net))

const money = (millions: number) => `$${(millions / 1000).toFixed(millions < 100000 ? (millions < 10000 ? 2 : 1) : 2)}B`
const whole = (share: number) => `${Math.round(share)}%`

/** Hundredths of a turn from the top, clockwise, as degrees; and a point there, from the middle of the ring. */
const at = (hundredth: number, r: number) => {
  const angle = (hundredth / 50 - 0.5) * Math.PI
  return { x: r * Math.cos(angle), y: r * Math.sin(angle) }
}

/** The ring's own measures on its plate: the outer edge of the roof is 333 units from the middle, the inner one 248. */
const ROOF = { out: 333, in: 248 }
const MIDDLE = (ROOF.out + ROOF.in) / 2

type Share = (typeof SHARES)[number]

/** Where the middle of what was kept is, in hundredths of a turn: towards the card. */
const FACES = 75
/** How far the drawing reaches from the middle of the ring. */
const SIZE = 520

type Word = { x: number; y: number; side: 'start' | 'middle' | 'end' }

/** On a wide screen a word stands off the middle of its part. */
const beside = (hundredth: number): Word => {
  const { x, y } = at(hundredth, ROOF.out + 38)
  return { x, y, side: Math.abs(x) < 90 ? 'middle' : x > 0 ? 'start' : 'end' }
}

/**
 * On a narrow one the ring takes the whole width, and the words go above and below it: the cost of sales in the corner,
 * the other two under the ring, each as near to its part as the edges and the word next to it allow.
 */
const AROUND = { r: 366, wide: 205, left: -355, right: 385 }
const about = (order: number, hundredth: number): Word => {
  const { r, wide, left, right } = AROUND
  if (order === 0) return { x: right, y: -Math.sqrt(r * r - (right - 178) ** 2) - 48, side: 'end' }
  const least = order === 2 ? left : left + 200
  const x = Math.min(Math.max(at(hundredth, r).x - wide / 2, least), order === 2 ? -230 : right - wide)
  const near = x > 0 ? x : x + wide < 0 ? x + wide : 0
  return { x, y: Math.sqrt(r * r - near * near) + 40, side: 'start' }
}

/** The ring divided. */
function Division({ share, narrow, className }: { share: Share; narrow?: boolean; className: string }) {
  const { cost, running, tax, kept } = share
  const from = FACES + kept / 2
  const parts = [
    { name: 'Cost of sales', share: cost, start: from },
    { name: 'Operating costs', share: running, start: from + cost },
    { name: 'Tax and other', share: tax, start: from + cost + running },
  ]
  return (
    <svg className={`${styles.division} ${className}`} viewBox={`${-SIZE} ${-SIZE} ${2 * SIZE} ${2 * SIZE}`} data-cut role="img" aria-label={`${whole(cost)} cost of sales, ${whole(running)} operating costs, ${whole(tax)} tax and other, ${whole(kept)} net income`}>
      <circle className={styles.veil} r={MIDDLE} strokeWidth={ROOF.out - ROOF.in + 6} pathLength="100" strokeDasharray={`${100 - kept} ${kept}`} transform={`rotate(${from * 3.6 - 90})`} />
      <g className={styles.ticks}>
        {Array.from({ length: 100 }, (_, order) => (
          <line key={order} x1={ROOF.out + 9} x2={ROOF.out + (order % 10 ? 15 : 21)} data-kept={order >= 100 - Math.round(kept) || undefined} transform={`rotate(${(from + order + 0.5) * 3.6 - 90})`} />
        ))}
      </g>
      {parts.map(({ name, share: much, start }, order) => {
        const { x, y, side } = narrow ? about(order, start + much / 2) : beside(start + much / 2)
        return (
          <g key={name} className={styles.part} style={{ '--order': order } as CSSProperties}>
            <line x1={ROOF.in - 8} x2={ROOF.out + 26} transform={`rotate(${start * 3.6 - 90})`} />
            <text x={x} y={y} textAnchor={side}>
              <tspan className={styles.much}>{whole(much)}</tspan>
              <tspan x={x} dy="1.35em">{name}</tspan>
            </text>
          </g>
        )
      })}
      <line className={styles.last} x1={ROOF.in - 8} x2={ROOF.out + 26} transform={`rotate(${(FACES - kept / 2) * 3.6 - 90})`} />
    </svg>
  )
}

/**
 * Apple's head office is a ring, and the ring is a year of its sales: what each cost took lies in the dark, what was kept
 * is in the light. From there a line goes to the company's own card, where any other year divides the building again.
 */
export default function Ring({ id }: { id: string }) {
  const [chosen, setChosen] = useState(LAST)
  const share = SHARES[chosen]
  const from = SHARES[chosen - 1]
  /** The years are one stop of the Tab key; the arrows go from one to the next. */
  const walk = (event: KeyboardEvent<HTMLDivElement>) => {
    const to = { ArrowLeft: chosen - 1, ArrowDown: chosen - 1, ArrowRight: chosen + 1, ArrowUp: chosen + 1, Home: 0, End: LAST }[event.key]
    if (to === undefined) return
    event.preventDefault()
    const next = Math.min(Math.max(to, 0), LAST)
    setChosen(next)
    event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next].focus()
  }
  const change = from ? Math.round((100 * (share.net - from.net)) / from.net) : null

  return (
    <div className={styles.board} style={{ '--cost': `${share.cost}%`, '--running': `${share.cost + share.running}%`, '--all': `${100 - share.kept}%` } as CSSProperties}>
      <div className={styles.ground}>
        <Themed file="one-apple-laser-desk" width={1920} height={372} className={`${styles.north} ${styles.desk}`} alt="Apple Park from straight above, from a laser survey: a round building among trees and paths." />
        <Themed file="one-apple-laser-desk-south" width={1920} height={484} className={`${styles.south} ${styles.desk}`} />
        <Themed file="one-apple-laser-tablet" narrow="one-apple-laser-phone" width={640} height={188} className={`${styles.north} ${styles.hand}`} alt="Apple Park from straight above, from a laser survey: a round building among trees and paths." />
        <Themed file="one-apple-laser-tablet-south" narrow="one-apple-laser-phone-south" width={640} height={314} className={`${styles.south} ${styles.hand}`} />
      </div>
      <Division share={share} className={styles.wide} />
      <Division share={share} narrow className={styles.narrow} />
      <div className={styles.lit} data-cut style={{ '--from': `${(FACES + share.kept / 2) * 3.6}deg`, '--gone': `${100 - share.kept}%` } as CSSProperties}>
        <Themed file="front-c-ring-desk" narrow="front-c-ring-phone" width={680} height={680} className={styles.roof} />
      </div>

      <div className={styles.words}>
        <div className={styles.top}>
          <h2 id={id}>Where each dollar goes</h2>
          <p className={styles.company}><Link href="/stocks/AAPL" prefetch={false}>Apple Inc.</Link> <span>AAPL</span></p>
        </div>
        <div className={styles.card} data-cut>
          <i className={styles.lead} aria-hidden="true" />
          <div className={styles.cardHead}><h3>Net income</h3><span>FY{share.year}</span></div>
          <p className={styles.amount} aria-live="polite">{money(share.net)}</p>
          <p className={styles.means}>What was left after every cost, interest and tax.</p>
          <p className={styles.facts}>{change === null ? null : <span>{change < 0 ? '−' : ''}{Math.abs(change)}% against the year before.</span>} <span>{share.kept.toFixed(1)}% of sales.</span></p>
          <div className={styles.years} role="radiogroup" aria-label="Net income by year" onKeyDown={walk}>
            {SHARES.map(({ year, net }, order) => (
              <button key={year} type="button" role="radio" aria-checked={order === chosen} tabIndex={order === chosen ? 0 : -1} aria-label={`${year}, ${money(net)}`} onClick={() => setChosen(order)} onPointerEnter={(event) => { if (event.pointerType === 'mouse') setChosen(order) }} style={{ '--tall': net / MOST, '--order': order } as CSSProperties}>
                <i />{(year - 2010) % 4 ? null : <span>’{`${year}`.slice(2)}</span>}
              </button>
            ))}
          </div>
        </div>
        <Link href="/stocks/AAPL/financials" prefetch={false} className={`${buttonClass({ variant: 'secondary' })} ${styles.open}`}>Open Apple</Link>
      </div>
    </div>
  )
}
