import type { ReactNode } from 'react'
import styles from './BandShell.module.css'

/**
 * The shape of the band at the top of a page of an instrument, whatever its kind: who it is, the controls a phone has beside
 * it, and the tab row under both. On a phone the site header steps aside and the band carries the brand, the search and the
 * menu; from tablet width up the site header does.
 *
 * `kind` marks the band of every kind but a company's, whose band marks with `state` whether its figures are here.
 */
export default function BandShell({ label, kind, state, identity, controls, tabs }: {
  /** Names the band to a screen reader. */
  label: string
  kind?: string
  state?: 'loading' | 'ready'
  identity: ReactNode
  controls: ReactNode
  tabs: ReactNode
}) {
  return (
    <section className={styles.chrome} data-ticker-hero="" data-instrument-band={kind} data-ticker-chrome={state} aria-label={`${label} research`}>
      <div className={styles.content}>
        <div className={styles.bar}>
          <div className={styles.identity}>{identity}</div>
          {controls}
        </div>
        <div className={styles.navigation} data-ticker-navigation="" data-chrome-collision="">{tabs}</div>
      </div>
    </section>
  )
}
