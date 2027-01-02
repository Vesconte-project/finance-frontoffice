import type { Mark, ModelItem } from '@/lib/model-lab/life/read'
import { LIFE, MARK_WORDS, marksLabel } from '@/lib/model-lab/life/words'
import styles from './life.module.css'

/** What came of one forecast, as a shape with its word. */
export const Result = ({ mark }: { mark: Mark }) => <span className={styles.result} data-result={mark}><i className={styles.mark} data-mark={mark} aria-hidden="true" />{MARK_WORDS[mark]}</span>

/** Every forecast of a model, one mark each, the oldest first. */
export function Marks({ marks }: { marks: ModelItem['marks'] }) {
  return <span className={styles.marks} role="img" aria-label={marksLabel(marks)}>{marks.map((one) => <i key={one.statement} className={styles.mark} data-mark={one.mark} />)}</span>
}

export function MarkKeys({ marks }: { marks: readonly Mark[] }) {
  const same = marks.includes('same')
  return (
    <ul className={styles.keys} aria-label="What each mark says">
      <li><i className={styles.mark} data-mark="nearer" aria-hidden="true" />{LIFE.nearer}</li>
      <li><i className={styles.mark} data-mark="further" aria-hidden="true" />{LIFE.further}</li>
      {same ? <li><i className={styles.mark} data-mark="same" aria-hidden="true" />{LIFE.same}</li> : null}
      <li><i className={styles.mark} data-mark="waiting" aria-hidden="true" />{LIFE.waiting}</li>
    </ul>
  )
}
