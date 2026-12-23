import type { CSSProperties } from 'react'
import Link from 'next/link'
import HeroSearch from '../HeroSearch'
import HomeFooter from '../HomeFooter'
import HomeStudyShell from '../HomeStudyShell'
import AppleSheet from './AppleSheet'
import ComparedRows from './ComparedRows'
import { DRAWINGS } from './sales-map'
import SalesMap from './SalesMap'
import styles from './HomeMarket.module.css'

/** How tall the map is at each page width; the stylesheet picks one and starts the sections after it. */
const room = Object.fromEntries(Object.entries(DRAWINGS).map(([name, { height }]) => [`--${name}`, `${height}px`])) as CSSProperties

/** The market itself, one company opened, and companies compared. */
export default function HomeMarket() {
  return (
    <HomeStudyShell
      footer={<HomeFooter />}
      hero={
        <div className={styles.first} style={room}>
          <div className={styles.top}>
            <div className={styles.words} data-field-obstacle>
              <h1>See what a company earns, owes and pays.</h1>
              <p>Look it up before you invest, with the source and date of every figure. <span>About 650 listed companies, free to read.</span></p>
              <div className={styles.search}><HeroSearch placeholder="Company name or code" /></div>
            </div>
          </div>
          <SalesMap />
        </div>
      }
    >
      <div className={styles.after} style={room}>
        <div className={styles.ground}>
          <section className={styles.section}>
            <header>
              <h2>Open one and read it</h2>
              <p>Where each dollar of Apple’s sales went in its last fiscal year.</p>
            </header>
            <AppleSheet />
          </section>
          <section className={styles.section}>
            <header>
              <h2>Compare them on equal terms</h2>
              <p>What each one earns, owes and pays out for every $100 of its sales.</p>
              <Link prefetch={false} href="/picks/weekly">See this week’s ranking</Link>
            </header>
            <ComparedRows />
            <p className={styles.note}>Last fiscal year. Debt without leases. Paid to shareholders is dividends and share buybacks.</p>
          </section>
        </div>
      </div>
    </HomeStudyShell>
  )
}
