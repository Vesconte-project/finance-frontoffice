import Link from 'next/link'
import HeroSearch from '../HeroSearch'
import HomeFooter from '../HomeFooter'
import HomeStudyShell from '../HomeStudyShell'
import opening from '../open/HomeOpen.module.css'
import CoastChart from './CoastChart'
import EndSearch from './EndSearch'
import { DESK, PHONE } from './coast-chart'
import styles from './HomeCoast.module.css'

/** The company's own copy; its printed page 52 is sheet 58 of the file. */
const FILING = 'https://s206.q4cdn.com/795948973/files/doc_financials/2025/ar/10-K-without-Exhibits.pdf#page=58'
const PAPER_ALT = 'Pfizer’s statement of operations in its annual report: total revenues of $62,579 million in 2025.'
const PAGE_ALT = 'Pfizer Inc. on Vesconte: revenue of $62.58 billion last year, and each year since 2021.'

/** A chart of the head offices in Manhattan. One line leaves it, from Pfizer's name, and ends under the same number on our page and in the report behind it. */
export default function HomeCoast() {
  return (
    <HomeStudyShell
      footer={<div className={styles.footer}><HomeFooter /></div>}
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
      {/* The sea keeps the site's dark inks in both themes. */}
      <div className={styles.sea}>
        <section className={styles.island} aria-labelledby="coast-island">
          <div className={styles.water}>
            <CoastChart chart={DESK} className={styles.desk} />
            <CoastChart chart={PHONE} className={styles.phone} />
          </div>
          <div className={styles.title}>
            <h2 id="coast-island">Head offices in Manhattan</h2>
            <p className={styles.desk}>36 companies to look up, each with sales above $5&nbsp;billion, the twelve largest profits in gold.</p>
            <p className={styles.phone}>25 companies to look up, each with sales above $15&nbsp;billion, the twelve largest profits in gold.</p>
            <p>Latest&nbsp;annual&nbsp;reports,&nbsp;December&nbsp;2026. Shore:&nbsp;US&nbsp;Census&nbsp;Bureau.</p>
          </div>
        </section>

        <section className={styles.port} aria-label="Pfizer: its page and its annual report">
          <Link className={styles.window} href="/stocks/PFE/fundamentals" prefetch={false}>
            <span className={styles.bar} aria-hidden="true">
              <span className={styles.dots}><i /><i /><i /></span>
              <span translate="no">vesconte.com/stocks/PFE/<b>fundamentals</b></span>
            </span>
            {/* The files are the exact pixels of the page at the size shown; a second pass would soften its text. */}
            <picture>
              <source media="(max-width: 1023px)" srcSet="/home-study/coast-pfizer-page-phone.webp" />
              <img src="/home-study/coast-pfizer-page.webp" srcSet="/home-study/coast-pfizer-page.webp 1x, /home-study/coast-pfizer-page@2x.webp 2x" alt={PAGE_ALT} width={381} height={621} loading="lazy" />
            </picture>
          </Link>
          <a className={styles.paper} href={FILING}>
            <picture>
              <source media="(max-width: 1023px)" srcSet="/home-study/coast-pfizer-paper-phone.svg" />
              <source media="(max-width: 1199px)" srcSet="/home-study/coast-pfizer-paper-two.svg" />
              <img src="/home-study/coast-pfizer-paper.svg" alt={PAPER_ALT} width={969} height={370} loading="lazy" />
            </picture>
          </a>
          <i className={styles.fall} aria-hidden="true" />
          <i className={styles.level} aria-hidden="true" />
          <i className={styles.mark} aria-hidden="true" />
          <p className={styles.source}><a href={FILING}>Pfizer Inc., Form 10-K for 2025, filed February 26, 2026, page 52.</a></p>
          <div className={styles.end}>
            <h2>Look up another company</h2>
            <div className={styles.search}><EndSearch placeholder="Search a company" /></div>
          </div>
        </section>
      </div>
    </HomeStudyShell>
  )
}
