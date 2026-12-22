import type { ReactNode } from 'react'
import FactStrip from '@/components/instruments/FactStrip'
import fundamentals from '@/components/stocks/fundamentals/Fundamentals.module.css'
import type { InstrumentFact } from '@/lib/instruments/view'
import styles from './InstrumentPage.module.css'

/**
 * One tab's content: the facts (on an overview), the main chart, the chapters under it and
 * the connections. On a wide screen `rail` sits beside the main chart; on a phone it ends
 * the page, and the facts follow the chart so it opens in the first screen. `children` are `ResearchChapter`s, each with its `measure` colour, parted by
 * hairlines as in Fundamentals.
 *
 * Usage: `<InstrumentPage facts={facts} lead={<InstrumentPanel …/>} rail={<ConnectedTo …/>}>chapters</InstrumentPage>`
 */
export default function InstrumentPage({
  facts,
  lead,
  rail,
  children,
}: {
  facts?: readonly InstrumentFact[]
  /** The tab's main chart, in an `InstrumentPanel`. */
  lead: ReactNode
  rail?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className={styles.page}>
      {facts?.length ? <FactStrip facts={facts} /> : null}
      <div className={styles.grid} data-has-rail={rail ? 'true' : undefined}>
        <div className={styles.lead}>{lead}</div>
        {children ? <div className={`${fundamentals.chapters} ${styles.chapters}`}>{children}</div> : null}
        {rail ? <div className={styles.rail}>{rail}</div> : null}
      </div>
    </div>
  )
}
