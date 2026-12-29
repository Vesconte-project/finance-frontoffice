import type { ReactNode } from 'react'
import styles from './Credit.module.css'

/** The caption of every picture on the page: under a line across the screen, from the column's left edge. `short` stands for it on a phone, in two lines. */
export default function Credit({ className, short, children }: { className?: string; short?: ReactNode; children: ReactNode }) {
  return (
    <p className={className ? `${styles.credit} ${className}` : styles.credit}>
      {short ? <><span className={styles.long}>{children}</span><span className={styles.short}>{short}</span></> : children}
    </p>
  )
}
