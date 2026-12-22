'use client'

import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import Link from 'next/link'
import { placeReading } from '@/lib/chart-measure'
import { offersChoice } from '@/lib/choice'
import { stepInGrid } from '@/lib/instruments/charts-time-geometry'
import styles from './timeKit.module.css'

/**
 * The parts the charts of time, ranges and distributions share: the reading at a mark, the
 * legend, the date slider, the table for a screen reader, and moving by keyboard.
 */

export type MarkLook = 'measure' | 'ink' | 'quiet' | 'reference' | 'expected' | 'down' | 'band' | 'outer' | 'outline' | 'faint' | 'dot' | 'ring' | 'inkRing'

export type ReadingRow = { key: string; label?: string; value: ReactNode; look?: MarkLook; note?: string }

/** What a mark says, beside it. `href` adds a way on, for a tap that cannot hover first. */
export function Reading({ at, bounds, title, rows, note, href }: {
  at: { x: number; y: number }
  bounds: { width: number; height: number }
  title: ReactNode
  rows: readonly ReadingRow[]
  note?: ReactNode
  href?: string
}) {
  const [size, setSize] = useState({ width: 160, height: 64 })
  // Its own size decides where it fits, measured before paint.
  const measure = useCallback((element: HTMLDivElement | null) => {
    if (!element) return
    const { offsetWidth: width, offsetHeight: height } = element
    setSize((current) => (current.width === width && current.height === height ? current : { width, height }))
  }, [])
  return (
    <div ref={measure} className={styles.reading} style={placeReading(at, size, bounds, null)} data-open={href ? 'true' : undefined} data-chart-reading="">
      <ReadingBody title={title} rows={rows} note={note} href={href} />
    </div>
  )
}

/** The same words without the floating box, for a phone that keeps them under the plot. */
export function ReadingBody({ title, rows, note, href }: { title: ReactNode; rows: readonly ReadingRow[]; note?: ReactNode; href?: string }) {
  return (
    <>
      <p className={styles.readingTitle}>{title}</p>
      {rows.map((row) => (
        <p key={row.key} className={styles.readingRow}>
          {row.label ? <span>{row.look ? <i className={styles.swatch} data-look={row.look} aria-hidden="true" /> : null}{row.label}</span> : null}
          <strong>{row.value}</strong>
          {row.note ? <small>{row.note}</small> : null}
        </p>
      ))}
      {note ? <p className={styles.readingNote}>{note}</p> : null}
      {href ? <Link prefetch={false} href={href} className={styles.readingLink}>Open</Link> : null}
    </>
  )
}

/** Names what is drawn, never a value. */
export function ChartLegend({ items, label = 'Lines' }: { items: readonly { key: string; label: string; look: MarkLook }[]; label?: string }) {
  return (
    <ul className={styles.legend} aria-label={label}>
      {items.map((item) => <li key={item.key}><i className={styles.swatch} data-look={item.look} aria-hidden="true" />{item.label}</li>)}
    </ul>
  )
}

/** One step per date, oldest first. With one date there is nothing to choose, so nothing is drawn. */
export function DateSlider({ label, dates, index, onChange }: {
  /** What moves: "Curve on". */
  label: string
  /** Written dates. */
  dates: readonly string[]
  index: number
  onChange: (index: number) => void
}) {
  if (!offersChoice(dates)) return null
  const last = dates.length - 1
  return (
    <label className={styles.slider}>
      <span className={styles.sliderHead}><span>{label}</span> <strong>{dates[index]}</strong></span>
      <input
        type="range"
        min={0}
        max={last}
        step={1}
        value={index}
        aria-label={label}
        aria-valuetext={dates[index]}
        style={{ '--progress': `${(index / last) * 100}%` } as CSSProperties}
        onChange={(event) => onChange(Number(event.target.value))}
        data-swipe-ignore=""
      />
      <span className={styles.sliderEnds} aria-hidden="true"><span>{dates[0]}</span><span>{dates[last]}</span></span>
    </label>
  )
}

/** Every value as a table, built when it is first opened. */
export function ChartTable({ caption, head, rows }: { caption: string; head: readonly string[]; rows: () => readonly { key: string; cells: readonly ReactNode[] }[] }) {
  const [open, setOpen] = useState(false)
  return (
    <details className={styles.table} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>As a table</summary>
      {open ? (
        <div className={styles.tableScroll} tabIndex={0} role="region" aria-label={caption} data-lenis-prevent="">
          <table>
            <caption className="sr-only">{caption}</caption>
            <thead><tr>{head.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
            <tbody>
              {rows().map((row) => (
                <tr key={row.key}>{row.cells.map((cell, index) => (index === 0 ? <th key={index} scope="row">{cell}</th> : <td key={index}>{cell}</td>))}</tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </details>
  )
}

/** A press outside the chart ends a tap's reading. */
export function useDismiss<T extends HTMLElement>(active: boolean, clear: () => void) {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (!active) return
    const dismiss = (event: globalThis.PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) clear()
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [active, clear])
  return ref
}

/**
 * Reading along one line of places by keyboard, as `SeriesChart` does: arrows, Page Up and
 * Down, Home, End; Escape clears (null). Undefined for any other key. The first arrow
 * shows `rest`, the last place unless said otherwise.
 */
export function stepKey(event: KeyboardEvent, index: number | null, count: number, rest = count - 1): number | null | undefined {
  if (event.key === 'Escape') return null
  const at = index ?? rest
  const long = Math.max(1, Math.round(count / 20))
  const next = {
    ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1,
    PageDown: at - long, PageUp: at + long, Home: 0, End: count - 1,
  }[event.key]
  if (next === undefined) return undefined
  event.preventDefault()
  if (index === null && event.key.startsWith('Arrow')) return rest
  return Math.max(0, Math.min(count - 1, next))
}

/**
 * Reading a grid of cells: hover, tap or drag, and the arrow keys with one tab stop.
 * Cells carry `data-r` and `data-c`; spread `handlers` on the element `ref` is given to.
 */
export function useCells({ rows, columns, exists, rest }: { rows: number; columns: number; exists: (r: number, c: number) => boolean; rest: { r: number; c: number } }) {
  const [place, setPlace] = useState<{ r: number; c: number; x: number; y: number; bounds: { width: number; height: number } } | null>(null)
  const [stop, setStop] = useState(rest)
  const clear = useCallback(() => setPlace(null), [])
  const ref = useDismiss<HTMLDivElement>(place !== null, clear)

  const show = (cell: HTMLElement | null) => {
    const root = ref.current
    if (!root || !cell || !root.contains(cell)) return
    const box = cell.getBoundingClientRect(), frame = root.getBoundingClientRect()
    const r = Number(cell.dataset.r), c = Number(cell.dataset.c)
    if (place?.r === r && place.c === c) return
    setPlace({ r, c, x: box.left - frame.left + box.width / 2, y: box.top - frame.top + box.height / 2, bounds: { width: frame.width, height: frame.height } })
    setStop({ r, c })
  }
  // A press in the gap between two cells reads the one beside it.
  const read = (event: { clientX: number; clientY: number }) => {
    for (const [dx, dy] of [[0, 0], [2, 0], [0, 2], [2, 2]]) {
      const cell = document.elementFromPoint(event.clientX + dx, event.clientY + dy)?.closest<HTMLElement>('[data-r]')
      if (cell) return show(cell)
    }
  }
  const handlers = {
    onPointerMove: read,
    onPointerDown: read,
    onPointerLeave: (event: { pointerType: string }) => { if (event.pointerType === 'mouse') setPlace(null) },
    onFocus: (event: { target: EventTarget }) => {
      const cell = (event.target as HTMLElement).closest<HTMLElement>('[data-r]')
      if (cell?.matches(':focus-visible')) show(cell)
    },
    onBlur: clear,
    onKeyDown: (event: KeyboardEvent) => {
      const cell = (event.target as HTMLElement).closest<HTMLElement>('[data-r]')
      if (!cell) return
      if (event.key === 'Escape') return setPlace(null)
      const next = stepInGrid({ r: Number(cell.dataset.r), c: Number(cell.dataset.c) }, event.key, exists, rows, columns)
      if (!next) return
      event.preventDefault()
      ref.current?.querySelector<HTMLElement>(`[data-r="${next.r}"][data-c="${next.c}"]`)?.focus()
    },
  }
  return { ref, place, stop, handlers }
}
