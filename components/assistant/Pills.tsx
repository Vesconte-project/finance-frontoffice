import { useId } from 'react'
import { ArrowDownRight } from 'lucide-react'
import { ASSISTANT_COPY as COPY } from '@/lib/assistant-copy'
import type { PageNow, PagePlace } from './pages'
import styles from './Pills.module.css'
import { Network } from './Star'

export function QuestionPills({ questions, onAsk, labelledBy }: { questions: readonly string[]; onAsk: (question: string) => void; labelledBy?: string }) {
  return (
    <ul className={styles.pills} aria-labelledby={labelledBy} aria-label={labelledBy ? undefined : COPY.ask}>
      {questions.map((question) => <li key={question}><button type="button" className={styles.pill} onClick={() => onAsk(question)}>{question}</button></li>)}
    </ul>
  )
}

/** What the panel holds before anything is asked: the network, places to go to and questions to ask. */
export function PanelStart({ band, places, questions, onGo, onAsk }: {
  /** Whether the network is drawn, where there is height for it. */
  band: boolean
  places: ReturnType<PageNow['offer']>['places']
  questions: readonly string[]
  onGo: (destination: PagePlace, name: string) => void
  onAsk: (question: string) => void
}) {
  const id = useId()
  return (
    <div className={styles.start} data-assistant-start="">
      {band ? <div className={styles.band}><Network /></div> : null}
      {places.length ? (
        <section>
          <h3 id={`${id}-go`}>{COPY.goTo}</h3>
          <ul className={styles.pills} aria-labelledby={`${id}-go`}>
            {places.map(({ name, destination }) => (
              <li key={name}>
                <button type="button" className={styles.pill} onClick={() => onGo(destination, name)}>{name}<ArrowDownRight size={14} strokeWidth={1.7} aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {questions.length ? (
        <section>
          <h3 id={`${id}-ask`}>{COPY.ask}</h3>
          <QuestionPills questions={questions} onAsk={onAsk} labelledBy={`${id}-ask`} />
        </section>
      ) : null}
    </div>
  )
}
