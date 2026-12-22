import type { ReactNode } from 'react'
import styles from './ChapterPair.module.css'

/** Two small `ResearchChapter`s in one row on a wide page, one under the other on a narrow one. */
export default function ChapterPair({ children }: { children: ReactNode }) {
  return <div className={styles.pair}>{children}</div>
}
