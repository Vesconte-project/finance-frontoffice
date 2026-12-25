'use client'

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Answer } from './answers'
import type { Alike, flow, goOn } from './flow'
import { spread, type Reading } from './past'
import styles from './TodaySorted.module.css'

/** From the moment the section begins to play: the model learns and parts the stream, then the eight run through it. */
const LEARNS = 2700
const RUNS = 3700
export const SENT = 2700
/** How long one of the eight is on its way, and how much later than the one before it leaves. */
export const TAKES = 900
export const LATER = 50
/** How long the picture goes with the window's border: on another day, and after the show, until it stands; and how long the sand takes to be the one that moves with it. */
const SLIDES = 900
const LAST = SENT + TAKES + 500 - RUNS
const LOOSENS = 200
/** In how many pictures the sand goes over into the one at rest: after a movement, and when a row is chosen. */
const FILLS = 30
const CHOOSES = 8
/** How long the model may learn at a time, so that the page can scroll in between. */
const PIECE = 5

const ease = (part: number) => { const at = Math.max(0, Math.min(1, part)); return at < 0.5 ? 2 * at ** 2 : 1 - 2 * (1 - at) ** 2 }
/** How far the grains have run, in lengths of the whole way: at one pace, then to rest. */
const run = (time: number) => { const at = Math.min(1, time / RUNS); return 1.05 * (at - at ** 3 / 3) }
const END = run(RUNS)

const vars = (values: Record<string, number>) => Object.fromEntries(Object.entries(values).map(([key, value]) => [`--${key}`, value])) as CSSProperties
const idle = (then: () => void) => ('requestIdleCallback' in window ? window.requestIdleCallback(then, { timeout: 50 }) : setTimeout(then, 30))

/** The most dots of a drawing from the top down. */
const MOST = 2.6e6

/** How high the window is over and under the border on a wide screen, and how far apart two names stand there at least. */
const OVER = 320
const UNDER = 280
const APART = 23

/** On a wide screen the eight stand at different points of their ways, so that every name is level with its own square. */
function stands(answers: readonly Answer[]) {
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
  const light = useRef<((alike?: Alike) => void) | null>(null)
  const now = useRef(answers)
  const [ready, setReady] = useState(0)
  const [trace, setTrace] = useState('')

  useEffect(() => {
    const sheet = canvas.current
    const field = sheet?.parentElement
    const section = sheet?.closest('section')
    if (!sheet || !field || !section) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
    const limit = section.querySelector<HTMLElement>('[data-limit]')
    let frame = 0
    let eight = 0
    let gone = false
    let alike: Alike | undefined
    let border = 0
    /** The show is over: the sand rests, or is on its way to that, or goes with the window's border. */
    let rests = false
    let slides = false
    /** Not before this the eight may leave: the model must have learned first. */
    let opens = 0

    const marks = () => [...field.querySelectorAll<HTMLElement>('[data-stock]')]
    const box = (name: string) => field.querySelector<HTMLElement>(`[data-box='${name}']`)!
    const falls = () => getComputedStyle(field).getPropertyValue('--down').trim() === '1'
    const where = () => (falls() ? box('line').offsetLeft : box('line').offsetTop)
    /** On a wide screen: where the window's own border stands at this moment, also while it slides, in dots of the drawing. */
    const level = () => (falls() || !limit ? undefined : (limit.getBoundingClientRect().top + 1 - field.getBoundingClientRect().top) * (sheet.width / field.clientWidth))
    /** The colours the drawing has. */
    let theme = ''
    const colours = () => { const own = getComputedStyle(field); return ['--bg', '--accent', '--won', '--lost', '--quiet'].map((name) => own.getPropertyValue(name).trim()) }

    /** The picture at rest, a piece in every frame; then nothing is drawn any more. */
    const still = (steps = FILLS) => {
      window.cancelAnimationFrame(frame)
      slides = false
      rests = true
      const pieces = drawing.current?.rest(END, alike, calm.matches ? 1 : steps)
      const step = () => { if (pieces && !pieces.next().done) frame = window.requestAnimationFrame(step) }
      step()
    }
    /** The sand at rest goes with the window's border while that slides. */
    const slide = (from: number, lasts: number) => {
      window.cancelAnimationFrame(frame)
      slides = true
      rests = false
      const step = (clock: number) => {
        if (clock - from > lasts) return still()
        drawing.current!.slide(END, Math.min(1, (clock - from) / LOOSENS), alike, level())
        frame = window.requestAnimationFrame(step)
      }
      step(from)
    }
    light.current = (next) => {
      if (!next && !alike) return
      alike = next
      if (rests) still(CHOOSES)
    }

    /** The eight on their ways, `time` after they were sent. Each stands on its own way, where the styles put it along it. */
    const put = (time: number) => {
      const made = drawing.current
      if (!made) return false
      let left = false
      const down = falls()
      const begins = made.begins()
      for (const [at, mark] of marks().entries()) {
        const [x, y] = [mark.offsetLeft, mark.offsetTop]
        const end = down ? y / field.clientHeight : 1 - x / field.clientWidth
        const reading = now.current.find(({ name }) => name === mark.dataset.stock)!.read
        const part = Math.max(0, Math.min(1, (time - at * LATER) / TAKES))
        const [to, on] = made.place(reading, begins + (end - begins) * (1 - (1 - part) ** 1.6))
        mark.style.translate = `${to - x}px ${on - y}px`
        mark.style.visibility = part <= 0 ? 'hidden' : ''
        if (part < 1) { left = true; mark.dataset.runs = '' } else delete mark.dataset.runs
      }
      return left
    }
    const start = (from: number) => {
      window.cancelAnimationFrame(eight)
      if (calm.matches) { put(1e6); return }
      const step = (time: number) => { if (put(Math.max(0, time - from))) eight = window.requestAnimationFrame(step) }
      put(0)
      eight = window.requestAnimationFrame(step)
    }

    const fit = () => {
      const made = drawing.current
      if (!made || !field.clientWidth) return
      const [bg, accent, won, lost, quiet] = colours()
      theme = [bg, accent, won, lost, quiet].join()
      const down = falls()
      // From the top down no more dots than the grains can cover: a phone that shows the page small has far more of them than one sees.
      const dots = Math.max(1.6, Math.min(2.5, window.devicePixelRatio, down ? Math.sqrt(MOST / (field.clientWidth * field.clientHeight)) : 3))
      const span = (name: string) => { const one = box(name); return down ? [one.offsetLeft * dots, (one.offsetLeft + one.offsetWidth) * dots] as const : [one.offsetTop * dots, (one.offsetTop + one.offsetHeight) * dots] as const }
      const deep = (name: string) => (down ? box(name).offsetHeight : box(name).offsetWidth) * dots
      border = where()
      made.fit(
        { width: Math.round(field.clientWidth * dots), height: Math.round(field.clientHeight * dots), dots, down, line: border * dots, ends: span('ends'), rest: deep('ends'), band: span('band'), first: down ? deep('before') : deep('band') - deep('before'), brim: [box('band').offsetTop * dots, deep('band')] },
        { bg, accent, won, lost, quiet: Number(quiet) },
      )
      setReady((times) => times + 1)
    }
    const follow = () => {
      const made = drawing.current
      if (!made) return
      if (section.dataset.play === undefined && (rests || slides)) { opens = 0; return }
      window.cancelAnimationFrame(eight)
      window.cancelAnimationFrame(frame)
      slides = false
      rests = false
      if (section.dataset.play === 'wait') { made.move(0, 0, 0, level()); put(0); return }
      if (section.dataset.play !== 'run') { opens = 0; put(1e6); return still() }
      const began = performance.now()
      opens = began + SENT
      const step = (clock: number) => {
        const time = Math.max(0, clock - began)
        if (time >= RUNS) return falls() ? still() : slide(clock, LAST)
        made.move(ease(time / LEARNS), run(time), ease((time - 900) / 2300), level())
        frame = window.requestAnimationFrame(step)
      }
      frame = window.requestAnimationFrame(step)
      start(opens)
    }
    /** Another day: the eight run again, and where the window's border moves with the number that are in, the stream goes with it. */
    send.current = () => {
      const made = drawing.current
      if (!made || section.dataset.play === 'wait') return
      const from = performance.now()
      const moves = Math.abs(where() - border) > 1
      if (moves) fit()
      if (moves && (rests || slides)) { if (calm.matches || falls()) still(); else slide(from, SLIDES) }
      start(Math.max(from, opens))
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
          drawing.current = made.flow(sheet)
          fit()
          follow()
          idle(() => warm(6))
        }
        // The waiting picture a few times over: the first ones cost twice the time of the others, and then it is not the show that pays for it.
        const warm = (times: number) => {
          if (gone || !times || section.dataset.play !== 'wait') return
          drawing.current!.move(0, 0, 0, level())
          idle(() => warm(times - 1))
        }
        more()
      })
    }, { rootMargin: '1800px' })
    near.observe(section)
    const again = () => { if (!drawing.current) return; fit(); rests = slides = false; follow() }
    let width = 0
    const size = new ResizeObserver(() => { if (field.clientWidth !== width) { width = field.clientWidth; again() } })
    size.observe(field)
    const play = new MutationObserver(follow)
    play.observe(section, { attributes: true, attributeFilter: ['data-play'] })
    // The page's scrolling changes the same classes, and that must not begin the show anew.
    const dress = () => { if (colours().join() !== theme) again() }
    const root = new MutationObserver(dress)
    root.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] })
    const scheme = window.matchMedia('(prefers-color-scheme: dark)')
    scheme.addEventListener('change', dress)
    return () => {
      gone = true
      window.cancelAnimationFrame(frame)
      window.cancelAnimationFrame(eight)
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
    if (!made || !one) { setTrace(''); explain([]); light.current?.(); return }
    const field = canvas.current!.parentElement!
    const mark = field.querySelector<HTMLElement>(`[data-stock='${one.name}']`)!
    const begins = made.begins()
    const end = getComputedStyle(field).getPropertyValue('--down').trim() === '1' ? mark.offsetTop / field.clientHeight : 1 - mark.offsetLeft / field.clientWidth
    const steps = Array.from({ length: 161 }, (_, step) => made.place(one.read as Reading, begins + ((end - begins) * step) / 160))
    // Without the small steps from tree to tree, which are finer than the line is thick.
    const calm = steps.map((_, at) => { const wide = Math.min(at, 160 - at, 9); const near = steps.slice(at - wide, at + wide + 1); return [0, 1].map((part) => near.reduce((all, one) => all + one[part], 0) / near.length) })
    // It begins in the direction in which it goes on.
    for (let at = 0; at < 9; at++) calm[at] = calm[at].map((_, part) => calm[9][part] + ((9 - at) / 9) * (calm[9][part] - calm[18][part]))
    setTrace(`M${calm.map((at) => at.map((value) => value.toFixed(1)).join(' ')).join('L')}`)
    explain(made.reasons(one.read, one.is ? 1 : -1).map(({ reading, ask, yes }) => ({ text: ASKED[reading](made.asks[reading][ask]), yes })))
    light.current?.(made.alike(one.read))
  }, [answers, chosen, explain, ready])

  const columns = stands(answers)
  return (
    <div className={styles.stream} style={vars({ in: answers.filter(({ is }) => is).length })} data-chosen={chosen ? '' : undefined}>
      <canvas ref={canvas} role="img" aria-label="Past examples run mixed into the model. Most of those that beat SPY end on one side of the border, most others across it" />
      {children}
      {['line', 'ends', 'band', 'before'].map((name) => <i key={name} data-box={name} className={styles.box} aria-hidden="true" />)}
      {trace ? <svg className={styles.way} aria-hidden="true"><path d={trace} /><path d={trace} /></svg> : null}
      {answers.map(({ name, says, sure, is, seat }) => {
        const [spot, level] = [spread(says), spread(says, true)]
        return (
          <span
            key={name}
            className={styles.stock}
            data-stock={name}
            data-in={is ? '' : undefined}
            data-is={name === chosen ? '' : undefined}
            style={vars({ inside: Math.max(0, spot), outside: Math.max(0, -spot), over: Math.max(0, level), under: Math.max(0, -level), seat: is ? seat : answers.filter((other) => !other.is).length - 1 - seat, place: columns.get(name) ?? 0 })}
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
