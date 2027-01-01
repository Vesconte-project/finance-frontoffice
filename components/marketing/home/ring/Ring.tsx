'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { companyHref } from '@/lib/instruments/href'
import { companyTabs } from '@/lib/instruments/kinds'
import { buttonClass } from '@/components/ui/Button'
import Themed from '../Themed'
import styles from './Ring.module.css'
import { NAMES, SHARES } from './shares'

const LAST = SHARES.length - 1
const MOST = Math.max(...SHARES.map(({ net }) => net))

/** The page of the site that has this: the company's financials. */
const PAGE = companyHref('AAPL', 'financials')

/** Rounded as a whole number first: 8,235 million is $8.24B, as on the company's page. */
const money = (millions: number) => (millions >= 10000 && millions < 100000 ? `$${(Math.round(millions / 100) / 10).toFixed(1)}B` : `$${(Math.round(millions / 10) / 100).toFixed(2)}B`)

/** Hundredths of a turn from the top, clockwise, as degrees; and a point there, from the middle of the ring. */
const at = (hundredth: number, r: number) => {
  const angle = (hundredth / 50 - 0.5) * Math.PI
  return { x: r * Math.cos(angle), y: r * Math.sin(angle) }
}

/** The ring's own measures on its plate: the outer edge of the roof is 333 units from the middle, the inner one 248. */
const ROOF = { out: 333, in: 248 }
const MIDDLE = (ROOF.out + ROOF.in) / 2

type Share = (typeof SHARES)[number]

/** Where the middle of what was kept is, in hundredths of a turn: towards the window. */
const FACES = 75
/** The part of the roof that was kept, along its outer edge and back along the inner one: for paper, which has no mask that turns. */
const sector = (kept: number) => {
  const arc = Array.from({ length: 25 }, (_, step) => FACES + kept * (step / 24 - 0.5))
  const edge = [...arc.map((turn) => at(turn, 49.3)), ...arc.reverse().map((turn) => at(turn, 36.3))]
  return `polygon(${edge.map(({ x, y }) => `${(50 + x).toFixed(2)}% ${(50 + y).toFixed(2)}%`).join(', ')})`
}
/** How far the drawing reaches from the middle of the ring. */
const SIZE = 520

type Word = { x: number; y: number; side: 'start' | 'middle' | 'end' }

/** On a wide screen a word stands off the middle of its part; the last one a little above it, clear of the line to the window. */
const beside = (order: number, hundredth: number): Word => {
  const { x, y } = at(order === 3 ? hundredth + 9 : hundredth, ROOF.out + 38)
  return { x, y, side: Math.abs(x) < 90 ? 'middle' : x > 0 ? 'start' : 'end' }
}

/** On an upright one the ring stands at the right, so the first word is in the corner over it. */
const upright = (order: number, hundredth: number): Word => {
  if (order === 0) return { x: 355, y: -318, side: 'end' }
  const { x, y } = at(order === 3 ? hundredth + 5 : hundredth, ROOF.out + (order === 3 ? 42 : 58))
  return { x, y, side: Math.abs(x) < 90 ? 'middle' : x > 0 ? 'start' : 'end' }
}

/**
 * On a phone the ring takes the whole width, and each word has a corner of its own in every year: what was kept and the cost
 * of sales over the ring, the other two under it, on one line; the left one beside the line that goes down to the window.
 * Only the cuts move.
 */
const CORNERS: readonly Word[] = [
  { x: 385, y: -348, side: 'end' },
  { x: 385, y: 366, side: 'end' },
  { x: -290, y: 366, side: 'start' },
  { x: -385, y: -348, side: 'start' },
]

/** The ring divided. The words have a place of their own on each kind of screen. */
function Division({ share }: { share: Share }) {
  const kept = share.parts[3]
  const from = FACES + kept / 2
  const parts = share.parts.map((much, order, all) => ({ much, whole: `${share.whole[order]}%`, name: NAMES[order], start: from + all.slice(0, order).reduce((sum, one) => sum + one, 0) }))
  return (
    <svg className={styles.division} viewBox={`${-SIZE} ${-SIZE} ${2 * SIZE} ${2 * SIZE}`} data-cut role="img" aria-label={parts.map(({ whole, name }) => `${whole} ${name.toLowerCase()}`).join(', ')}>
      <circle className={styles.veil} r={MIDDLE} strokeWidth={ROOF.out - ROOF.in + 6} pathLength="100" strokeDasharray={`${100 - kept} ${kept}`} transform={`rotate(${from * 3.6 - 90})`} />
      <g className={styles.ticks}>
        {Array.from({ length: 100 }, (_, order) => (
          <line key={order} x1={ROOF.out + 9} x2={ROOF.out + (order % 10 ? 15 : 21)} data-kept={order >= 100 - share.whole[3] || undefined} transform={`rotate(${(from + order + 0.5) * 3.6 - 90})`} />
        ))}
      </g>
      {parts.map(({ name, much, whole, start }, order) => (
        <g key={name} className={styles.part} data-kept={order === 3 || undefined} style={{ '--order': order } as CSSProperties}>
          <line x1={ROOF.in - 8} x2={ROOF.out + 26} transform={`rotate(${start * 3.6 - 90})`} />
          {([['wide', beside], ['tall', upright], ['phone', (order: number) => CORNERS[order]]] as const).map(([screen, place]) => {
            const { x, y, side } = place(order, start + much / 2)
            return (
              <text key={screen} className={styles[screen]} x={x} y={y} textAnchor={side}>
                <tspan className={styles.much}>{whole}</tspan>
                <tspan x={x} dy="1.35em">{name}</tspan>
              </text>
            )
          })}
        </g>
      ))}
    </svg>
  )
}

/** How many of the first years only a wide window has room for: a bar is as wide as a finger needs. */
const EARLY = 8

/**
 * Apple's head office is a ring, and the ring is a year of its sales: what each cost took lies in the dark, what was kept
 * is in the light. From there a line goes to the company's own page, where any other year divides the building again.
 */
export default function Ring({ id, assistant }: { id: string; assistant: boolean }) {
  const [chosen, setChosen] = useState(LAST)
  /** The year a mouse rests on: it is only looked at, and the chosen one comes back when the mouse goes. */
  const [passed, setPassed] = useState<number>()
  const row = useRef<HTMLDivElement>(null)
  /** Where the window gets too narrow for the chosen year, the first that fits is chosen: the Tab key needs one to come to. */
  useEffect(() => {
    const years = row.current
    if (!years || chosen >= EARLY) return
    const fit = new ResizeObserver(() => { if (!years.querySelector<HTMLElement>('[aria-checked="true"]')?.offsetParent) setChosen(EARLY) })
    fit.observe(years)
    return () => fit.disconnect()
  }, [chosen])
  const shown = passed ?? chosen
  const share = SHARES[shown]
  const [cost, running, , kept] = share.parts
  const from = SHARES[shown - 1]
  const change = from ? Math.round((100 * (share.net - from.net)) / from.net) : null
  /** The years are one stop of the Tab key; the arrows go from one to the next of those the window has room for. */
  const walk = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, Home: -LAST, End: LAST }[event.key]
    if (by === undefined) return
    event.preventDefault()
    const years = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')].filter((year) => year.offsetParent)
    const next = years[Math.min(Math.max(years.findIndex((year) => year.ariaChecked === 'true') + by, 0), years.length - 1)]
    setPassed(undefined)
    setChosen(Number(next.dataset.order))
    next.focus()
  }
  /** A mouse looks at the years it passes; a finger, which has to touch them, chooses. */
  const slide = ({ clientX, clientY, pointerType, buttons }: PointerEvent) => {
    if (pointerType !== 'mouse' && !buttons) return
    const year = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>('[data-order]')
    if (year) (pointerType === 'mouse' ? setPassed : setChosen)(Number(year.dataset.order))
  }

  return (
    <div className={styles.board} style={{ '--cost': `${cost}%`, '--running': `${cost + running}%`, '--all': `${100 - kept}%` } as CSSProperties}>
      <h2 id={id}>Where Apple’s <span>dollar goes</span></h2>
      <div className={styles.picture}>
        <div className={styles.ground}>
          <Themed file="apple-park-desk" width={1920} height={372} className={`${styles.north} ${styles.desk}`} alt="Apple Park from straight above, from a laser survey: a round building among trees and paths." />
          <Themed file="apple-park-desk-south" width={1920} height={484} className={`${styles.south} ${styles.desk}`} />
          <Themed file="apple-park-tablet" narrow="apple-park-phone" width={640} height={188} className={`${styles.north} ${styles.hand}`} alt="Apple Park from straight above, from a laser survey: a round building among trees and paths." />
          <Themed file="apple-park-tablet-south" narrow="apple-park-phone-south" width={640} height={314} className={`${styles.south} ${styles.hand}`} />
        </div>
        <Division share={share} />
        <div className={styles.lit} data-cut style={{ '--from': `${(FACES + kept / 2) * 3.6}deg`, '--gone': `${100 - kept}%`, '--sector': sector(kept) } as CSSProperties}>
          <Themed file="ring-desk" narrow="ring-phone" width={680} height={680} className={styles.roof} />
        </div>
      </div>

      <div className={styles.words} data-cut>
        <i className={styles.lead} aria-hidden="true" />
        <div className={styles.window} role="group" aria-label="Apple on Vesconte">
          <div className={styles.bar} aria-hidden="true">
            <span className={styles.dots}><i /><i /><i /></span>
            <span className={styles.address}>vesconte.com<b>{PAGE}</b></span>
          </div>
          <div className={styles.company}><i aria-hidden="true" /><h3>Apple Inc.</h3><span>AAPL</span></div>
          <nav className={styles.tabs} aria-label="Apple’s pages">
            {companyTabs(assistant).map((tab) => {
              const href = companyHref('AAPL', tab.key)
              return <Link key={tab.key} href={href} prefetch={false} data-open={href === PAGE || undefined}>{tab.label}</Link>
            })}
          </nav>
          <div className={styles.page}>
            <div>
              <div className={styles.head}><h4>Net income</h4><span>FY{share.year}</span></div>
              <p className={styles.amount} aria-live="polite">{money(share.net)}</p>
              <p className={styles.means}>What was left after every cost, interest and tax.</p>
              <p className={styles.facts}>{change === null ? 'The first year here.' : `${change < 0 ? 'Down' : 'Up'} ${Math.abs(change)}% on the year before.`}</p>
            </div>
            <div ref={row} className={styles.years} role="radiogroup" aria-label="Net income by year" onKeyDown={walk} onPointerDown={slide} onPointerMove={slide} onPointerLeave={() => setPassed(undefined)}>
              {SHARES.map(({ year, net }, order) => (
                <button key={year} type="button" role="radio" aria-checked={order === chosen} tabIndex={order === chosen ? 0 : -1} aria-label={`${year}, ${money(net)}`} data-order={order} data-shown={order === shown || undefined} data-early={order < EARLY || undefined} onClick={() => setChosen(order)} style={{ '--tall': net / MOST } as CSSProperties}>
                  <i />{year % 2 ? null : <span>’{`${year}`.slice(2)}</span>}
                </button>
              ))}
            </div>
          </div>
        </div>
        <Link href={PAGE} prefetch={false} className={`${buttonClass({ variant: 'secondary' })} ${styles.open}`}>Open Apple</Link>
      </div>
    </div>
  )
}
