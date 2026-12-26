'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import SegmentedControl from '@/components/ui/SegmentedControl'
import Credit from '../../../one/Credit'
import caption from '../Caption.module.css'
import edge from '../edge.module.css'
import { ANSWERS, DAYS, ENTER, LEAVE, type Weekday } from './answers'
import Stream from './Stream'
import styles from './TodaySorted.module.css'
import { why as explain, type Why } from './why'

/**
 * The model's answers, and what they rest on: the past runs in as sand, and each company's row gets as much of it as the
 * model is sure.
 */
export default function Board({ id }: { id: string }) {
  const [day, setDay] = useState<Weekday>('Today')
  const [over, setOver] = useState<string | null>(null)
  const [kept, setKept] = useState<string | null>(null)
  const [why, setWhy] = useState<Why>([])
  const release = useCallback(() => { setOver(null); setKept(null) }, [])

  // Which answers are still to come, while the sand is on its first way to them; null when all are there.
  const [awaited, setAwaited] = useState<readonly number[] | null>(null)

  const answers = ANSWERS[DAYS.indexOf(day)]
  const inside = answers.filter(({ is }) => is).length
  const changed = answers.filter((answer) => answer.new).length
  const chosen = over ?? kept
  // The control tells of a press on the day that is shown too, and then there is nothing to do.
  const choose = (next: Weekday) => { if (next !== day) { setAwaited(null); setDay(next) } }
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
      <div className={`${edge.edge} ${styles.board}`}>
        <Stream day={DAYS.indexOf(day)} chosen={answers.findIndex(({ name }) => name === chosen)} onAwait={setAwaited} />
        <h2 id={id}>Your model, <span>every day</span></h2>
        <p className={styles.key}><b>16,000 past examples</b> <span><i data-won="" />Beat SPY</span> <span><i />Did not</span></p>

        <div className={styles.window} role="group" aria-label="A model’s answers, an example">
          <div className={styles.bar} aria-hidden="true"><span><i /><i /><i /></span><p><span>vesconte.com</span><b><span>/lab/models</span>/my-8-stocks</b></p></div>
          <h3>My 8 stocks <span>against SPY</span></h3>
          <div className={styles.head}>
            <p aria-live="polite" data-awaited={awaited?.length ? '' : undefined}><strong>{inside} in</strong>, of {answers.length}</p>
            <em>Example</em>
            {days}
          </div>
          <p className={styles.since} data-awaited={awaited?.length ? '' : undefined}>{changed ? <>{changed} changed<span> since {day === 'Today' ? 'yesterday' : 'the day before'}</span></> : 'No change'}</p>
          <div className={styles.list}>
            <ul onPointerLeave={() => setOver(null)}>
              {answers.map(({ name, kind, sure, is, new: turned }, at) => (
                <li key={name} data-in={is ? '' : undefined} data-is={name === chosen ? '' : undefined} data-awaited={awaited?.includes(at) ? '' : undefined}>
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
                    <span className={styles.sure}><i>{is ? 'In' : 'Out'}</i> {sure}% sure{turned ? <small>was {is ? 'out' : 'in'}</small> : null}</span>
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
