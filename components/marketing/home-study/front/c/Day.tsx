'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { buttonClass } from '@/components/ui/Button'
import SegmentedControl from '@/components/ui/SegmentedControl'
import Themed from '../../one/apple/Themed'
import DRAWN from './drawn/day.json'
import styles from './Day.module.css'
import { useSure } from './sure'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as const
type Weekday = (typeof DAYS)[number]
type Name = keyof typeof DRAWN.desk.ridges
type Cut = keyof typeof DRAWN

/** The lowest height a ridge has a point for; the next ones follow, one in a hundred at a time. */
const FOOT = 44

/**
 * Eight invented companies and how sure an invented model is of each, on five days. A company has a ridge of the mountain
 * for itself, and its name stands beside it: `side` and `y`, in the units of the wide frame, which is 1440 wide. `under`: on
 * a narrow one, where its mark is near the edge, the name is under it.
 */
const COMPANIES: { name: Name; sure: number[]; side: -1 | 1; y: number; under?: boolean }[] = [
  { name: 'Abernale Foods', sure: [49, 51, 52, 53, 57], side: -1, y: 236 },
  { name: 'Kestrelholm Energy', sure: [50, 49, 48, 48, 47], side: -1, y: 348, under: true },
  { name: 'Harrowdene Health', sure: [57, 58, 57, 57, 56], side: -1, y: 468 },
  { name: 'Corvanda Glass', sure: [51, 50, 49, 48, 48], side: -1, y: 618 },
  { name: 'Inverlock Orchards', sure: [58, 57, 56, 56, 53], side: 1, y: 150 },
  { name: 'Eastvane Software', sure: [57, 58, 58, 58, 61], side: 1, y: 292 },
  { name: 'Brindlow Rail', sure: [52, 54, 55, 56, 55], side: 1, y: 590 },
  { name: 'Lindqvale Insurance', sure: [46, 46, 45, 46, 45], side: 1, y: 728, under: true },
]

/** Where each height is written on its own line, under the mountain, in the units of the wide frame. */
const RULES = [{ height: 60, x: 703, y: 570 }, { height: 55, x: 691, y: 639 }, { height: 50, x: 681, y: 697 }]

/** The point of a company's ridge at a height between two of its own. */
function pointOf(cut: Cut, name: Name, sure: number) {
  const ridge = DRAWN[cut].ridges[name]
  const at = Math.min(Math.max(sure - FOOT, 0), ridge.length - 1), low = Math.floor(at), high = Math.min(low + 1, ridge.length - 1)
  const [x1, y1] = ridge[low], [x2, y2] = ridge[high]
  return { x: x1 + (x2 - x1) * (at - low), y: y1 + (y2 - y1) * (at - low) }
}

const ease = (part: number) => 1 - (1 - part) ** 3
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** The names go to the heights of another day, all at once, along their ridges. */
function useClimb(target: number[], lasts: number) {
  const [now, setNow] = useState(target)
  const last = useRef(target)
  const key = target.join()
  useEffect(() => {
    const from = last.current, to = key.split(',').map(Number)
    if (from.join() === key) return
    let frame = 0
    const begun = performance.now(), long = still() ? 1 : lasts
    const step = (time: number) => {
      const part = Math.min(1, Math.max(0, (time - begun) / long))
      last.current = from.map((value, order) => value + (to[order] - value) * ease(part))
      setNow(last.current)
      if (part < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [key, lasts])
  return now
}

/** The light comes down the mountain, height by height, as far as the line. */
const TOP = 70
const LIGHT = { waits: 250, lasts: 1500 }

export default function Day({ id }: { id: string }) {
  const line = useSure()
  const [day, setDay] = useState<Weekday>('Fri')
  const today = DAYS.indexOf(day)
  const sures = COMPANIES.map(({ sure }) => sure[today])
  const now = useClimb(sures, 620)
  const inside = sures.filter((sure) => sure >= line).length
  const root = useRef<HTMLDivElement>(null)

  // The section begins to play when it is seen (Play.tsx); the light is drawn here, from heights that are fetched when the page is still far away.
  useEffect(() => {
    const board = root.current, section = board?.closest('section')
    if (!board || !section) return
    let frame = 0
    let gone = false
    const cuts = (['desk', 'narrow'] as const).map((cut) => ({ cut, light: board.querySelector<SVGPathElement>(`[data-light="${cut}"]`), edge: board.querySelector<SVGPathElement>(`[data-edge="${cut}"]`) }))
    let heights: Partial<Record<Cut, Record<string, string>>> = {}
    const shown = (): Cut => (window.matchMedia('(min-width: 1024px)').matches ? 'desk' : 'narrow')
    const draw = (cut: Cut, way: string) => {
      const found = cuts.find((one) => one.cut === cut)
      found?.light?.setAttribute('d', way)
      found?.edge?.setAttribute('d', way)
    }
    const finish = () => {
      cancelAnimationFrame(frame)
      for (const { cut, light } of cuts) if (light) draw(cut, light.dataset.rests!)
    }
    const run = () => {
      const cut = shown(), all = heights[cut]
      if (!all) return finish()
      const begun = performance.now() + LIGHT.waits
      const step = (time: number) => {
        const part = Math.max(0, (time - begun) / LIGHT.lasts)
        if (part >= 1 || section.dataset.play !== 'run') return finish()
        const low = TOP - (TOP - 55) * (1 - (1 - part) ** 1.6)
        draw(cut, all[(Math.round(low * 2) / 2).toFixed(1)] ?? '')
        frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    }
    let asked = false
    const wait = () => {
      if (asked) return
      asked = true
      const cut = shown()
      fetch(`/home-study/front-c-heights-${cut}.json`).then((answer) => answer.json()).then((all) => {
        if (gone) return
        heights = { [cut]: all }
        if (section.dataset.play === 'wait') draw(cut, '')
      }).catch(() => {})
    }
    const follow = () => {
      if (section.dataset.play === 'wait') wait()
      else if (section.dataset.play === 'run') run()
      else finish()
    }
    const watch = new MutationObserver(follow)
    follow()
    watch.observe(section, { attributes: true, attributeFilter: ['data-play'] })
    return () => {
      gone = true
      cancelAnimationFrame(frame)
      watch.disconnect()
    }
  }, [])

  const mountain = (cut: Cut) => {
    const { w, h, box, lines } = DRAWN[cut]
    const [x, y, wide, high] = box
    const way = lines[line]
    const size = { '--w': w, '--h': h } as CSSProperties
    return (
      <div className={styles[cut]} style={size}>
        <Themed file={`front-c-day-${cut}`} width={w} height={h} className={styles.ground} alt="Mount Rainier from straight above, in the light above one height and dark below it." />
        <svg className={styles.none} aria-hidden="true"><clipPath id={`front-c-light-${cut}`} clipPathUnits="objectBoundingBox"><path data-light={cut} data-rests={way} transform={`scale(${1 / wide} ${1 / high}) translate(${-x} ${-y})`} d={way} /></clipPath></svg>
        <div className={styles.lit} style={{ '--x': x, '--y': y, '--wide': wide, '--high': high, clipPath: `url(#front-c-light-${cut})` } as CSSProperties}>
          <Themed file={`front-c-day-lit-${cut}`} width={wide} height={high} className={styles.gold} />
        </div>
        <svg className={styles.lines} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          {([50, 55, 60] as const).map((height) => (height === line ? null : <path key={height} className={styles.fine} d={lines[height]} />))}
          <path className={styles.edge} data-edge={cut} d={way} />
        </svg>
        {cut === 'narrow' ? (
          <svg className={`${styles.names} ${styles.narrow}`} viewBox="0 0 390 465" aria-hidden="true">
            {/* One string, not two: the ground round the second would be painted over the first. */}
            <text className={styles.rule} data-line x="190" y="318" textAnchor="middle">{`${line}% sure`}</text>
            {COMPANIES.map(({ name, side, under }, order) => {
              const point = pointOf('narrow', name, now[order]), x = point.x - 125
              const isIn = now[order] >= line - 0.001
              return (
                <g key={name} className={styles.company} data-in={isIn || undefined} style={{ '--order': order } as CSSProperties}>
                  <Mark x={x} y={point.y} isIn={isIn} size={1.2} />
                  <text x={under ? x - side * 8 : x + side * 10} y={point.y + (under ? 20 : 4)} textAnchor={(under ? -side : side) < 0 ? 'end' : 'start'}>{name.split(' ')[0]}</text>
                </g>
              )
            })}
          </svg>
        ) : null}
      </div>
    )
  }

  return (
    <div ref={root} className={styles.board} data-day={day}>
      {mountain('desk')}
      {mountain('narrow')}

      <svg className={`${styles.names} ${styles.desk}`} viewBox="0 0 1440 856" aria-hidden="true">
        {RULES.map(({ height, x, y }) => <text key={height} className={styles.rule} data-line={height === line || undefined} data-lit={height > line || undefined} x={x} y={y} textAnchor="middle">{height === line ? `${height}% sure` : `${height}%`}</text>)}
        {COMPANIES.map(({ name, side, y }, order) => {
          const point = pointOf('desk', name, now[order]), x = point.x - 240
          const from = side < 0 ? 292 : 1166
          const isIn = now[order] >= line - 0.001
          return (
            <g key={name} className={styles.company} data-in={isIn || undefined} style={{ '--order': order } as CSSProperties}>
              <path className={styles.cut} d={`M${from} ${y}L${x} ${point.y}`} />
              <path className={styles.tie} d={`M${from} ${y}L${x} ${point.y}`} />
              <Mark x={x} y={point.y} isIn={isIn} size={1.5} />
              <text x={from - side * -10} y={y - 3} textAnchor={side < 0 ? 'end' : 'start'}>{name}</text>
              <text className={styles.sure} x={from - side * -10} y={y + 19} textAnchor={side < 0 ? 'end' : 'start'}>{`${isIn ? 'In' : 'Out'} ${Math.round(now[order])}%`}</text>
            </g>
          )
        })}
      </svg>
      <div className={styles.head}>
        <h2 id={id}>Your model, every day</h2>
        <div className={styles.days}>
          <SegmentedControl options={DAYS} value={day} onChange={setDay} ariaLabel="Day" />
          <span>Example</span>
        </div>
      </div>

      <div className={styles.count}>
        <p aria-live="polite"><strong>{inside}</strong> of {COMPANIES.length} are in</p>
        <Link href="/lab/models" prefetch={false} className={buttonClass()}>See models</Link>
      </div>

      <ul className={styles.list}>
        {COMPANIES.map(({ name }, order) => ({ name, sure: sures[order] })).sort((a, b) => b.sure - a.sure).map(({ name, sure }) => (
          <li key={name} data-in={sure >= line || undefined}><svg viewBox="-8 -8 16 16" aria-hidden="true"><Mark x={0} y={0} isIn={sure >= line} size={1.1} /></svg>{name} <span>{sure >= line ? 'In' : 'Out'} {sure}%</span></li>
        ))}
      </ul>
    </div>
  )
}

/** The lab's own marks: a filled triangle for in, a ring for out. */
function Mark({ x, y, isIn, size }: { x: number; y: number; isIn: boolean; size: number }) {
  return (
    <g className={styles.mark} transform={`translate(${x} ${y}) scale(${size})`}>
      {isIn ? <path d="M0 -4.6 4.8 3.9h-9.6z" /> : <circle r="3.6" />}
    </g>
  )
}
