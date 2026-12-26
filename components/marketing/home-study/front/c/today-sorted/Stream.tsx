'use client'

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Answer } from './answers'
import type { flow, goOn, Picture, Runner } from './flow'
import { spread } from './past'
import styles from './TodaySorted.module.css'

/** From the moment the section begins to play: the model learns and parts the stream, then the eight run through it. */
const LEARNS = 2700
const RUNS = 3700
/** While they come to rest the grains make room for each other. */
const STILLS = 1300
export const SENT = 2700
/** How long one of the eight is on its way, and how much later than the one before it leaves. */
export const TAKES = 900
export const LATER = 50
/** After they were sent: when the last has arrived, and the window's border stands again where it belongs. */
const STANDS = 1400
/** How long the others take to become quiet when a row is chosen, and the lines of a day to go when another comes. */
const LIGHTS = 180
const FADES = 200
/** How long the model may learn at a time, so that the page can scroll in between. */
const PIECE = 5

const hold = (part: number) => Math.max(0, Math.min(1, part))
const ease = (part: number) => { const at = hold(part); return at < 0.5 ? 2 * at ** 2 : 1 - 2 * (1 - at) ** 2 }
/** How far the grains have run, in lengths of the whole way: at one pace, then to rest. */
const run = (time: number) => { const at = Math.min(1, time / RUNS); return 1.05 * (at - at ** 3 / 3) }
/** One of the eight sets out as a grain, and soon has its size. */
const grows = (part: number) => 0.3 + 0.7 * Math.min(1, part * 4)

const vars = (values: Record<string, number>) => Object.fromEntries(Object.entries(values).map(([key, value]) => [`--${key}`, value])) as CSSProperties
const idle = (then: () => void) => ('requestIdleCallback' in window ? window.requestIdleCallback(then, { timeout: 50 }) : setTimeout(then, 30))

/** The most dots of a drawing from the top down: a phone that shows the page small has far more of them than one sees. */
const MOST = 2e6

/** How high the window is over and under the border on a wide screen, and how far apart two names stand there at least. */
const OVER = 320
const UNDER = 280
const APART = 23

/** On a wide screen the eight stand at different points of their ways, so that every name is level with its own square. */
function columnsOf(answers: readonly Answer[]) {
  const last = [-1e3, -1e3, -1e3, -1e3]
  const columns = new Map<string, number>()
  for (const { name, says } of [...answers].sort((a, b) => b.says - a.says)) {
    const spot = spread(says)
    const at = -spot * (spot > 0 ? OVER : UNDER)
    const free = last.findIndex((before) => at - before >= APART)
    const column = free < 0 ? last.indexOf(Math.min(...last)) : free
    last[column] = at
    columns.set(name, column)
  }
  return columns
}

export type Why = { text: string; yes: boolean }[]
const ASKED = [
  (ask: number) => (ask < 0 ? `Down less than ${-ask}% in 60 days?` : ask ? `Up over ${ask}% in 60 days?` : 'Up in 60 days?'),
  (ask: number) => `Swings over ${ask}% a year?`,
  (ask: number) => `Over $${ask}M traded a day?`,
]

/** The past running through the model: every grain a stock on a past day, in the accent if it beat SPY; and today's eight after them. */
export default function Stream({ answers, day, chosen, choose, explain, children }: { answers: readonly Answer[]; day: string; chosen: string | null; choose: (name: string | null) => void; explain: (why: Why) => void; children: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const drawing = useRef<ReturnType<typeof flow> | null>(null)
  const send = useRef<(() => void) | null>(null)
  const light = useRef<((name: string | null, alike?: Uint8Array) => void) | null>(null)
  const now = useRef(answers)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const sheet = canvas.current
    const field = sheet?.parentElement
    const section = sheet?.closest('section')
    const pen = sheet?.getContext('2d', { alpha: false })
    if (!sheet || !field || !section || !pen) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
    const limit = section.querySelector<HTMLElement>('[data-limit]')
    let frame = 0
    let gone = false
    // When the show began and when the eight were sent, on the page's clock: long ago, and all rests; never, and all waits.
    let began = -Infinity
    let sent = -Infinity
    let own: string | null = null
    let alike: Uint8Array | undefined
    /** How far the others are quiet, and when that began to change. */
    let lit = 0
    let before = 0
    /** The eight as they were drawn last, and those of the day before while they go. */
    let drawn: readonly Runner[] = []
    let old: readonly Runner[] = []

    const box = (name: string) => field.querySelector<HTMLElement>(`[data-box='${name}']`)!
    const falls = () => getComputedStyle(field).getPropertyValue('--down').trim() === '1'
    let down = false
    let middle = 0
    /** Where the window's own border stands at this moment, also while it slides, in pixels of the page. */
    const level = () => (down || !limit ? middle : limit.getBoundingClientRect().top + 1 - field.getBoundingClientRect().top)
    let theme = ''
    const colours = () => { const all = getComputedStyle(field); return ['--bg', '--text', '--accent', '--won', '--lost'].map((name) => all.getPropertyValue(name).trim()) }

    /** Where the page puts the eight on this day, and the boxes of their names: read once, for that makes the browser lay out the page. */
    const stands = () => [...field.querySelectorAll<HTMLElement>('[data-stock]')].map((mark) => {
      const label = mark.querySelector('b')!
      return { mark, name: mark.dataset.stock!, at: [mark.offsetLeft, mark.offsetTop] as const, label: [label.offsetLeft, label.offsetTop, label.offsetWidth, label.offsetHeight] as const }
    })
    let stood: { of: readonly Answer[]; marks: ReturnType<typeof stands> } | null = null

    /** What is to be seen so long after the show began and after the eight were sent. */
    const look = (time: number, on: number): Picture => {
      if (stood?.of !== now.current) stood = { of: now.current, marks: stands() }
      const [wide, high] = [field.clientWidth, field.clientHeight]
      const runners = stood.marks.map(({ name, at: [x, y], label }, at): Runner => {
        const { read, is } = now.current.find((answer) => answer.name === name)!
        return { read, is, end: down ? y / high : 1 - x / wide, time: hold((on - at * LATER) / TAKES), chosen: name === own, name: label }
      })
      const left = hold(1 - on / FADES)
      return {
        open: ease(time / LEARNS), gone: run(time), shown: ease((time - 900) / 2300), rests: ease((time - RUNS + STILLS) / STILLS),
        line: level() * (sheet.width / wide), runners, alike, lit, old: left && old.length ? { runners: old, ink: left } : undefined,
      }
    }

    /** One picture, and the next as long as anything moves; then nothing is drawn any more. */
    const paint = (clock: number) => {
      const made = drawing.current
      window.cancelAnimationFrame(frame)
      if (!made) return
      const [time, on] = [Math.max(0, clock - began), clock - sent]
      const aim = own ? 1 : 0
      lit = calm.matches ? aim : lit + Math.sign(aim - lit) * Math.min(Math.abs(aim - lit), Math.max(0, clock - before) / LIGHTS)
      before = clock
      const picture = look(time, on)
      const places = made.draw(pen, picture)
      drawn = picture.runners
      for (const [one, { mark, at }] of stood!.marks.entries()) {
        const [x, y, part] = places[one] ?? [...at, 0]
        if (!part && mark.style.visibility) continue
        // At rest on whole pixels, so that the squares are sharp.
        const whole = part < 1 ? (value: number) => value : Math.round
        mark.style.translate = `${whole(x - at[0])}px ${whole(y - at[1])}px`
        mark.style.scale = part < 1 ? `${grows(part)}` : ''
        mark.style.visibility = part ? '' : 'hidden'
        if (part === 1) delete mark.dataset.runs; else if (!('runs' in mark.dataset)) mark.dataset.runs = ''
      }
      if (began < Infinity && (time < RUNS || on < STANDS || lit !== aim)) frame = window.requestAnimationFrame(paint)
    }
    const again = () => { before = performance.now(); paint(before) }

    const fit = () => {
      const made = drawing.current
      if (!made || !field.clientWidth) return
      const all = colours()
      theme = all.join()
      const [bg, text, accent, won, lost] = all
      down = falls()
      stood = null
      middle = box('line').offsetLeft
      const dots = Math.max(1, Math.min(2.5, window.devicePixelRatio, down ? Math.sqrt(MOST / (field.clientWidth * field.clientHeight)) : 3))
      const span = (name: string) => { const one = box(name); return down ? [one.offsetLeft * dots, (one.offsetLeft + one.offsetWidth) * dots] as const : [one.offsetTop * dots, (one.offsetTop + one.offsetHeight) * dots] as const }
      const deep = (name: string) => (down ? box(name).offsetHeight : box(name).offsetWidth) * dots
      const [width, height] = [Math.round(field.clientWidth * dots), Math.round(field.clientHeight * dots)]
      if (sheet.width !== width || sheet.height !== height) { sheet.width = width; sheet.height = height }
      made.fit(
        { width, height, dots, down, line: level() * dots, ends: span('ends'), rest: deep('ends'), band: span('band'), first: down ? deep('before') : deep('band') - deep('before'), brim: down ? [box('band').offsetTop * dots, deep('band')] : [0, 0] },
        { bg, text, accent, won, lost },
      )
      again()
    }
    light.current = (name, like) => {
      own = name
      if (like) alike = like
      again()
    }
    const follow = () => {
      const { play } = section.dataset
      if (play === 'wait') began = sent = Infinity
      else if (play === 'run' && !calm.matches) { began = performance.now(); sent = began + SENT }
      else if (began === Infinity || play === 'run') began = sent = -Infinity
      else return
      again()
    }
    /** Another day: the eight run again, and where the window's border moves with the number that are in, the stream goes with it. */
    send.current = () => {
      if (!drawing.current || section.dataset.play === 'wait') return
      if (!calm.matches) { sent = Math.max(performance.now(), began + SENT); old = drawn.filter(({ time }) => time) }
      again()
    }

    // The model learns when the section comes near, not with the page, and in pieces while nothing else is to be done.
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      near.disconnect()
      void import('./flow').then((made: { flow: typeof flow; goOn: typeof goOn }) => {
        const more = () => {
          if (gone) return
          // A page that is never idle must not keep a reader waiting who already sees the section.
          if (!made.goOn(PIECE)) { if (section.dataset.play === 'wait') idle(more); else setTimeout(more); return }
          drawing.current = made.flow()
          began = sent = section.dataset.play ? Infinity : -Infinity
          fit()
          follow()
          setReady(true)
          idle(() => prepare(24))
        }
        // The grains find their places at rest, and the show is drawn a few times on a sheet that nobody sees: the first pictures cost far more time than the others.
        const hidden = document.createElement('canvas').getContext('2d')
        const prepare = (times: number) => {
          const made = drawing.current!
          if (gone) return
          if (!made.settled(PIECE)) { idle(() => prepare(times)); return }
          if (!times || !hidden || section.dataset.play !== 'wait') return
          if (times > 4) made.draw(hidden, look(times * 180, times * 180 - SENT)); else again()
          idle(() => prepare(times - 1))
        }
        more()
      })
    }, { rootMargin: '1800px' })
    near.observe(section)
    let width = 0
    const size = new ResizeObserver(() => { if (field.clientWidth !== width) { width = field.clientWidth; fit() } })
    size.observe(field)
    const play = new MutationObserver(follow)
    play.observe(section, { attributes: true, attributeFilter: ['data-play'] })
    // The page's scrolling changes the same classes, and that must not draw anything.
    const dress = () => { if (colours().join() !== theme) fit() }
    const root = new MutationObserver(dress)
    root.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] })
    const scheme = window.matchMedia('(prefers-color-scheme: dark)')
    scheme.addEventListener('change', dress)
    return () => {
      gone = true
      window.cancelAnimationFrame(frame)
      near.disconnect()
      size.disconnect()
      play.disconnect()
      root.disconnect()
      scheme.removeEventListener('change', dress)
    }
  }, [])

  const last = useRef(day)
  useLayoutEffect(() => {
    now.current = answers
    if (last.current === day) return
    last.current = day
    send.current?.()
  }, [answers, day])

  // The way of the chosen one, the past examples like it, and the two questions that said most for its answer.
  useEffect(() => {
    const made = drawing.current
    const one = answers.find(({ name }) => name === chosen)
    if (!made || !one) { explain([]); light.current?.(null); return }
    explain(made.reasons(one.read, one.is ? 1 : -1).map(({ reading, ask, yes }) => ({ text: ASKED[reading](made.asks[reading][ask]), yes })))
    light.current?.(one.name, made.alike(one.read))
  }, [answers, chosen, explain, ready])

  const columns = columnsOf(answers)
  return (
    <div className={styles.stream} style={vars({ in: answers.filter(({ is }) => is).length })} data-chosen={chosen ? '' : undefined}>
      <canvas ref={canvas} role="img" aria-label="Past examples run mixed into the model. Most of those that beat SPY end on one side of the border, most others across it" />
      {children}
      {['line', 'ends', 'band', 'before'].map((name) => <i key={name} data-box={name} className={styles.box} aria-hidden="true" />)}
      {answers.map(({ name, says, sure, is, seat }) => {
        const [spot, level] = [spread(says), spread(says, true)]
        return (
          <span
            key={name}
            className={styles.stock}
            data-stock={name}
            data-in={is ? '' : undefined}
            data-is={name === chosen ? '' : undefined}
            style={vars({ inside: Math.max(0, spot), outside: Math.max(0, -spot), over: Math.max(0, level), under: Math.max(0, -level), seat: is ? answers.filter((other) => other.is).length - 1 - seat : seat, place: columns.get(name) ?? 0 })}
            onPointerEnter={(event) => { if (event.pointerType === 'mouse') choose(name) }}
            onPointerLeave={() => choose(null)}
            aria-hidden="true"
          >
            <i /><b>{name}<small> {sure}%</small></b>
          </span>
        )
      })}
    </div>
  )
}
