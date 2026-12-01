import type { ReactNode } from 'react'
import styles from './Personal.module.css'

/** The heading of a personal page: its name, how many items it holds, and one quiet link at the end. */
export default function PersonalHead({
  title,
  count,
  countName,
  children,
}: {
  title: string
  count: number
  /** Names the count for tests and assistive text: `watchlist`, `research`. */
  countName: 'watchlist' | 'research'
  children?: ReactNode
}) {
  const countAttribute = { [`data-${countName}-count`]: '' }
  return (
    <header className={styles.head}>
      <h1 className={styles.title}>{title}</h1>
      <span className={styles.count} {...countAttribute}>{count}</span>
      {children ? <span className={styles.headLink}>{children}</span> : null}
    </header>
  )
}
