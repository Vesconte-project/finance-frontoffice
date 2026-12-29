import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { FIRST, LAST, STOCKS, type Thesis } from './example'
import { ROAD, ROUND, STACKED, YEARS } from './Loop'

export type Shown = {
  thesis: Thesis
  /** What the last run was made of. The chart keeps its level until there is another. */
  ran: Thesis
  /** What the pointer is at, and what has just been pressed: the `data-at` of a stock, a list or the button. */
  hand: string | null
  press: string | null
  /** The line is not there, comes out of the button and stands at the tunnel, goes round the hill, or has come to the report. */
  runs: 'wait' | 'leaves' | 'goes' | 'there'
  /** Counts the runs, so that each one is drawn anew. */
  turn: number
  year: number
  /** The reader asked for this run, so its result is read out. */
  asked: boolean
}

/** What the server sends, and what is left when the show is over. */
const OVER: Shown = { thesis: LAST, ran: LAST, hand: null, press: null, runs: 'there', turn: 0, year: YEARS, asked: false }
const BEFORE: Shown = { ...OVER, thesis: FIRST, runs: 'wait', year: 0 }

/** Somebody makes a model: the last two stocks, three choices, and Run test, half a second apart. When, where, and what changes then. */
const STEPS: [number, string, Partial<Thesis>?][] = [
  [0, STOCKS[6]],
  [250, STOCKS[6], { stocks: STOCKS.slice(0, 7) }],
  [370, STOCKS[7]],
  [720, STOCKS[7], { stocks: STOCKS }],
  [840, 'model'],
  [1190, 'model', { model: LAST.model }],
  [1310, 'days'],
  [1660, 'days', { days: LAST.days }],
  [1780, 'sure'],
  [2130, 'sure', { sure: LAST.sure }],
  [2250, 'run'],
]
const PRESSED = 2600

/**
 * The window works once by itself when its stocks are in view, and the line leaves the button as soon as it is pressed.
 * Where the hill stands under the window, the way round it begins when it can be seen. The scroll is never held. A reader
 * who jumps past it or comes in with the keyboard has the finished picture; one who changes something goes on from there.
 */
export function useShow(root: RefObject<HTMLElement | null>, hill: RefObject<HTMLElement | null>) {
  const { reducedMotion } = useScrollRuntime()
  const [shown, show] = useState(OVER)
  const timers = useRef<number[]>([])
  const eyes = useRef<IntersectionObserver[]>([])
  const leave = useRef<(() => void) | null>(null)

  const later = (at: number, what: () => void) => { timers.current.push(window.setTimeout(what, at)) }
  /** Once, when so much of a thing is in view or above it. */
  const when = (what: Element, share: number, then: (entry: IntersectionObserverEntry) => void, before?: () => void) => {
    const eye = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1]
      if (entry.intersectionRatio < share) return before?.()
      eye.disconnect()
      then(entry)
    }, { rootMargin: '1000000px 0px 0px 0px', threshold: [0, share] })
    eye.observe(what)
    eyes.current.push(eye)
  }
  /** Everything that was still to come does not. */
  const still = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer))
    eyes.current.forEach((eye) => eye.disconnect())
    timers.current = []
    eyes.current = []
    leave.current?.()
    leave.current = null
  }, [])
  /** Nor when the reader has left the page, whoever began the run. */
  useEffect(() => still, [still])

  /** The line leaves the button, goes round the hill and brings the report of what is chosen now. */
  const send = useCallback((calm: boolean, asked: boolean) => {
    if (calm) {
      show((now) => ({ ...now, ran: now.thesis, hand: null, runs: 'there', turn: now.turn + 1, year: YEARS, asked }))
      return
    }
    show((now) => ({ ...now, ran: now.thesis, hand: null, press: asked ? null : 'run', runs: 'leaves', turn: now.turn + 1, year: 0, asked }))
    const round = () => {
      show((now) => ({ ...now, runs: 'goes' }))
      later(ROUND, () => { still(); show((now) => ({ ...now, runs: 'there', year: YEARS })) })
    }
    later(ROAD, () => { if (window.matchMedia(STACKED).matches) when(hill.current!, 0.5, round); else round() })
  }, [hill, still])

  useEffect(() => {
    const section = root.current
    if (!section || reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (section.getBoundingClientRect().top < window.innerHeight) return
    const at = (name: string) => section.querySelector(`[data-at="${name}"]`)!

    const finish = () => {
      if (!leave.current) return
      still()
      show(OVER)
    }
    const focus = (event: FocusEvent) => { if ((event.target as Element).matches(':focus-visible')) finish() }
    const past = new IntersectionObserver(([entry]) => { if (entry.boundingClientRect.bottom < 0) finish() })
    past.observe(section)
    eyes.current.push(past)
    section.addEventListener('focusin', focus)
    window.addEventListener('beforeprint', finish)
    leave.current = () => {
      section.removeEventListener('focusin', focus)
      window.removeEventListener('beforeprint', finish)
    }

    when(at('stocks'), 0.95, (entry) => {
      if (entry.boundingClientRect.top < -window.innerHeight / 3) return finish()
      STEPS.forEach(([time, hand, thesis]) => later(time, () => show((now) => ({ ...now, hand, press: thesis ? hand : null, thesis: { ...now.thesis, ...thesis } }))))
      later(PRESSED - 100, () => when(at('run'), 0.95, () => later(100, () => send(false, false))))
    }, () => show(BEFORE))
    return finish
  }, [root, reducedMotion, send, still])

  /** The reader takes the window over as it stands. A line that is on its way comes home. */
  const take = () => {
    if (!leave.current || shown.runs !== 'wait') return
    still()
    show((now) => ({ ...now, hand: null, press: null }))
  }
  /** Other choices are another run, and that one has not been made. */
  const choose = (choice: Partial<Thesis>) => {
    still()
    show((now) => ({ ...now, thesis: { ...now.thesis, ...choice }, hand: null, press: null, runs: 'wait', year: 0 }))
  }
  const run = (calm: boolean) => {
    still()
    send(calm, true)
  }
  /** The line has passed a tick, by its own clock. */
  const pass = (year: number) => show((now) => (now.runs === 'goes' ? { ...now, year } : now))
  return { shown, take, choose, run, pass }
}
