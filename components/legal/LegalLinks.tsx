import Link from 'next/link'
import { legalPath, openLegalDocuments } from '@/lib/legal'
import { COMPLAINTS_BOOK_URL } from '@/lib/legal/page-words'
import styles from './Legal.module.css'

/** The legal pages and the complaints book, for a page that has no footer. Nothing while no document is open. */
export default function LegalLinks() {
  if (openLegalDocuments().length === 0) return null
  return (
    <nav aria-label="Legal" className={styles.links}>
      <Link href={legalPath()} prefetch={false} className={styles.link}>Legal</Link>
      <a href={COMPLAINTS_BOOK_URL} lang="pt" className={styles.link}>Livro de Reclamações</a>
    </nav>
  )
}
