'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { buttonClass } from '@/components/ui/Button'
import SegmentedControl from '@/components/ui/SegmentedControl'
import Credit from '../../../one/Credit'
import caption from '../Caption.module.css'
import edge from '../edge.module.css'
import { ANSWERS, DAYS, ENTER, LEAVE, type Weekday } from './answers'
import Stream from './Stream'
import styles from './TodaySorted.module.css'
import { why as explain, type Why } from './why'

const box = (values: Record<string, number>) => Object.fromEntries(Object.entries(values).map(([key, value]) => [`--${key}`, value])) as CSSProperties
const of = (day: Weekday) => ANSWERS[DAYS.indexOf(day)]

/**
 * The model's answers, and what they rest on: the past runs in as sand, and each company's row gets as much of it as the
 * model is sure. The page's line is the border at 55%, between In and Out.
 */
export default function Board({ id }: { id: string }) {
  const [day, setDay] = useState<Weekday>('Today')
  // Only what the reader asks for is read out.
  const [asked, setAsked] = useState(false)
  const [over, setOver] = useState<string | null>(null)
  const [kept, setKept] = useState<string | null>(null)
  const [why, setWhy] = useState<Why>([])
  const release = useCallback(() => { setOver(null); setKept(null) }, [])

  const answers = of(day)
  const inside = answers.filter(({ is }) => is).length
  const changed = answers.filter((answer) => answer.new).length
  const chosen = over ?? kept
  const choose = (next: Weekday) => { setAsked(true); setDay(next) }
  const days = <SegmentedControl options={DAYS} value={day} onChange={choose} ariaLabel="Day" />

  useEffect(() => {
    const one = answers.find(({ name }) => name === chosen)
    let late = false
    void (one ? explain(one.read, one.is) : Promise.resolve([])).then((next) => { if (!late) setWhy(next) })
    return () => { late = true }
  }, [answers, chosen])

  // Wherever the focus is: Safari gives none to a button that is clicked.
  useEffect(() => {
    if (!chosen) return
    const leave = (event: KeyboardEvent) => { if (event.key === 'Escape') release() }
    document.addEventListener('keydown', leave)
    return () => document.removeEventListener('keydown', leave)
  }, [chosen, release])

  return (
    <section className={styles.section} aria-labelledby={id}>
      <div className={`${edge.edge} ${styles.board}`} style={box({ in: inside })}>
        <Stream answers={answers} chosen={chosen} />
        <h2 id={id}>Your model, <span>every day</span></h2>
        <p className={styles.key}><b>16,000 past examples</b> <span><i data-won="" />Beat SPY</span> <span><i />Did not</span></p>

        <div className={styles.window} role="group" aria-label="A model’s answers, an example">
          <div className={styles.bar} aria-hidden="true"><span><i /><i /><i /></span><p><span>vesconte.com</span><b><span>/lab/models</span>/my-8-stocks</b></p></div>
          <h3>My 8 stocks <span>against SPY</span></h3>
          <div className={styles.head}>
            <p aria-live={asked ? 'polite' : undefined}><strong>{inside} in</strong>, of {answers.length}</p>
            <em>Example</em>
            {days}
          </div>
          <p className={styles.since}>{changed ? <>{changed} changed<span> since {day === 'Today' ? 'yesterday' : 'the day before'}</span></> : 'No change'}</p>
          <i className={styles.limit} aria-hidden="true" />
          <div className={styles.list}>
            <p className={styles.group}>In</p>
            <p className={styles.group} data-under="">Out</p>
            <ul onPointerLeave={() => setOver(null)}>
              {[...answers].sort((a, b) => a.at - b.at).map(({ name, kind, sure, is, at, new: turned }) => (
                <li key={name} data-in={is ? '' : undefined} data-new={turned ? '' : undefined} data-is={name === chosen ? '' : undefined} style={box({ at, below: is ? 0 : 1 })}>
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
                    <span className={styles.sure}>{sure}% sure{turned ? <small>was {is ? 'out' : 'in'}</small> : null}</span>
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
    </section>
  )
}
