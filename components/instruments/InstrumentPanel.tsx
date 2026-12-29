import type { CSSProperties, ReactNode } from 'react'
import fundamentals from '@/components/stocks/fundamentals/Fundamentals.module.css'
import LoadingPulse from '@/components/ui/LoadingPulse'
import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'
import { cn } from '@/lib/utils'
import styles from './InstrumentPanel.module.css'

/**
 * The solid panel a chart or a list stands in, with the lit top edge of the Fundamentals
 * chart panels. It keeps its place while the block loads and when it fails.
 *
 * Usage: `<InstrumentPanel title="Rate" meta="US$ for 1 euro"><SeriesChart …/></InstrumentPanel>`.
 * Inside a `ResearchChapter`, which already has a heading, leave `title` out.
 */
export default function InstrumentPanel({
  title,
  meta,
  actions,
  measure,
  note,
  state = 'ready',
  minHeight,
  children,
}: {
  /** At most four words. Also names the block when it fails or loads. */
  title?: string
  /** Unit or basis, beside the title. */
  meta?: ReactNode
  /** A control that changes this block. */
  actions?: ReactNode
  /** The colour of what it measures; a chapter's own `measure` by default. */
  measure?: string
  /** The quiet line at the foot: source and date. */
  note?: ReactNode
  /** `notice`: the children are what is said in place of the block, in the middle of its room. */
  state?: 'ready' | 'loading' | 'failed' | 'notice'
  /** Height kept while loading, when it fails and around a notice, as a CSS length, so the page does not move. */
  minHeight?: string
  children?: ReactNode
}) {
  const style = {
    ...(measure ? { '--chapter-measure': measure } : null),
    ...(minHeight ? { '--panel-min-height': minHeight } : null),
  } as CSSProperties
  return (
    <section className={cn(fundamentals.chartPanel, styles.panel)} style={style} aria-label={title} aria-busy={state === 'loading' || undefined} data-instrument-panel={state}>
      {title || meta || actions ? (
        <header className={styles.head}>
          {title ? <h2 className={styles.title}>{title}</h2> : null}
          {meta ? <span className={styles.meta}>{meta}</span> : null}
          {actions ? <div className={styles.actions}>{actions}</div> : null}
        </header>
      ) : null}
      {state === 'loading' ? (
        <div className={styles.waiting}><LoadingPulse label={`Loading ${title ?? 'chart'}`} /></div>
      ) : state === 'failed' ? (
        <div className={styles.failed}>
          <StatePrompt
            id="company.failed"
            params={{ ticker: title ?? 'Chart' }}
            actions={(copy) => <RetryButton feedback={false} variant="primary" size="sm" analyticsId="instrument_block_retry">{copy.primary}</RetryButton>}
          />
        </div>
      ) : state === 'notice' ? <div className={styles.failed}>{children}</div> : children}
      {note && state === 'ready' ? <p className={styles.note}>{note}</p> : null}
    </section>
  )
}
