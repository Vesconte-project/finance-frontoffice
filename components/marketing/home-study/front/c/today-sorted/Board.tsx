'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { buttonClass } from '@/components/ui/Button'
import SegmentedControl from '@/components/ui/SegmentedControl'
import Credit from '../../../one/Credit'
import caption from '../Caption.module.css'
import edge from '../edge.module.css'
import Play from '../Play'
import { ANSWERS, DAYS, ENTER, LEAVE, type Answer, type Weekday } from './answers'
import Stream, { LATER, SENT, TAKES, type Why } from './Stream'
import styles from './TodaySorted.module.css'

/** The rows that change go out while the eight are on their way; the window turns when the first arrives, the others make room; then the changed ones come in, one by one. */
const ROOM = 220
const LEAVES = TAKES - ROOM
const MADE = 700
const NEXT = 160
const COMES = 400
const LASTS = SENT + 2200

const box = (values: Record<string, number>) => Object.fromEntries(Object.entries(values).map(([key, value]) => [`--${key}`, value])) as CSSProperties
const of = (day: Weekday) => ANSWERS[DAYS.indexOf(day)]

/** The rows that change sides, and of those that stay as few as can be, so that no row passes over another. */
function leaving(was: readonly Answer[], will: readonly Answer[]) {
  const before = new Map(was.map((answer) => [answer.name, answer]))
  const stay = will.filter(({ name, is }) => before.get(name)!.is === is).sort((a, b) => a.at - b.at)
  let kept: Answer[] = []
  const longest: Answer[][] = []
  for (const answer of stay) {
    const best = longest.filter((row) => before.get(row.at(-1)!.name)!.at < before.get(answer.name)!.at).sort((a, b) => b.length - a.length)[0] ?? []
    longest.push([...best, answer])
    if (best.length + 1 > kept.length) kept = [...best, answer]
  }
  return will.filter((answer) => !kept.includes(answer)).map(({ name }) => name)
}

/**
 * The model's answers, and the model at work. The past runs in as sand, mixed; question after question of the trees parts it,
 * and it comes out in order. The page's line is the border at 55% and goes on into the window between In and Out.
 */
export default function Board({ id, still }: { id: string; still: ReactNode }) {
  // The day the stream runs with, the day on the switch, the day the window shows, the day in whose order the rows stand in the page, and the rows between two places.
  const [runs, setRuns] = useState<Weekday>('Today')
  const [day, setDay] = useState<Weekday>('Today')
  const [shown, setShown] = useState<Weekday>('Today')
  const [order, setOrder] = useState<Weekday>('Today')
  // The day the count tells of: it turns with the last row that comes in.
  const [told, setTold] = useState<Weekday>('Today')
  const [gone, setGone] = useState<readonly string[]>([])
  // Only what the reader asks for is read out.
  const [asked, setAsked] = useState(false)
  const [over, setOver] = useState<string | null>(null)
  const [kept, setKept] = useState<string | null>(null)
  const [why, setWhy] = useState<Why>([])
  const board = useRef<HTMLDivElement>(null)
  const touched = useRef(false)
  const showing = useRef<Weekday>('Today')
  const timers = useRef<number[]>([])

  /** The window turns to another day; `sent`: how long ago the eight have left. */
  const turn = useCallback((next: Weekday, sent: number) => {
    for (const timer of timers.current) window.clearTimeout(timer)
    timers.current = []
    setDay(next)
    const settle = () => { showing.current = next; setShown(next) }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { settle(); setGone([]); setOrder(next); setTold(next); return }
    const leave = leaving(of(showing.current), of(next))
    const later = (then: () => void, time: number) => timers.current.push(window.setTimeout(then, time))
    setGone(leave)
    later(settle, ROOM)
    let comes = 0
    for (const [at, name] of leave.entries()) {
      comes = Math.max(MADE, TAKES + of(next).findIndex((answer) => answer.name === name) * LATER - sent, at ? comes + NEXT : 0)
      later(() => setGone((names) => names.filter((other) => other !== name)), comes)
    }
    later(() => setTold(next), Math.max(comes, ROOM))
    later(() => setOrder(next), Math.max(comes, MADE) + COMES)
  }, [])

  // The section begins to play when it is seen (Play.tsx): it waits with yesterday's answers, and today's come with the eight.
  useEffect(() => {
    const section = board.current?.closest('section')
    if (!section) return
    let timer = 0
    const at = (next: Weekday) => { showing.current = next; setDay(next); setShown(next); setOrder(next); setTold(next); setGone([]) }
    const follow = () => {
      window.clearTimeout(timer)
      if (touched.current) return
      if (section.dataset.play === 'wait') at('Thu')
      else if (section.dataset.play === 'run') timer = window.setTimeout(() => turn('Today', LEAVES), SENT + LEAVES)
      else if (showing.current !== 'Today') at('Today')
    }
    const watch = new MutationObserver(follow)
    follow()
    watch.observe(section, { attributes: true, attributeFilter: ['data-play'] })
    const waiting = timers
    return () => {
      window.clearTimeout(timer)
      for (const one of waiting.current) window.clearTimeout(one)
      watch.disconnect()
    }
  }, [turn])

  const choose = (next: Weekday) => {
    touched.current = true
    setAsked(true)
    setRuns(next)
    turn(next, 0)
  }
  const explain = useCallback((next: Why) => setWhy(next), [])
  const release = useCallback(() => { setOver(null); setKept(null) }, [])

  const answers = of(shown)
  const rows = of(order).map(({ name }) => name)
  const inside = answers.filter(({ is }) => is).length
  const count = of(told).filter(({ is }) => is).length
  const changed = of(told).filter((answer) => answer.new).length
  const chosen = over ?? kept
  const days = <SegmentedControl options={DAYS} value={day} onChange={choose} ariaLabel="Day" />

  // Wherever the focus is: Safari gives none to a button that is clicked.
  useEffect(() => {
    if (!chosen) return
    const leave = (event: KeyboardEvent) => { if (event.key === 'Escape') release() }
    document.addEventListener('keydown', leave)
    return () => document.removeEventListener('keydown', leave)
  }, [chosen, release])

  return (
    <Play className={styles.section} aria-labelledby={id} start={0.6} lasts={LASTS}>
      <div ref={board} className={`${edge.edge} ${styles.board}`} style={box({ in: inside, rows: Math.max(inside, answers.length - inside) })}>
        <Stream answers={of(runs)} day={runs} chosen={chosen} choose={setOver} explain={explain}>{still}</Stream>
        <h2 id={id}>Your model, <span>every day</span></h2>
        <p className={styles.key}><b>16,000 past examples</b> <span><i data-won="" />Beat SPY</span> <span><i />Did not</span></p>

        <div className={styles.window} role="group" aria-label="A model’s answers, an example">
          <div className={styles.bar} aria-hidden="true"><span><i /><i /><i /></span><p><span>vesconte.com</span><b><span>/lab/models</span>/my-8-stocks</b></p></div>
          <h3>My 8 stocks <span>against SPY</span></h3>
          <div className={styles.head} data-start>
            <p aria-live={asked ? 'polite' : undefined}><strong key={count} data-turned={told === 'Today' ? '' : undefined}>{count} in</strong>, of {answers.length}</p>
            <em>Example</em>
            {days}
          </div>
          <p className={styles.since}>{changed ? <>{changed} changed<span> since {told === 'Today' ? 'yesterday' : 'the day before'}</span></> : 'No change'}</p>
          <i className={styles.limit} data-limit="" aria-hidden="true" />
          <div className={styles.list}>
            <p className={styles.group}>In</p>
            <p className={styles.group} data-under="">Out</p>
            <ul onPointerLeave={() => setOver(null)}>
              {[...answers].sort((a, b) => rows.indexOf(a.name) - rows.indexOf(b.name)).map(({ name, kind, sure, is, at, seat, new: turned }) => (
                <li key={name} data-in={is ? '' : undefined} data-new={turned ? '' : undefined} data-gone={gone.includes(name) ? '' : undefined} data-is={name === chosen ? '' : undefined} style={box({ at, seat, below: is ? 0 : 1 })}>
                  <button
                    type="button"
                    aria-pressed={name === kept}
                    onClick={() => { if (name === kept) release(); else setKept(name) }}
                    onPointerEnter={(event) => { if (event.pointerType === 'mouse') setOver(name) }}
                    onFocus={(event) => { if (event.currentTarget.matches(':focus-visible')) setOver(name) }}
                    onBlur={() => setOver(null)}
                  >
                    <svg viewBox="0 0 10 10" aria-hidden="true">{is ? <path d="M5 1 9.5 9h-9z" /> : <circle cx="5" cy="5" r="3.6" />}</svg>
                    <b>{name} <span>{kind}</span></b>
                    <span className="sr-only">{is ? 'In' : 'Out'}</span>
                    {turned ? <small>was {is ? 'out' : 'in'}</small> : null}
                    <span className={styles.sure}>{sure}%<span> sure</span></span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {/* On a phone the days stand here for the eye, so also for the keyboard; only one of the two is ever there (display). */}
          <div className={styles.days}>{days}</div>
          <p className={styles.rule}>
            {why.length ? why.map(({ text, yes }) => <span key={text}>{text} <b>{yes ? 'Yes' : 'No'}</b></span>) : <span>In from {ENTER}% sure, out again under {LEAVE}%.</span>}
          </p>
        </div>

        <Link href="/lab/models" prefetch={false} className={`${buttonClass()} ${styles.go}`}>See models</Link>
      </div>
      <Credit className={caption.credit} short="The examples, the companies and their numbers are invented.">
        The past examples, the eight companies and their numbers are invented.
      </Credit>
    </Play>
  )
}
