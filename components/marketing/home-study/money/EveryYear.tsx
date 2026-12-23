'use client'

import { useMemo, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import CurrencyWord from './CurrencyWord'
import { CLOSED_YEARS, OPEN_TO, OPEN_YEAR, YEARS, currencyOf, signed, steps, tickName, yearName, yearReading } from './money-data'
import { useMoney } from './MoneyChoice'
import plot from './Plot.module.css'
import styles from './EveryYear.module.css'

const COUNT = YEARS.length

/**
 * Every year since 2016, as the distance between its two answers: a column each where
 * there is room, a line each on a phone. The distance takes the colour of the currency
 * ahead, so the count in the heading can be checked by eye. Pressing a year makes it
 * the year of the whole page.
 */
export default function EveryYear() {
  const { currency, year, choose } = useMoney()
  const { runtime, reducedMotion } = useScrollRuntime()
  const { plural } = currencyOf(currency)
  const readings = useMemo(() => YEARS.map((each) => yearReading({ currency, year: each })), [currency])
  const years = useRef<HTMLDivElement>(null)
  const ends = readings.flatMap(({ usd, own }) => [usd, own]), least = Math.min(0, ...ends), most = Math.max(...ends)
  const place = (value: number) => ((value - least) / (most - least)) * 100
  const better = readings.filter(({ year: each, usd, own }) => each !== OPEN_YEAR && own > usd).length
  const last = readings[COUNT - 1]

  const onKeyDown = (event: KeyboardEvent) => {
    const from = YEARS.indexOf(year)
    const next = { ArrowRight: from + 1, ArrowDown: from + 1, ArrowLeft: from - 1, ArrowUp: from - 1, Home: 0, End: COUNT - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    const to = (next + COUNT) % COUNT
    choose({ year: YEARS[to] })
    years.current?.querySelectorAll<HTMLElement>('[role="radio"]')[to]?.focus({ preventScroll: true })
  }

  return (
    <section className={styles.every} aria-labelledby="money-every">
      <h2 id="money-every" className={styles.title}>
        <span className={plot.clear} data-field-obstacle="">
          In {better} of the last {CLOSED_YEARS.length}{'\u00a0'}full years, the same shares did better in{'\u00a0'}<CurrencyWord after="." />
        </span>
      </h2>
      <div className={styles.comb} data-field-obstacle="">
        <div className={styles.scale} aria-hidden="true">
          {steps(least - 0.02, most + 0.02, 0.2).map((tick) => (
            <span key={tick.toFixed(2)} data-base={tickName(tick) === '0%' ? '' : undefined} className={plot.tick} style={{ top: `${100 - place(tick)}%` }}><span>{tickName(tick)}</span></span>
          ))}
        </div>
        <p
          className={styles.names}
          style={{ '--middle': 100 - place((last.usd + last.own) / 2), '--half': Math.abs(place(last.usd) - place(last.own)) / 2, '--side': last.usd >= last.own ? 1 : -1 } as CSSProperties}
          aria-hidden="true"
        >
          <span>in dollars</span><span>in {plural}</span>
        </p>
        <div ref={years} className={styles.years} role="radiogroup" aria-label="Year" onKeyDown={onKeyDown}>
          {readings.map((reading) => (
            <button
              key={reading.year}
              type="button"
              role="radio"
              aria-checked={reading.year === year}
              tabIndex={reading.year === year ? 0 : -1}
              aria-label={`${yearName(reading.year)}: ${signed(reading.usd)} in dollars, ${signed(reading.own)} in ${plural}`}
              className={styles.year}
              data-ahead={reading.own > reading.usd ? 'own' : 'usd'}
              data-open={reading.year === OPEN_YEAR ? '' : undefined}
              style={{ '--usd': place(reading.usd), '--own': place(reading.own), '--zero': place(0) } as CSSProperties}
              onClick={() => choose({ year: reading.year })}
            >
              <b>{reading.year}{reading.year === OPEN_YEAR ? <small> {OPEN_TO}</small> : null}</b>
              <i className={styles.track}><i /><i /><i /></i>
              <span>{signed(reading.usd)}</span>
              <span>{signed(reading.own)}</span>
            </button>
          ))}
        </div>
      </div>
      <button type="button" className={styles.up} data-field-obstacle="" onClick={() => runtime.scrollTo(0, { smooth: !reducedMotion })}>
        See {year} above
        <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 10.5v-9M2 5.25 6 1.5l4 3.75" /></svg>
      </button>
    </section>
  )
}
