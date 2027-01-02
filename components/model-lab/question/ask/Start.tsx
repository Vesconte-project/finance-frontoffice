'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { labHref } from '@/lib/model-lab/ia'
import type { AskStart, Move } from '@/lib/model-lab/question/types'
import { ASK, drawnNames, KIND_WORDS, LAB, rowsText, RUN_STATE_WORDS } from '@/lib/model-lab/question/words'
import QuestionBox from '../box/QuestionBox'
import StarterDrawing from '../drawings/StarterDrawing'
import styles from './Ask.module.css'

/** Before a question: the box, things to begin with, three questions, and the person's last ones. */
export default function Start({ start, text, busy, onAsk, onMove, children }: Readonly<{ start: AskStart; text: string; busy: boolean; onAsk: (typed: string) => void; onMove: (moves: readonly Move[], starter?: string) => void; children?: ReactNode }>) {
  return (
    <>
      <QuestionBox text={text} onAsk={onAsk} onPick={(moves) => onMove(moves)} busy={busy} />
      {children}
      <div className={styles.begin}>
        <span className={styles.cap}>{LAB.enter}</span>
        {start.begin_with.map((thing) => <button key={thing.name} type="button" className={styles.beginThing} onClick={() => onMove(thing.moves)}>{thing.name}</button>)}
      </div>
      {start.starters.length ? (
        <section aria-labelledby="ask-starters">
          <h2 id="ask-starters" className={styles.h2}>{LAB.beginWith}</h2>
          <ul className={styles.cards}>
            {start.starters.map((starter) => (
              <li key={starter.starter} className={styles.card}>
                <div className={styles.picture}><StarterDrawing starter={starter} /></div>
                <div className={styles.cardWords}>
                  <p className={styles.key}>
                    {drawnNames(starter).map((name, i) => <span key={name}>{starter.drawing ? <i data-line={i} aria-hidden="true" /> : null}{name}</span>)}
                    {starter.counted ? <span><i data-line={1} aria-hidden="true" />{starter.counted.says}</span> : null}
                    {starter.first_year && starter.last_year ? <span>{starter.first_year} to {starter.last_year}</span> : null}
                  </p>
                  <p className={styles.cap}>{KIND_WORDS[starter.kind]}</p>
                  <h3 className={styles.cardTitle}><button type="button" className={styles.cardButton} onClick={() => onMove(starter.moves, starter.starter)}>{starter.title}</button></h3>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {start.last.length ? (
        <section aria-labelledby="ask-last">
          <div className={styles.listHead}><h2 id="ask-last" className={styles.h2}>{LAB.last}</h2><Link href={labHref.runs()} className={styles.quiet}>{ASK.allRuns}</Link></div>
          <ul className={styles.last}>
            {start.last.map((row) => (
              <li key={row.test_id}>
                <Link href={row.opens === 'question' ? labHref.answer(row.test_id) : labHref.run(row.run_id ?? row.test_id)} className={styles.lastTitle}>{row.title}</Link>
                <span className={styles.lastFact}>{row.type_says}</span>
                <span className={styles.lastFact}>{row.state === 'finished' && row.counted ? `${rowsText(row.counted.rows, row.counted.row_is)}${row.counted.judged ? ` ${ASK.judged}` : ''}` : RUN_STATE_WORDS[row.state]}</span>
                <Link href={row.opens === 'question' ? labHref.ask({ from: row.test_id }) : labHref.newRun(row.question_id, { again: row.test_id })} className={styles.quiet} aria-label={`${LAB.testAgain}: ${row.title}`}>{LAB.testAgain}</Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  )
}
