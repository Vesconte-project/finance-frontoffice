import type { FiveNumber } from '@/lib/model-lab/question/types'
import styles from './RangeStrip.module.css'

/**
 * The range as a place on a line: zero in the middle, the two ends, and the result as a dot. For the eye only:
 * the number and the sentence beside it say the same. It has no colour, because none of its places is good or bad.
 */
export default function RangeStrip({ low, high, at, end, ends }: NonNullable<FiveNumber['strip']>) {
  const place = (value: number) => Math.max(0, Math.min(100, ((value + end) / (2 * end)) * 100))
  return (
    <span className={styles.strip} aria-hidden="true" data-range-strip="">
      <span className={styles.line}>
        <i className={styles.range} style={{ left: `${place(low).toFixed(2)}%`, right: `${(100 - place(high)).toFixed(2)}%` }} />
        <i className={styles.zero} />
        <i className={styles.at} style={{ left: `${place(at).toFixed(2)}%` }} />
      </span>
      <span className={styles.ends}><span>{ends[0]}</span><span>0</span><span>{ends[1]}</span></span>
    </span>
  )
}
