import type { ReactNode } from 'react'
import styles from './InPlaceOf.module.css'

/**
 * What is said while a block's figures are on their way, or did not load, as tall as the place that waits: the page then
 * keeps its height unless figures come. The place itself is laid out under it, unseen and unread. A block whose figures
 * have chapters under them keeps them in here too, over a place as tall as the most that can come.
 *
 * Usage: `<Answered around={(inside) => <InPlaceOf place={waiting}>{inside}</InPlaceOf>} …>`
 */
export default function InPlaceOf({ place, children }: { place: ReactNode; children: ReactNode }) {
  return <div className={styles.root}><div className={styles.place} aria-hidden="true">{place}</div>{children}</div>
}
