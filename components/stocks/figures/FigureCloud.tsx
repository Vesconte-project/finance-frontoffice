'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type RefCallback } from 'react'
import { drawCloud } from '@/components/companies/draw-cloud'
import { higherPaint, lowerPaint, unplacedPaint, useInk } from '@/components/companies/ink'
import type { Catalogue } from '@/lib/companies/catalogue'
import { axisLabels, seatNear } from '@/lib/companies/cloud'
import { placesByValue, type CompanyFigure } from '@/lib/companies/company'
import type { Company, FigureKey } from '@/lib/companies/contract'
import { FIGURE_WORDS } from '@/lib/companies/figures'
import { writeOwn } from '@/lib/companies/format'
import { NO_DIVIDEND } from '@/lib/dividend'
import { countCompanies } from '@/lib/companies/words'
import type { DrawnClouds } from './useClouds'
import styles from './CompanyFigures.module.css'

/** The width of one character of a scale. */
const CHARACTER = 6.4
/** The room the labels of a scale keep, and what is left of it where zero would lose its place. */
const LABEL_AIR = [10, 7, 4]
/** How far from a dot it is still read, in pixels. */
const REACH = { mouse: 9, finger: 26 }

/** Where a key takes the reading, in a list of `count`; null for a key that moves nothing. */
function steppedTo(key: string, at: number, count: number): number | null {
  const tenth = Math.max(1, Math.round(count / 10))
  const to: Partial<Record<string, number>> = {
    ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1,
    PageUp: at + tenth, PageDown: at - tenth, Home: 0, End: count - 1,
  }
  return to[key] === undefined ? null : Math.max(0, Math.min(count - 1, to[key]))
}

/**
 * One figure drawn: a dot for each company that has it, the ones with a lower value in the accent, a ring on the
 * page's company and its value on the ring's stem. Pointing at a dot, or the arrow keys, names any other company
 * where the scale stands. Until it is `drawn` it is the empty scale.
 */
export default function FigureCloud({ figure, said, catalogue, company, drawn, plotRef }: {
  figure: FigureKey
  said: CompanyFigure
  catalogue: Catalogue
  company: Company
  drawn: DrawnClouds | null
  plotRef?: RefCallback<HTMLElement>
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const marksRef = useRef<HTMLDivElement>(null)
  const [pointed, setPointed] = useState<number | null>(null)
  const ink = useInk()
  const box = drawn?.box ?? null
  const cloud = drawn?.clouds.get(figure) ?? null
  const values = catalogue.valuesOf(figure)
  const { value } = said
  const order = useMemo(() => placesByValue(values), [values])

  useEffect(() => {
    if (!ink || !cloud || !box) return
    const [lower, others] = [lowerPaint(ink), value === null ? unplacedPaint(ink) : higherPaint(ink)]
    const tone = (place: number) => (value !== null && values[place]! < value ? lower : others)
    // Each cloud in a turn of its own: eight at once would keep a slow phone from answering.
    const turn = window.setTimeout(() => {
      const canvas = canvasRef.current!
      drawCloud(canvas, { cloud, box, ink, tone, motion: null })
      // The marks take the same step to a whole pixel as the dots, so a ring stands on its line.
      marksRef.current!.style.transform = canvas.style.transform
    })
    return () => window.clearTimeout(turn)
  }, [box, cloud, ink, value, values])

  const own = value === null ? null : catalogue.placeOf(company.symbol)
  const ownSeat = own === null ? undefined : cloud?.seats.get(own)
  const otherSeat = pointed === null || pointed === own ? undefined : cloud?.seats.get(pointed)
  const other = otherSeat ? { name: catalogue.companies[pointed!]!.name, written: writeOwn(figure, values[pointed!]!) } : null
  const at = order.indexOf(pointed ?? own ?? -1)

  // After a touch the cloud may not have the focus, so nothing would tell it that the reader went elsewhere.
  const isRead = pointed !== null
  useEffect(() => {
    if (!isRead) return
    const plot = canvasRef.current!.parentElement!
    const leave = (event: Event) => {
      if (!plot.contains(event.target as Node)) setPointed(null)
    }
    document.addEventListener('pointerdown', leave)
    return () => document.removeEventListener('pointerdown', leave)
  }, [isRead])

  const pointAt = (event: PointerEvent<HTMLDivElement>) => {
    if (!cloud) return
    const { left, top } = event.currentTarget.getBoundingClientRect()
    setPointed(seatNear(cloud, event.clientX - left, event.clientY - top, event.pointerType === 'mouse' ? REACH.mouse : REACH.finger))
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') return setPointed(null)
    const to = steppedTo(event.key, at < 0 ? order.length >> 1 : at, order.length)
    if (to === null) return
    event.preventDefault()
    setPointed(order[to]!)
  }
  const reading = {
    role: 'slider',
    tabIndex: 0,
    'aria-label': `${FIGURE_WORDS[figure].name}, every company by value`,
    'aria-valuemin': 1,
    'aria-valuemax': order.length,
    'aria-valuenow': Math.max(0, at) + 1,
    'aria-valuetext': other ? `${other.name}, ${other.written}` : said.written ? [said.written, ...said.says].join('. ') : countCompanies(order.length),
    onKeyDown,
    onBlur: () => setPointed(null),
    onPointerMove: pointAt,
    onPointerDown: pointAt,
    // The browser took the touch to scroll the page.
    onPointerCancel: () => setPointed(null),
    onPointerLeave: (event: PointerEvent) => {
      if (event.pointerType === 'mouse') setPointed(null)
    },
  }

  return (
    <div className={styles.cloud} data-waiting={cloud ? undefined : ''}>
      <Value said={said} at={ownSeat?.[0]} />
      <div ref={plotRef} className={styles.plot} data-plot="" {...(cloud ? reading : {})}>
        <canvas ref={canvasRef} />
        <div ref={marksRef} className={styles.marks}>
          {ownSeat ? <><i className={styles.stem} style={{ left: ownSeat[0], height: ownSeat[1] + 4 }} /><i className={styles.ring} style={{ left: ownSeat[0], top: ownSeat[1] }} /></> : null}
          {otherSeat && box ? <><i className={styles.drop} style={{ left: otherSeat[0], top: otherSeat[1], height: box.height - otherSeat[1] + 2 }} /><i className={styles.seen} style={{ left: otherSeat[0], top: otherSeat[1] }} /></> : null}
        </div>
      </div>
      <div className={styles.axis} aria-hidden="true" data-reading={other ? '' : undefined}>
        {cloud && box ? axisLabels(cloud.ticks, box.width, CHARACTER, LABEL_AIR).map(({ left, mark, text }) => (
          <span key={text} style={{ left }}><i style={{ left: mark }} />{text}</span>
        )) : null}
        {other && otherSeat && box ? <Reading at={otherSeat[0]} width={box.width} {...other} /> : null}
      </div>
    </div>
  )
}

/** The value over its place. It is written in one width a letter, so its length is known and it stops at the edges. */
function Value({ said, at }: { said: CompanyFigure; at: number | undefined }) {
  if (said.value === null) return <p className={styles.value}><span className={styles.none} aria-hidden="true" /></p>
  if (!said.written || at === undefined) return <p className={styles.value} />
  // A dividend of zero is words, and stands where the scale starts.
  if (said.written === NO_DIVIDEND) return <p className={styles.value} data-words="">{said.written}</p>
  const { length } = said.written
  return <p className={styles.value} style={{ left: `clamp(0px, calc(${at.toFixed(1)}px - ${length / 2}ch), calc(100% - ${length}ch))` }}>{said.written}</p>
}

/** The company pointed at, where the scale stands. A long name gives way; its value never does. */
function Reading({ at, width, name, written }: { at: number; width: number; name: string; written: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [left, setLeft] = useState(0)
  useLayoutEffect(() => {
    const own = ref.current!.offsetWidth
    setLeft(Math.max(0, Math.min(width - own, at - own / 2)))
  }, [at, name, width, written])
  return <span ref={ref} className={styles.reading} style={{ left }}><span>{name}</span> <b data-words={written === NO_DIVIDEND ? '' : undefined}>{written}</b></span>
}
