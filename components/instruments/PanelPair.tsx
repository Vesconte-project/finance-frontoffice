import type { ReactNode } from 'react'
import styles from './PanelPair.module.css'

/**
 * Two panels that are read together, in one row where the page has the width for both.
 * `ChapterPair` is for two chapters with headings of their own.
 *
 * Usage: `<PanelPair wide="first"><InstrumentPanel …/><InstrumentPanel …/></PanelPair>`
 */
export default function PanelPair({ wide, inside = false, children }: {
  /** The panel that takes the larger part. */
  wide?: 'first' | 'last'
  /** Inside a chapter, which brings the space around it. */
  inside?: boolean
  children: ReactNode
}) {
  return <div className={styles.pair} data-wide={wide} data-inside={inside ? 'true' : undefined}>{children}</div>
}
