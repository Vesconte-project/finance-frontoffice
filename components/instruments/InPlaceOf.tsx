import type { ReactNode } from 'react'
import styles from './InPlaceOf.module.css'

/**
 * What is said while a block's figures are on their way, or did not load, as tall as the place that waits: the page then
 * keeps its height unless figures come. The place itself is laid out under it, unseen and unread.
 * It stays there after the figures come: without it, one that is shorter than the place would pull up what is under it.
 * So a place draws as little as gives it its height.
 *
 * Usage: `<Answered around={(inside) => <InPlaceOf place={waiting}>{inside}</InPlaceOf>} …>`
 */
export default function InPlaceOf({ place, children }: { place: ReactNode; children: ReactNode }) {
  return <div className={styles.root}><div className={styles.place} aria-hidden="true">{place}</div>{children}</div>
}
