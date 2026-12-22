'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { pointing } from './pointing'
import { useGlide, useWidth } from './use-glide'
import styles from './Strip.module.css'

export const SLOTS = 20
/** A column is up to this many pieces, stacked from the foot. */
const PIECES = 6

export type Piece = { value: number; tone: string; /** Not what is being read now. */ pale?: boolean }
export type Column = { pieces: readonly Piece[]; label: string }
/** What can be brought under the lens: a run of columns, and how it is said. */
export type Stop = { from: number; to: number; name: string; said: string }

const FAN = 34
const HEIGHT = 74
const FOOT = 26
const HEAD = FAN + 12
const FULL = HEAD + HEIGHT + FOOT

/**
 * The twenty columns under every reading: the whole it was taken from, with one lens on the part
 * drawn above. Two lines open from the lens to the full width of the drawing, so the one is
 * plainly an enlargement of the other. The columns stay when the reading changes; their values move.
 */
export default function Strip({ label, caption, columns, stops, stop, onStop, onPoint }: {
  label: string
  caption: ReactNode
  columns: readonly Column[]
  stops: readonly Stop[]
  stop: number
  onStop: (stop: number) => void
  /** The stop under a resting mouse, before it is chosen. */
  onPoint?: (stop: number | null) => void
}) {
  const [width, ref] = useWidth(953)
  const held = useRef<{ x: number; on: boolean } | null>(null)
  const slot = width / SLOTS
  const thick = Math.max(6, Math.min(30, slot * 0.64))
  const flat = columns.flatMap((column) => Array.from({ length: PIECES }, (_, index) => column.pieces[index]?.value ?? 0))
  const heights = useGlide(flat)
  const lens = stops[stop]
  const grip = Math.min(22, slot)
  const [from, to] = useGlide([lens.from, lens.to], { ms: 200 })

  const stopAt = (event: PointerEvent<HTMLElement>): number => {
    const place = Math.max(0, Math.min(SLOTS - 1, Math.floor((event.clientX - event.currentTarget.getBoundingClientRect().left) / slot)))
    return Math.max(0, stops.findIndex((item) => place >= item.from && place < item.to))
  }
  const down = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return
    // A finger may only be scrolling past: it chooses when it slides along the strip or lifts.
    held.current = { x: event.clientX, on: event.pointerType !== 'touch' }
    if (!held.current.on) return
    event.currentTarget.setPointerCapture(event.pointerId)
    onStop(stopAt(event))
  }
  const move = (event: PointerEvent<HTMLElement>) => {
    const hold = held.current
    if (!hold) { if (pointing(event)) onPoint?.(stopAt(event)); return }
    if (!hold.on && Math.abs(event.clientX - hold.x) > 6) {
      hold.on = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    if (hold.on && stopAt(event) !== stop) onStop(stopAt(event))
  }
  const up = (event: PointerEvent<HTMLElement>) => {
    if (held.current && !held.current.on) onStop(stopAt(event))
    held.current = null
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const last = stops.length - 1
    const next = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? Math.min(last, stop + 1)
      : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? Math.max(0, stop - 1)
        : event.key === 'Home' ? 0 : event.key === 'End' ? last : null
    if (next === null) return
    event.preventDefault()
    onStop(next)
  }
  // A phone's slots are narrower than a year, so only the ends and the one being read are named.
  const named = (index: number) => slot >= 34 || index === lens.from || ((index === 0 || index === SLOTS - 1) && Math.abs(index - lens.from) > 2)

  return (
    <div className={styles.strip}>
      <div
        ref={ref}
        className={styles.field}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={stops.length - 1}
        aria-valuenow={stop}
        aria-valuetext={lens.said}
        data-swipe-ignore=""
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => { held.current = null }}
        onPointerLeave={() => onPoint?.(null)}
        onKeyDown={onKeyDown}
      >
        <svg width={width} height={FULL} viewBox={`0 0 ${width} ${FULL}`} aria-hidden="true" focusable="false">
          <path className={styles.fan} d={`M0,0H${width}L${(to * slot - 1).toFixed(2)},${FAN + 6}H${(from * slot + 1).toFixed(2)}Z`} />
          <path className={styles.ray} d={`M0,0.5H${width}M0.5,0L${(from * slot + 2).toFixed(2)},${FAN + 2}M${width - 0.5},0L${(to * slot - 2).toFixed(2)},${FAN + 2}`} />
          <rect className={styles.lens} x={from * slot + 1} y={FAN} width={Math.max(0, (to - from) * slot - 2)} height={(slot >= 34 ? FULL - 1 : HEAD + HEIGHT + 5) - FAN} rx={Math.min(6, slot / 3)} />
          {columns.map((column, index) => {
            let foot = HEAD + HEIGHT
            const inside = index >= lens.from && index < lens.to
            return (
              <g key={index} className={styles.column} data-inside={inside || undefined}>
                {Array.from({ length: PIECES }, (_, piece) => {
                  const size = Math.max(0, heights[index * PIECES + piece] ?? 0) * (HEIGHT - 6)
                  foot -= size
                  return <rect key={piece} className={styles.piece} data-tone={column.pieces[piece]?.tone} data-pale={column.pieces[piece]?.pale || undefined} x={index * slot + (slot - thick) / 2} y={foot} width={thick} height={size} />
                })}
              </g>
            )
          })}
          <line className={styles.base} x1={0} x2={width} y1={HEAD + HEIGHT + 0.5} y2={HEAD + HEIGHT + 0.5} />
          <rect className={styles.grip} x={((from + to) / 2) * slot - grip / 2} y={FAN - 3} width={grip} height={6} rx={3} />
          {columns.map((column, index) => (named(index) ? (
            <text key={index} className={styles.tick} x={(index + 0.5) * slot} y={HEAD + HEIGHT + 18} textAnchor={slot >= 34 ? 'middle' : index === 0 ? 'start' : index === SLOTS - 1 ? 'end' : 'middle'} dx={slot >= 34 ? 0 : index === 0 ? -slot / 2 : index === SLOTS - 1 ? slot / 2 : 0} data-inside={(index >= lens.from && index < lens.to) || undefined}>{column.label}</text>
          ) : null))}
        </svg>
      </div>
      <div className={styles.foot}>
        <p className={styles.caption}>{caption}</p>
        <div className={styles.steps}>
          <button type="button" aria-label="Previous" disabled={stop === 0} onClick={() => onStop(stop - 1)}><ChevronLeft size={18} strokeWidth={1.8} aria-hidden="true" /></button>
          <span aria-hidden="true">{lens.name}</span>
          <button type="button" aria-label="Next" disabled={stop === stops.length - 1} onClick={() => onStop(stop + 1)}><ChevronRight size={18} strokeWidth={1.8} aria-hidden="true" /></button>
        </div>
      </div>
    </div>
  )
}
