import type { FiveNumber } from '@/lib/model-lab/question/types'
import { placeOnStrip } from './strip'
import styles from './RangeStrip.module.css'

/**
 * The range as a place on a line: zero in the middle, the two ends, and the result as a dot. For the eye only:
 * the number and the sentence beside it say the same. It has no colour, because none of its places is good or bad.
 */
export default function RangeStrip({ low, high, at, end, ends }: NonNullable<FiveNumber['strip']>) {
  return (
    <span className={styles.strip} aria-hidden="true" data-range-strip="">
      <span className={styles.line}>
        <i className={styles.range} style={{ left: `${placeOnStrip(low, end)}%`, right: `${100 - placeOnStrip(high, end)}%` }} />
        <i className={styles.zero} />
        <i className={styles.at} style={{ left: `${placeOnStrip(at, end)}%` }} />
      </span>
      <span className={styles.ends}><span>{ends[0]}</span><span>0</span><span>{ends[1]}</span></span>
    </span>
  )
}
