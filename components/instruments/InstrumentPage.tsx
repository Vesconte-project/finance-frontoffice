import type { ReactNode } from 'react'
import fundamentals from '@/components/stocks/fundamentals/Fundamentals.module.css'
import styles from './InstrumentPage.module.css'

/**
 * One tab's content: the main chart, then the chapters under it. An overview leads with
 * `InstrumentHero`, whose readings stand beside its chart. Another tab may put one block of
 * its own data beside a narrow main chart, as `rail`; on a phone it ends the page. `children`
 * are `ResearchChapter`s, each with its `measure` colour, parted by hairlines as in Fundamentals.
 *
 * Usage: `<InstrumentPage lead={<InstrumentHero …/>}>chapters</InstrumentPage>`
 */
export default function InstrumentPage({
  lead,
  rail,
  children,
}: {
  /** The tab's main chart, in an `InstrumentPanel`. */
  lead: ReactNode
  rail?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className={styles.page}>
      <div className={styles.grid} data-has-rail={rail ? 'true' : undefined}>
        <div className={styles.lead}>{lead}</div>
        {children ? <div className={`${fundamentals.chapters} ${styles.chapters}`}>{children}</div> : null}
        {rail ? <div className={styles.rail}>{rail}</div> : null}
      </div>
    </div>
  )
}
