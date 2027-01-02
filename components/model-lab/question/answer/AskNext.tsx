'use client'

import { LAB } from '@/lib/model-lab/question/words'
import type { Answer } from '@/lib/model-lab/question/types'
import { useAsk } from './useAsk'
import styles from './answer.module.css'

/** Two or three questions that follow from this one. The words are the server's. */
export default function AskNext({ next }: { next: Answer['ask_next'] }) {
  const ask = useAsk()
  if (!next.length) return null
  return (
    <section className={styles.next} data-ask-next="">
      <h2>{LAB.askNext}</h2>
      <ul>
        {next.map(({ code, says, from, moves }) => <li key={code}><button type="button" className={styles.ask} onClick={() => ask(from, moves)}>{says}</button></li>)}
      </ul>
    </section>
  )
}
