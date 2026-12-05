import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import styles from './Fold.module.css'

/**
 * A block that folds behind one line on a phone and stands open from `from` up (md 768 px,
 * xl 1280 px): the board's layout at its widths, a short page on a phone (FV-35). A native
 * `<details>`, so it opens by keyboard and opens itself when an address points inside it.
 * `contents`: several blocks folded behind one line on a phone; from `from` up the fold leaves
 * no box, so each block is an item of the parent's grid as on the board.
 */
export default function Fold({ summary, from, contents, className, children }: { summary: string; from: 'md' | 'xl'; contents?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <details className={cn(styles.fold, from === 'md' ? styles.md : styles.xl, contents && styles.contents, className)} data-fold={from}>
      <summary className={cn(styles.summary, 'text-body-sm text-content-primary')}>
        <span>{summary}</span>
        <ChevronDown aria-hidden="true" className={cn(styles.chevron, 'h-4 w-4 text-content-secondary')} />
      </summary>
      {children}
    </details>
  )
}
