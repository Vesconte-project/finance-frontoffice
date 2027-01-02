'use client'

import { useId, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { ChartLegend } from '@/components/charts/chartKit'
import { domainOf, niceTicks, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { HomeView, PastView } from '@/lib/instruments/home-costs'
import styles from './Homes.module.css'

/** The charts of buying a home. They are placed in percent of their own box, so they are there from the first paint and nothing moves as they are measured. */

const at = (left: number, top?: number) => ({ left: `${left}%`, ...(top === undefined ? {} : { top: `${top}%` }) }) as CSSProperties
const path = (points: readonly (readonly [number, number])[]) => points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join('')
/** From the least to the most of some values, to round lines beyond both. */
function scaled(values: readonly number[], limit: number) {
  const [low, high] = domainOf([0, ...values], 0), ticks = niceTicks(low, high, limit), step = ticks.length > 1 ? ticks[1] - ticks[0] : high - low || 1
  const from = Math.floor(low / step + 1e-9) * step, to = Math.ceil(high / step - 1e-9) * step
  return { ticks: Array.from({ length: Math.round((to - from) / step) + 1 }, (_, index) => from + index * step), y: scaleOf(from, to, 100, 0) }
}
/** A finger that goes up or down scrolls the page, and one that goes across drags. */
const ACROSS = 6
/** The part of the box under a pointer that is pressed, or drags. */
function useDrag(onMove: (part: number) => void) {
  const from = useRef<number | null>(null), drags = useRef(false)
  const move = (event: PointerEvent<HTMLElement>) => { const box = event.currentTarget.getBoundingClientRect(); onMove(Math.min(1, Math.max(0, (event.clientX - box.left) / box.width))) }
  const leave = () => { from.current = null; drags.current = false }
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button) return
      from.current = event.clientX
      drags.current = event.pointerType !== 'touch'
      event.currentTarget.setPointerCapture(event.pointerId)
      if (drags.current) move(event)
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => { if (from.current === null) return; if (Math.abs(event.clientX - from.current) > ACROSS) drags.current = true; if (drags.current) move(event) },
    onPointerUp: (event: PointerEvent<HTMLElement>) => { if (from.current !== null) move(event); leave() }, onPointerCancel: leave,
  }
}
const KEYS: Readonly<Record<string, number>> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5, Home: -Infinity, End: Infinity }
const onKeys = (event: KeyboardEvent, value: number, least: number, most: number, change: (value: number) => void) => {
  const by = KEYS[event.key]
  if (by === undefined || event.metaKey || event.ctrlKey || event.altKey) return
  event.preventDefault()
  change(Math.min(most, Math.max(least, value + by)))
}

const Lines = ({ ticks, y, write }: { ticks: readonly number[]; y: (value: number) => number; write: (value: number) => string }) => ticks.map((tick) => <span key={tick} className={styles.line} data-zero={Math.abs(tick) < 1e-9 || undefined} style={{ top: `${y(tick)}%` }}><b>{write(tick)}</b></span>)

/** What each has left by the year the home is sold in. The year is dragged, or moved with the arrow keys. */
export function TodayChart({ view: { owner, renter, band, last, years, crossing, unit, amount, legend }, onYears }: { view: HomeView['today']; onYears: (years: number) => void }) {
  const x = (year: number) => (100 * year) / last, { ticks, y } = scaled([...owner, ...renter, ...band.flatMap(({ low, high }) => [low, high])], 5)
  const drag = useDrag((part) => { const year = Math.max(1, Math.round(part * last)); if (year !== years) onYears(year) })
  const edge = (key: 'low' | 'high') => band.map((one) => [x(one.year), y(one[key])] as const), marks = Array.from({ length: last / 5 }, (_, index) => (index + 1) * 5).filter((year) => Math.abs(year - years) > 2)
  return (
    <div className={styles.chart}>
      <ChartLegend items={[{ key: 'owner', label: legend.owner, look: 'measure' }, ...(legend.band ? [{ key: 'band', label: legend.band, look: 'band' as const }] : []), { key: 'renter', label: legend.renter, look: 'reference' }]} />
      <div
        className={styles.plot} data-chart="today" data-swipe-ignore="" role="slider" tabIndex={0} aria-label="Year the home is sold" aria-valuemin={1} aria-valuemax={30} aria-valuenow={years}
        aria-valuetext={`Year ${years}: owner ${amount(owner[years])}, renter ${amount(renter[years])}`} onKeyDown={(event) => onKeys(event, years, 1, 30, onYears)}
      >
        <div className={styles.canvas} {...drag}>
          <Lines ticks={ticks} y={y} write={(value) => formatAxisValue(value, unit)} />
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {band.length > 1 ? <path className={styles.band} d={`${path(edge('high'))}${path(edge('low').reverse()).replace('M', 'L')}Z`} /> : null}
            {band.length > 1 ? (['high', 'low'] as const).map((key) => <path key={key} className={styles.edge} d={path(edge(key))} />) : null}
            <path className={styles.owner} d={path(owner.map((value, year) => [x(year), y(value)]))} />
            <path className={styles.renter} d={path(renter.map((value, year) => [x(year), y(value)]))} />
          </svg>
          {crossing === null ? null : <span className={styles.crossing} style={at(x(crossing))} />}
          <span className={styles.marker} style={at(x(years))}><i style={{ top: `${y(owner[years])}%` }} /></span>
        </div>
        <div className={styles.years} aria-hidden="true">
          {years > 2 ? <span data-first="" style={at(0)}>Now</span> : null}
          {marks.map((year) => <span key={year} data-last={year === last || undefined} style={at(x(year))}><em>Year </em>{year}</span>)}
          <span data-now="" data-last={years === last || undefined} data-first={years < 2 || undefined} style={at(x(years))}>Year {years}</span>
        </div>
      </div>
    </div>
  )
}

const POINTS = { kind: 'percent', decimals: 0 } as const
/** How much more the owner had than the renter, by the year of buying. A year is pressed, or reached with the arrow keys. */
export function PastChart({ view: { items, highIn, chosen, about }, onYear }: { view: PastView; onYear: (year: number) => void }) {
  const { ticks, y } = scaled(items.flatMap(({ difference }) => (difference === null ? [] : [difference])), 4), wide = 100 / items.length, zero = y(0), index = items.findIndex(({ year }) => year === chosen), one = items[index]
  const drag = useDrag((part) => { const { year } = items[Math.min(items.length - 1, Math.floor(part * items.length))]; if (year !== chosen) onYear(year) })
  const write = (value: number) => formatSignedInstrumentValue(value, POINTS), says = (difference: number) => (Math.round(difference) === 0 ? 'both had the same' : `${difference > 0 ? 'the owner' : 'the renter'} had ${write(Math.abs(difference)).replace('+', '')} of the price more`)
  const marks = useId(), few = items.length <= 14, every = few ? 1 : 5
  return (
    <div className={styles.chart}>
      <ChartLegend label="Columns" items={[{ key: 'owner', label: 'Owner had more', look: 'box' }, { key: 'renter', label: 'Renter had more', look: 'quietBox' }, ...(highIn ? [{ key: 'high', label: 'Year of inflation above 5%', look: 'ink' as const }] : [])]} />
      {highIn ? <span id={marks} className="sr-only">{`Years of inflation above 5%: ${highIn}`}</span> : null}
      <div
        className={styles.plot} data-chart="past" data-swipe-ignore="" data-many={items.length > 48 ? 'most' : few ? undefined : 'many'} role="slider" tabIndex={0} aria-label={`${about}, by year of buying`} aria-describedby={highIn ? marks : undefined} aria-valuemin={items[0].year} aria-valuemax={items[items.length - 1].year} aria-valuenow={chosen}
        aria-valuetext={`Bought in ${chosen}: ${one.gap ? `${one.gap.said.toLowerCase()}${one.gap.why ? `, ${one.gap.why}` : ''}` : says(one.difference)}${one.high ? ', year of inflation above 5%' : ''}`} onKeyDown={(event) => onKeys(event, index, 0, items.length - 1, (next) => onYear(items[next].year))}
      >
        <div className={styles.canvas} {...drag}>
          <span className={styles.lit} style={{ left: `${index * wide}%`, width: `${wide}%` }} />
          <Lines ticks={ticks} y={y} write={write} />
          {items.map(({ year, difference }, place) => { if (difference === null) return <span key={year} data-empty="" className={styles.gap} style={{ left: `${place * wide}%`, width: `${wide}%` }} />; const top = y(difference), up = difference >= 0; return <span key={year} className={styles.bar} data-quiet={!up || undefined} style={{ left: `${place * wide}%`, width: `${wide}%`, top: `${Math.min(top, zero)}%`, height: `${Math.abs(top - zero)}%` }}><b>{write(difference).replace(/[+%]/g, '')}</b></span> })}
        </div>
        {highIn ? <div className={styles.inflation} aria-hidden="true">{items.map(({ year, high }, place) => (high ? <i key={year} style={{ left: `${place * wide}%`, width: `${wide + 0.05}%` }} /> : null))}</div> : null}
        <div className={styles.years} aria-hidden="true">
          {items.map(({ year }, place) => (year === chosen ? <span key={year} data-now="" style={at((place + 0.5) * wide)}>{year}</span> : year % every === 0 && Math.abs(place - index) * wide > (few ? 0 : 5) ? <span key={year} data-between={(few ? place % 2 : year % 10) !== 0 || undefined} data-near={Math.abs(place - index) * wide < 14 || undefined} style={at((place + 0.5) * wide)}>{year}</span> : null))}
        </div>
      </div>
    </div>
  )
}

/** What each had, year by year, of the home of one year. */
export function PastLines({ owner, renter, from, to }: { owner: readonly number[]; renter: readonly number[]; from: number; to: number }) {
  const [low, high] = domainOf([...owner, ...renter], 0.04), y = scaleOf(low, high, 100, 0), line = (values: readonly number[]) => path(values.map((value, year) => [(100 * year) / (values.length - 1), y(value)]))
  return (
    <div className={styles.pastLines}>
      <ChartLegend items={[{ key: 'owner', label: 'Owner', look: 'measure' }, { key: 'renter', label: 'Renter who invests', look: 'reference' }]} />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path className={styles.owner} d={line(owner)} /><path className={styles.renter} d={line(renter)} /></svg>
      <div aria-hidden="true"><span>{from}</span><span>{to}</span></div>
    </div>
  )
}

/** A year of rent over the price, today and where both have the same, on one scale. The figures are in the table over it. */
export function RentDots({ rows, worked }: { rows: readonly { name: string; rent: number; even: number | null }[]; /** The rents are parts of one that was worked out, and nobody's of today. */ worked: boolean }) {
  const values = rows.flatMap(({ rent, even }) => (even === null ? [rent] : [rent, even])), [low, high] = [Math.floor(Math.min(...values) - 0.2), Math.ceil(Math.max(...values) + 0.2)], x = scaleOf(Math.max(0, low), high, 0, 100), ticks = niceTicks(Math.max(0, low), high, 5)
  return (
    <div className={styles.dots} aria-hidden="true">
      <p>A year of rent, % of the price</p>
      <ChartLegend items={[{ key: 'rent', label: worked ? 'Rent in the table' : 'Rent today', look: 'measureDot' }, { key: 'even', label: 'Same for owner and renter', look: 'dot' }]} />
      <div className={styles.dotRows}>
        {rows.map(({ name, rent, even }) => (
          <div key={name}><span>{name}</span><div>{ticks.map((tick) => <u key={tick} style={at(x(tick))} />)}{even === null ? null : <><s style={{ left: `${Math.min(x(rent), x(even))}%`, width: `${Math.abs(x(rent) - x(even))}%` }} /><i style={at(x(even))} /></>}<i data-rent="" style={at(x(rent))} /></div></div>
        ))}
        <div><span /><div className={styles.dotTicks}>{ticks.map((tick) => <b key={tick} style={at(x(tick))}>{formatAxisValue(tick, POINTS)}</b>)}</div></div>
      </div>
    </div>
  )
}
