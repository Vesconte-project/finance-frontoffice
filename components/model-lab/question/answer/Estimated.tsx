import { ChevronRight } from 'lucide-react'
import { estimatedText, RESULT } from '@/lib/model-lab/question/words'
import type { Answer } from '@/lib/model-lab/question/types'
import Said from './Said'
import styles from './answer.module.css'

/** What the days that we estimated do to this answer, in one line or a small card. The table is in "What was assumed". */
export default function Estimated({ answer, className = '' }: { answer: Answer; className?: string }) {
  const { estimated, extras } = answer
  if (!estimated?.measures.length) return null
  const moved = extras.filter((x) => x.extra === 'estimated_day_moved' && x.says.length)
  const without = extras.filter((x) => x.extra === 'without_estimated_values' && x.says.length)
  const all = estimatedText(estimated.rows_with, estimated.of)
  if (!all && !moved.length) return null
  return (
    <section aria-label="Estimated days" className={`${styles.panel} ${styles.est} ${className}`} data-estimated="">
      <p className={styles.fine}>
        {moved.length ? moved.map((x, i) => <span key={i}><Said pieces={x.says} /></span>) : <b className={styles.strong}>{all}</b>}
        {without.length ? <span className={styles.rest}>{without.map((x, i) => <span key={i}> <Said pieces={x.says} /></span>)}</span> : null}
      </p>
      <a className={styles.quiet} href="#part-assumed">{moved.length ? RESULT.seeDays : RESULT.seeMeasures}</a>
      <ChevronRight aria-hidden="true" className={styles.go} size={14} />
    </section>
  )
}
