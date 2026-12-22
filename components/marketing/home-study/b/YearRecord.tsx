'use client'

import { memo, useEffect, useMemo, useRef, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { pointed, useAccountsReading } from './AccountsReading'
import { HEIGHT, LAST, LINES, YEARS, amountOf, heightOf, levelOf, money, percent, shareOf, stackOrder, type LineKey, type Unit } from './accounts'
import styles from './YearRecord.module.css'

/** The width of the drawing, and of the twenty equal columns in it. */
const RECORD = 640
const GAP = 3
const WIDTH = (RECORD - GAP * LAST) / YEARS.length
const PITCH = WIDTH + GAP

const SCALE = [100_000, 200_000, 300_000, 400_000]

const across = (x: number) => `${(x / RECORD) * 100}%`
const down = (y: number) => `${(y / HEIGHT) * 100}%`

/** The top of the columns a label ending at `index` stands over, and at least the first `reach` of them. */
function clear(index: number, unit: Unit, reach: number): number {
  const under = YEARS.slice(Math.max(0, index - reach + 1), Math.max(index + 1, reach))
  return HEIGHT - Math.max(...under.map((year) => heightOf(year, unit)))
}

/** Twenty years as columns; a block for each line, the chosen line along the baseline of all of them. */
const Columns = memo(function Columns({ unit, shown, line, near }: { unit: Unit; shown: number; line: LineKey; near: LineKey | null }) {
  const placed = useMemo(() => YEARS.map((year) => {
    const height = heightOf(year, unit)
    let at = HEIGHT - height
    const blocks = Object.fromEntries(stackOrder(line).map((key) => {
      const block = { top: at, height: shareOf(year, key) * height }
      at += block.height
      return [key, block]
    })) as Record<LineKey, { top: number; height: number }>
    return { height, blocks }
  }), [unit, line])

  return placed.map(({ height, blocks }, index) => (
    <g key={YEARS[index].fiscalYear} data-year={index === shown || undefined}>
      {LINES.map(({ key, role }) => {
        const block = blocks[key]
        return (
          <rect
            key={key}
            className={styles.block}
            data-line={key}
            data-role={role}
            data-state={key === line ? 'chosen' : key === near ? 'near' : undefined}
            x={index * PITCH}
            width={WIDTH}
            y={block.top.toFixed(2)}
            height={(block.height - Math.min(1, block.height * 0.2)).toFixed(2)}
          />
        )
      })}
      <rect className={styles.frame} x={index * PITCH} width={WIDTH} y={(HEIGHT - height).toFixed(2)} height={height.toFixed(2)} />
    </g>
  ))
})

/** Twenty years of accounts on one dollar scale. Pointing at a year shows it; a click, a drag or a key chooses it. */
export default function YearRecord({ unit }: { unit: Unit }) {
  const { picked, shown, line, near, setYear, preview } = useAccountsReading()
  const year = YEARS[shown]
  const chosen = YEARS[picked]
  const name = LINES.find((item) => item.key === line)!.name

  const yearAt = (event: { clientX: number; currentTarget: Element }) => {
    const box = event.currentTarget.getBoundingClientRect()
    return Math.min(LAST, Math.max(0, Math.floor(((event.clientX - box.left) / box.width * RECORD + GAP / 2) / PITCH)))
  }

  /**
   * The readings lie to the right, past the later years. A mouse that sweeps over them on its way does not read them:
   * the drawing goes back to the year it last rested on. Nor does a mouse that lies still while the page scrolls under it.
   */
  const mouse = useRef<{ x: number; time: number; rested: number | null; pass?: number; rest?: number }>({ x: 0, time: 0, rested: null })
  useEffect(() => {
    const state = mouse.current
    return () => { window.clearTimeout(state.pass); window.clearTimeout(state.rest) }
  }, [])
  const follow = (event: PointerEvent<HTMLButtonElement>) => {
    if (!pointed(event)) return
    const state = mouse.current
    const index = yearAt(event)
    const fast = Math.abs(event.clientX - state.x) > 1.2 * Math.max(1, event.timeStamp - state.time)
    state.x = event.clientX
    state.time = event.timeStamp
    window.clearTimeout(state.pass)
    window.clearTimeout(state.rest)
    state.rest = window.setTimeout(() => { state.rested = index }, 180)
    if (fast) state.pass = window.setTimeout(() => preview(index), 60)
    else preview(index)
  }
  const onLeave = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    const state = mouse.current
    window.clearTimeout(state.pass)
    window.clearTimeout(state.rest)
    preview(state.rested)
  }

  /** Where a finger came down; it reads the years only once it moves sideways, so a scroll changes nothing. */
  const finger = useRef<{ x: number; y: number; reading: boolean } | null>(null)
  const onMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse') return follow(event)
    const from = finger.current
    if (!from) return
    const x = Math.abs(event.clientX - from.x), y = Math.abs(event.clientY - from.y)
    if (!from.reading && x > 8 && x > y) from.reading = true
    if (from.reading) setYear(yearAt(event))
  }
  const onDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse') return
    finger.current = { x: event.clientX, y: event.clientY, reading: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const onRelease = () => { finger.current = null }
  const onClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (event.detail === 0) return
    mouse.current.rested = null
    setYear(yearAt(event))
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const next = event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? picked - 1
      : event.key === 'ArrowRight' || event.key === 'ArrowUp' ? picked + 1
        : event.key === 'Home' ? 0 : event.key === 'End' ? LAST : null
    if (next === null) return
    event.preventDefault()
    setYear(Math.min(LAST, Math.max(0, next)))
  }

  return (
    <div className={styles.record} data-unit={unit === 'Amount' ? 'amount' : 'share'}>
      <svg className={styles.drawing} viewBox={`0 0 ${RECORD} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {SCALE.map((value) => <path key={value} className={styles.scale} d={`M0,${HEIGHT - levelOf(value)}H${RECORD}`} />)}
        <Columns unit={unit} shown={shown} line={line} near={near} />
        <path className={styles.base} d={`M0,${HEIGHT}H${RECORD}`} />
      </svg>
      {SCALE.map((value, index) => (
        <span key={value} className={styles.value} data-taken={(index === 0 && shown <= 4) || undefined} style={{ top: down(HEIGHT - levelOf(value)) }} aria-hidden="true">${value / 1000}B{index === SCALE.length - 1 ? ' sales' : ''}</span>
      ))}
      <p
        className={styles.tag}
        style={{ '--x': across(shown * PITCH + WIDTH), '--y': down(clear(shown, unit, 2)), '--y-narrow': down(clear(shown, unit, 4)) } as CSSProperties}
        aria-hidden="true"
      >
        {unit === 'Amount' ? null : '100% = '}<strong>{money(year.sales)}</strong>
      </p>
      <button
        type="button"
        role="slider"
        className={styles.surface}
        aria-label="Fiscal year"
        aria-valuemin={YEARS[0].fiscalYear}
        aria-valuemax={YEARS[LAST].fiscalYear}
        aria-valuenow={chosen.fiscalYear}
        aria-valuetext={`${chosen.fiscalYear}: sales ${money(chosen.sales)}, ${name.toLowerCase()} ${money(amountOf(chosen, line))}, ${percent(shareOf(chosen, line))} of sales`}
        onPointerMove={onMove}
        onPointerDown={onDown}
        onPointerUp={onRelease}
        onPointerCancel={onRelease}
        onPointerLeave={onLeave}
        onClick={onClick}
        onKeyDown={onKeyDown}
      />
      <div className={styles.axis} aria-hidden="true">
        {YEARS.map((item, index) => (
          <span
            key={item.fiscalYear}
            data-shown={index === shown || undefined}
            data-beside={Math.abs(index - shown) === 1 || undefined}
            data-sparse={index % 4 === 0 || undefined}
            data-edge={index === 0 ? 'start' : index === LAST ? 'end' : undefined}
            style={{ left: across(index * PITCH + WIDTH / 2) }}
          >
            {index === shown ? item.fiscalYear : `’${String(item.fiscalYear).slice(2)}`}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Where the chosen column ends, as a part of the record's width: the split draws its level line from there. */
export const edgeOf = (index: number): number => (index * PITCH + WIDTH) / RECORD
