'use client'

import { useSyncExternalStore, type CSSProperties } from 'react'
import { previewRows } from '@/lib/ranking-preview'
import styles from './Rankings.module.css'

const subscribe = () => () => {}

/** False in the server's HTML and while hydrating, true once in the browser. */
function useInBrowser() {
  return useSyncExternalStore(subscribe, () => true, () => false)
}

/**
 * The picture behind a locked ranking's prompt: rows that look like the list and are
 * not it. They are made up in the browser from a fixed seed (`lib/ranking-preview.ts`),
 * so the server's HTML carries none, nothing is fetched for them, and editing this
 * code can only reveal Latin placeholder words and symbols no exchange lists. The
 * `overlay` surface draws them blurred, dimmed, hidden from assistive technology and
 * inert; the prompt over them is what a reader reads.
 */
export default function RankingPreview({ seed }: { seed: string }) {
  const inBrowser = useInBrowser()
  if (!inBrowser) return null

  return (
    <div className={styles.list} data-ranking-preview="">
      {previewRows(seed).map((row, index) => (
        <div key={row.rank} className={styles.row} style={{ '--i': index } as CSSProperties} data-preview-row="">
          <span className={styles.rank}>{String(row.rank).padStart(2, '0')}</span>
          <span className={styles.identity}>
            <span className={styles.ticker} data-preview-symbol="">{row.symbol}</span>
            <span className={styles.name}>{row.name}</span>
            <span className={styles.meta}>{row.meta}</span>
          </span>
          <span className={styles.parts}>
            {row.parts.map((part) => (
              <span key={part.label} className={styles.part}>
                <span className={styles.partLabel}>{part.label}</span>
                <span className={styles.partValue}>{part.score}</span>
                <span className={styles.track}>
                  <span className={styles.fill} style={{ '--w': `${part.score}%`, '--i': index } as CSSProperties} />
                </span>
              </span>
            ))}
          </span>
          <span className={styles.score}>
            <span className={styles.scoreValue}>{row.score}</span>
            <span className={styles.scoreLabel}>score</span>
          </span>
        </div>
      ))}
    </div>
  )
}
