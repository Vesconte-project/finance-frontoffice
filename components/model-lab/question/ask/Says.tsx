'use client'

import type { RefObject } from 'react'
import type { Ask, Move } from '@/lib/model-lab/question/types'
import { ASK, LAB } from '@/lib/model-lab/question/words'
import { PartMenu, type Adding } from './Things'
import styles from './Ask.module.css'

/** "This will run": the server's sentences. An underlined part opens what it is about, and a change shows what it was. */
export default function Says({ ask, act, onAdd, onChoice, busy, heading }: Readonly<{ ask: Ask; act: (moves: readonly Move[]) => void; onAdd: (adding: Adding) => void; onChoice: (number: number) => void; busy: boolean; heading: RefObject<HTMLHeadingElement | null> }>) {
  const drawn = new Set(ask.says.flat().flatMap((part) => (part.change === null ? [] : [part.change])))
  const loose = ask.changes.filter((_, i) => !drawn.has(i))
  const undo = ask.changes.filter((change) => change.undo.length)
  const word = (part: Ask['says'][number][number], key: number) => {
    const change = part.change === null ? null : ask.changes[part.change]
    const thing = part.line === null ? null : ask.parts.find((one) => one.line === part.line)
    const look = change ? styles.changed : styles.open
    const inside = thing ? <PartMenu part={thing} ask={ask} act={act} onAdd={onAdd} busy={busy} className={look}>{part.text}</PartMenu>
      : part.choice !== null ? <button type="button" className={look} onClick={() => onChoice(part.choice as number)}>{part.text}</button>
      : change ? <span className={look}>{part.text}</span> : part.text
    return <span key={key}>{change ? <><del className={styles.was}>{change.was}</del>{' '}</> : null}{inside}</span>
  }
  return (
    <section className={styles.panel} aria-labelledby="ask-says">
      <h2 ref={heading} id="ask-says" tabIndex={-1} className={styles.h2}>{LAB.willRun}</h2>
      {ask.says.map((sentence, i) => <p key={i} className={i === 0 ? styles.sentence : styles.reads}>{sentence.map(word)}</p>)}
      {ask.not_found.length ? <p className={styles.reads}>{ASK.notInIt}</p> : null}
      {ask.dropped.length ? <p className={styles.reads}>{ASK.leftOut}: {ask.dropped.join(', ')}</p> : null}
      {loose.length ? (
        <dl className={styles.changes}>
          {loose.map((change) => (
            <div key={change.path}>
              <dt>{change.name}{change.why === 'facts_changed' ? <span className={styles.fine}>{ASK.dataChanged}</span> : null}</dt>
              <dd><del className={styles.was}>{change.was}</del> <span className={styles.changed}>{change.now}</span></dd>
            </div>
          ))}
        </dl>
      ) : null}
      {undo.map((change) => <button key={change.path} type="button" className={styles.quiet} aria-label={undo.length > 1 ? `${ASK.undo}: ${change.name}` : undefined} onClick={() => act(change.undo)}>{ASK.undo}{undo.length > 1 ? `: ${change.name}` : ''}</button>)}
    </section>
  )
}
