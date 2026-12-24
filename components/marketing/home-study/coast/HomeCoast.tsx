import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import BrowserWindow from '../window/BrowserWindow'
import HeroSearch from '../HeroSearch'
import HomeFooter from '../HomeFooter'
import HomeStudyShell from '../HomeStudyShell'
import EndSearch from '../above/EndSearch'
import opening from '../open/HomeOpen.module.css'
import CoastChart from './CoastChart'
import { DESK, PHONE } from './coast-chart'
import styles from './HomeCoast.module.css'

const FILING = 'https://s2.q4cdn.com/470004039/files/doc_earnings/2026/q4/filing/10K-Q4-2026-as-filed.pdf'
const PAPER_ALT = 'Apple’s income statement in its annual report: total net sales of $478,834 million in the year ended September 26, 2026.'
const PAGE_ALT = 'Apple’s page on Vesconte: revenue of $478.83 billion in fiscal 2026, and each year since 2021.'

/** A chart of the companies round one bay. One line leaves it, from Apple, and ends between Apple's page and the report behind it. */
export default function HomeCoast() {
  return (
    <HomeStudyShell
      footer={<HomeFooter />}
      hero={
        <div className={opening.first}>
          <div className={opening.opening}>
            <div className={opening.room} data-field-obstacle aria-hidden="true" />
            <h1><span>Look up a company</span> <span>before you invest.</span></h1>
            <p className={opening.lede}>What it earns, what it owes and what it pays its shareholders, each number with its source and date.</p>
            <div className={opening.search}><HeroSearch placeholder="Search a company" /></div>
            <p className={opening.reach}>About 650 listed companies, free to read without an account.</p>
          </div>
        </div>
      }
    >
      <div className={styles.sea}>
        <section className={styles.bay} aria-labelledby="coast-bay">
          <div className={styles.title}>
            <h2 id="coast-bay">Around San Francisco Bay</h2>
            <p>Companies in order along the shore, the <span className={styles.wide}>ten </span>most profitable in gold.</p>
          </div>
          <CoastChart chart={DESK} className={styles.desk} />
          <CoastChart chart={PHONE} className={styles.phone} />
        </section>

        <section className={styles.port} aria-label="Apple: its page and its annual report">
          <i className={styles.fall} aria-hidden="true" />
          <a className={styles.paper} href={FILING}>
            <Image className={styles.desk} src="/home-study/coast-paper.svg" alt={PAPER_ALT} width={606} height={637} unoptimized />
            <Image className={styles.phone} src="/home-study/coast-paper-phone.svg" alt={PAPER_ALT} width={350} height={396} unoptimized />
          </a>
          <div className={styles.page}>
            <div className={styles.desk}>
              <BrowserWindow address="/stocks/AAPL/fundamentals" href="/stocks/AAPL/fundamentals" light="/home-study/coast-page-light.webp" dark="/home-study/coast-page-dark.webp" width={474} height={695} alt={PAGE_ALT} />
            </div>
            <div className={styles.phone}>
              <BrowserWindow address="/stocks/AAPL/fundamentals" href="/stocks/AAPL/fundamentals" light="/home-study/coast-page-phone-light.webp" dark="/home-study/coast-page-phone-dark.webp" width={346} height={566} alt={PAGE_ALT} />
            </div>
          </div>
          <i className={styles.level} aria-hidden="true" />
          <p className={styles.source}>Apple Inc., Form 10-K, filed November 3, 2026, page 32.</p>
          <Link className={styles.open} href="/stocks/AAPL" prefetch={false}>See Apple <ArrowUpRight size={18} strokeWidth={1.7} aria-hidden="true" /></Link>
        </section>
      </div>

      <section className={styles.end} aria-labelledby="coast-end">
        <h2 id="coast-end">Look up another company</h2>
        <div className={styles.search}><EndSearch placeholder="Search a company" /></div>
      </section>
    </HomeStudyShell>
  )
}
