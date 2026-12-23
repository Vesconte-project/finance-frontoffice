'use client'

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import styles from './Plot.module.css'

export type Stop = { date: string; at: number; marks: readonly { y: number; text: string; tone?: 'own' | 'kept' }[]; spoken: string }

/**
 * One date of a drawing, under the pointer, the finger or the arrow keys: a line,
 * a ring on each curve and, in the band kept free above the plot, the figures.
 * A mouse takes the date with it when it leaves. A finger covers what it asks for,
 * so its date stays until a touch elsewhere or until the drawing has left the screen.
 *
 * The network takes a press that lands near one of its nodes. On the first screen it
 * may; `own` keeps the press for the drawing, through the attribute the network heeds.
 */
export default function PlotReader({ name, stops, own = false }: { name: string; stops: readonly Stop[]; own?: boolean }) {
  const [at, setAt] = useState<number | null>(null)
  const last = stops.length - 1, index = at === null ? null : Math.min(at, last), stop = index === null ? null : stops[index]

  const root = useRef<HTMLDivElement>(null)
  const [held, setHeld] = useState(false)

  useEffect(() => {
    const box = root.current
    if (!held || !box) return
    const clear = () => { setHeld(false); setAt(null) }
    const elsewhere = (event: globalThis.PointerEvent) => { if (!box.contains(event.target as Node)) clear() }
    const away = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) clear() })
    document.addEventListener('pointerdown', elsewhere, true)
    away.observe(box)
    return () => { document.removeEventListener('pointerdown', elsewhere, true); away.disconnect() }
  }, [held])

  const nearest = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect(), x = (event.clientX - box.left) / box.width
    let best = 0
    stops.forEach((candidate, place) => { if (Math.abs(candidate.at - x) < Math.abs(stops[best].at - x)) best = place })
    setAt(best)
    setHeld(event.pointerType === 'touch')
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const from = index ?? last
    const next = { ArrowRight: from + 1, ArrowUp: from + 1, ArrowLeft: from - 1, ArrowDown: from - 1, PageUp: from + 4, PageDown: from - 4, Home: 0, End: last }[event.key]
    if (event.key === 'Escape') setAt(null)
    if (next === undefined) return
    event.preventDefault()
    setAt(Math.max(0, Math.min(last, next)))
  }

  return (
    <>
      <div
        ref={root}
        className={styles.reader}
        role="slider"
        tabIndex={0}
        contentEditable={own ? false : undefined}
        aria-label={name}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={index ?? last}
        aria-valuetext={stops[index ?? last].spoken}
        onPointerMove={nearest}
        onPointerDown={nearest}
        onPointerLeave={(event) => { if (event.pointerType !== 'touch') setAt(null) }}
        // The browser took the finger for a scroll: it was not reading.
        onPointerCancel={() => { setHeld(false); setAt(null) }}
        onKeyDown={onKeyDown}
        onBlur={() => setAt(null)}
      />
      {stop ? (
        <div className={styles.stop} style={{ '--x': stop.at * 100 } as CSSProperties} aria-hidden="true">
          {stop.marks.map((mark, place) => <i key={place} data-tone={mark.tone} style={{ top: `${mark.y}%` }} />)}
          <p data-field-obstacle=""><span>{stop.date}</span>{stop.marks.map((mark, place) => <b key={place} data-tone={mark.tone}>{mark.text}</b>)}</p>
        </div>
      ) : null}
    </>
  )
}
