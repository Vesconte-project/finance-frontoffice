'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import SourcesLink from '../../next/sources/SourcesLink'
import Credit from '../../one/Credit'
import { AREAS, FLOOR, MIDDLES, PLATE } from './ground'
import Into from './Into'
import { Stop, useStop } from './Journey'
import styles from './Mine.module.css'
import { LAST, SALES } from './sales'
import Words from './Words'
import { WORDS } from './said'

const FILE = '/home-study/front-b-mine'
const YEARS = SALES.length
/** From one terrace to the next, in milliseconds, after the mine has gone dark. */
const STEP = 115
const DARK = 420
const TABS = ['Overview', 'Fundamentals', 'Financials', 'Valuation', 'Rankings', 'Events']

/** The mine and the company's sales are one drawing in two places: a terrace for each year, from the edge down to the floor. */
export default function Mine({ at }: { at: number }) {
  const { state, stands, play, still } = useStop(at)
  /** How many years are lit. All of them while the mine is seen alone. */
  const [lit, setLit] = useState(YEARS)
  /** The year the reader rests on, in the chart or in the mine. */
  const [rests, setRests] = useState<number | null>(null)

  useEffect(() => {
    if (!play || still) return
    let year = 0
    let timer = 0
    const next = () => {
      setLit(year)
      year += 1
      if (year <= YEARS) timer = window.setTimeout(next, year === 1 ? DARK : STEP)
    }
    timer = window.setTimeout(next, 0)
    return () => window.clearTimeout(timer)
  }, [play, still])

  const whole = lit === YEARS
  const shown = rests ?? (whole ? YEARS - 1 : Math.max(0, lit - 1))
  const rest = whole ? setRests : () => {}
  return (
    <Stop
      at={at}
      address="/stocks/FCX"
      label="The page of Freeport-McMoRan"
      title="front-b-company"
      words={<Words id="front-b-company" {...WORDS.company} />}
      credit={<Credit short={<>Bagdad mine, Arizona. Data: USGS. <SourcesLink id="bagdad-mine" of="Bagdad mine" /></>}>Freeport-McMoRan’s Bagdad mine, Arizona. Data: U.S. Geological Survey. <SourcesLink id="bagdad-mine" of="Bagdad mine" /></Credit>}
      place={<Into><Ground lit={lit} rests={rests} shown={shown} speaks={state === 'open' && play} onRest={rest} /></Into>}
      front={<Line here={stands && state === 'open' && whole && shown === YEARS - 1} />}
    >
      <CompanyPage lit={state === 'bar' && !play ? 0 : lit} shown={shown} rests={rests} onRest={rest} />
    </Stop>
  )
}

type Read = { lit: number; rests: number | null; onRest: (year: number | null) => void; shown: number }

function Ground({ lit, rests, shown, speaks, onRest }: Read & { speaks: boolean }) {
  const [x, y] = MIDDLES[shown]
  return (
    <div className={styles.ground} data-ground>
      <div className={styles.plate}>
        {(['light', 'dark'] as const).map((theme) => (
          <picture key={theme} className={styles[theme]}>
            <source media="(max-width: 959px)" srcSet={`${FILE}-small-${theme}.avif`} />
            <img src={`${FILE}-wide-${theme}.avif`} width={PLATE.width} height={PLATE.height} alt="" loading="lazy" decoding="async" />
          </picture>
        ))}
        <svg viewBox={`0 0 ${PLATE.width} ${PLATE.height}`} className={styles.terraces} aria-hidden="true" onPointerLeave={() => onRest(null)}>
          {AREAS.map((area, year) => (
            <path
              key={area.slice(0, 24)}
              fillRule="evenodd"
              d={area + (AREAS[year + 1] ?? '')}
              data-dark={year >= lit ? 'not-yet' : rests !== null && rests !== year ? 'other' : undefined}
              onPointerEnter={() => onRest(year)}
            />
          ))}
          <text className={styles.year} x={x} y={y} dy=".34em" textAnchor="middle" data-here={speaks ? '' : undefined}>{SALES[shown].year}</text>
        </svg>
        <i className={styles.floor} data-floor style={{ '--x': FLOOR[0], '--y': FLOOR[1] } as React.CSSProperties} />
      </div>
    </div>
  )
}

/** How far from the middle of the year on the floor the line begins. */
const CLEAR = 27

/** The gold line from the floor of the mine to the last amount in the window. It lies over both. */
function Line({ here }: { here: boolean }) {
  const ref = useRef<SVGSVGElement>(null)
  const [way, setWay] = useState('')
  useLayoutEffect(() => {
    const svg = ref.current
    if (!here || !svg) return
    const measure = () => {
      const box = svg.getBoundingClientRect()
      const stop = svg.closest('section')
      const floor = stop?.querySelector('[data-place] [data-floor]')?.getBoundingClientRect()
      const amount = stop?.querySelector('[data-amount]')?.getBoundingClientRect()
      const frame = amount && stop?.querySelector('[role="group"]')?.getBoundingClientRect()
      const view = stop?.querySelector('[data-place]')?.firstElementChild?.getBoundingClientRect()
      if (!view || !floor || !amount || !frame) return
      // The place may still be on its last bit of way: what counts is where the floor is in it.
      const from = { x: floor.left - box.left, y: floor.top - view.top }
      const to = { x: amount.left - box.left - 9, y: amount.top + amount.height / 2 - box.top }
      const points = frame.left > from.x
        // Beside the mine: level with the amount, and to it.
        ? [[from.x + CLEAR, from.y], [from.x + CLEAR + Math.abs(to.y - from.y), to.y], [to.x, to.y]]
        // Under it: down to the page, and along its edge.
        : [[from.x - CLEAR, from.y], [frame.left - box.left + 9 + 14, from.y], [frame.left - box.left + 9, from.y + 14], [frame.left - box.left + 9, to.y], [to.x + 3, to.y]]
      setWay(`M${points.map((point) => point.map((value) => value.toFixed(1)).join(' ')).join('L')}`)
    }
    // On a phone the mine makes room for the page first (Mine.module.css).
    const timer = window.setTimeout(measure, window.matchMedia('(max-width: 959px), (max-aspect-ratio: 1/1)').matches ? 660 : 0)
    window.addEventListener('resize', measure)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('resize', measure)
    }
  }, [here])
  return (
    <svg ref={ref} className={styles.line} aria-hidden="true" data-here={here && way ? '' : undefined}>
      <path className={styles.under} pathLength="1" d={way} />
      <path pathLength="1" d={way} />
    </svg>
  )
}

const HIGH = 28
const share = (amount: number) => `${(amount / HIGH) * 100}%`

/** The page of the company as the site has it, at "Fundamentals". */
function CompanyPage({ lit, shown, rests, onRest }: Read) {
  const { year, says } = SALES[shown]
  const last = shown === YEARS - 1
  const key = (event: React.KeyboardEvent) => {
    const to = { ArrowLeft: shown - 1, ArrowRight: shown + 1, Home: 0, End: YEARS - 1 }[event.key]
    if (to === undefined) return
    event.preventDefault()
    onRest(Math.min(YEARS - 1, Math.max(0, to)))
  }
  return (
    <div className={styles.company}>
      <header>
        <p className={styles.name}>Freeport-McMoRan, Inc. <span>FCX</span></p>
        <ul className={styles.tabs}>{TABS.map((tab) => <li key={tab} data-on={tab === 'Fundamentals' ? '' : undefined}>{tab}</li>)}</ul>
      </header>
      <h3>Revenue</h3>
      <p className={styles.amount}><strong data-amount>{last ? LAST : says}</strong> <span>in sales {last ? 'last year' : `in ${year}`}</span></p>
      <div className={styles.card}>
        <div className={styles.chart} role="group" tabIndex={0} aria-label="Reported revenue by fiscal year, 2011 to 2025. Arrow keys move between years." onKeyDown={key} onBlur={() => onRest(null)} onPointerLeave={() => onRest(null)}>
          {SALES.map(({ year: of, parts }, index) => (
            <div key={of} className={styles.column} data-lit={index < lit ? '' : undefined} data-other={rests !== null && rests !== index ? '' : undefined} onPointerEnter={() => onRest(index)}>
              <div className={styles.bar}>
                {parts.length === 1
                  ? <i className={styles.solid} style={{ height: share(parts[0]) }} />
                  : parts.map((part, quarter) => <i key={quarter} data-quarter={quarter + 1} style={{ height: share(part) }} />)}
              </div>
              <span data-odd={index % 2 ? '' : undefined}>{of}</span>
            </div>
          ))}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{rests === null ? '' : `${year}: ${says}`}</p>
    </div>
  )
}
