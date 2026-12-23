import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import styles from './HomeWindows.module.css'

/** What a window shows, and the way to that page. */
export default function Title({ href, children }: { href: string; children: ReactNode }) {
  return (
    <h2 className={styles.title}>
      <Link href={href} prefetch={false}>
        {children} <ArrowUpRight size={22} strokeWidth={1.6} aria-hidden="true" />
      </Link>
    </h2>
  )
}
