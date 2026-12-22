'use client'

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import Link from 'next/link'
import { placeReading } from '@/lib/chart-measure'
import { stepInGrid } from '@/lib/instruments/charts-time-geometry'
import { cn } from '@/lib/utils'
import shades from './PartShades.module.css'
import styles from './chartKit.module.css'

/**
 * The parts the instrument charts share: the reading at a mark, the legend and moving by
 * keyboard. The date slider and the table have files of their own.
 */

export type MarkLook = 'measure' | 'ink' | 'quiet' | 'reference' | 'expected' | 'down' | 'band' | 'inkBand' | 'outer' | 'outline' | 'faint' | 'dot' | 'ring' | 'inkRing' | 'diamond' | 'smallDot' | 'tick' | 'measureDot' | 'box' | 'quietBox'

export type ReadingRow = { key: string; label?: string; value: ReactNode; look?: MarkLook; /** Of `PartShades`, in place of a look. */ shade?: string; note?: string }

/**
 * What a mark says, beside it. `href` adds a way on, for a tap that cannot hover first.
 * Without one it is for the eye only: the same words are in the mark's accessible name.
 */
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
    <div ref={measure} className={styles.reading} style={placeReading(at, size, bounds, null)} aria-hidden={href ? undefined : 'true'} data-open={href ? 'true' : undefined} data-chart-reading="">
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
          {row.label ? <span><Key look={row.look} shade={row.shade} />{row.label}</span> : null}
          <strong>{row.value}</strong>
          {row.note ? <small>{row.note}</small> : null}
        </p>
      ))}
      {note ? <p className={styles.readingNote}>{note}</p> : null}
      {href ? <Link prefetch={false} href={href} className={styles.readingLink}>Open</Link> : null}
    </>
  )
}

export type LegendItem = { key: string; label: string; look?: MarkLook; /** Of `PartShades`, in place of a look. */ shade?: string }

function Key({ look, shade }: { look?: MarkLook; shade?: string }) {
  if (shade !== undefined) return <i className={cn(shades.shade, shades.swatch)} data-shade={shade} aria-hidden="true" />
  return look ? <i className={styles.swatch} data-look={look} aria-hidden="true" /> : null
}

/** Names what is drawn, never a value. */
export function ChartLegend({ items, label = 'Lines' }: { items: readonly LegendItem[]; label?: string }) {
  return (
    <ul className={styles.legend} aria-label={label}>
      {items.map((item) => <li key={item.key}><Key look={item.look} shade={item.shade} />{item.label}</li>)}
    </ul>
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
