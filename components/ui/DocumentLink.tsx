import type { ReactNode } from 'react'
import styles from './DocumentLink.module.css'

/**
 * A company's own document, which the reader opens where it was published: in a new tab, and named for
 * who cannot see the mark. Plain words for one without an address.
 *
 * Usage: `<DocumentLink href={report.href} of="10-K of Qa Short Inc.">Sep 2025</DocumentLink>`
 */
export default function DocumentLink({ href, of, children }: { href: string | null; /** What opens: the form, and whose it is. */ of: string; children: ReactNode }) {
  if (!href) return children
  return <a href={href} target="_blank" rel="noreferrer" className={styles.link}>{children}<span aria-hidden="true">&nbsp;↗</span><span className="sr-only">, {of} (opens in a new tab)</span></a>
}
