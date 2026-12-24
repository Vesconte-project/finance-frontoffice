import EndSearch from '../above/EndSearch'
import HeroSearch from '../HeroSearch'
import HomeFooter from '../HomeFooter'
import HomeStudyShell from '../HomeStudyShell'
import opening from '../open/HomeOpen.module.css'
import BrowserWindow from '../window/BrowserWindow'
import ApplePlan, { GREAT } from './ApplePlan'
import styles from './HomeSurvey.module.css'

/** Apple's own copy of the report the figures come from. */
const REPORT = 'https://s2.q4cdn.com/470004039/files/doc_earnings/2026/q4/filing/10K-Q4-2026-as-filed.pdf'

const WINDOW_ALT = 'Apple’s page on Vesconte: $478.83 billion in sales in fiscal 2026, and each year since 2021 in four quarters.'

/** Two pictures of one thing, cut for a desk and for a phone; CSS alone picks one. */
function Paper({ phone }: { phone?: boolean }) {
  return (
    <a className={phone ? `${styles.paper} ${styles.onPhone}` : `${styles.paper} ${styles.onDesk}`} href={REPORT}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a vector file, shown as it is */}
      <img
        src={phone ? '/home-study/survey-paper-phone.svg' : '/home-study/survey-paper.svg'}
        width={phone ? 350 : 626}
        height={phone ? 396 : 658}
        loading="lazy"
        className={styles.print}
        alt="Apple’s consolidated statements of operations, as filed. Total net sales: 478,834 million dollars for the year ended September 26, 2026."
      />
    </a>
  )
}

/** A company's place is seen, then drawn. Its sales are written along the drawing; the last one leads down to the filed report, and level from there to our page. */
export default function HomeSurvey() {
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
      <section className={styles.apple} aria-label="Apple’s sales, from the place to the report">
        <ApplePlan />
        <div className={styles.proof}>
          <p className={styles.credit}>Apple Park, Cupertino, California, winter 2021–22. Photograph: County of Santa Clara. Lines: © OpenStreetMap contributors.</p>
          <p className={`${styles.great} ${styles.onPhone}`}><strong>{GREAT}</strong> Apple’s sales, year to September 26, 2026</p>
          <BrowserWindow className={`${styles.window} ${styles.onDesk}`} fit="shrink" address="/stocks/AAPL/fundamentals" href="/stocks/AAPL/fundamentals" light="/home-study/survey-window-light.webp" dark="/home-study/survey-window-dark.webp" width={651} height={851} alt={WINDOW_ALT} />
          <BrowserWindow className={`${styles.window} ${styles.onPhone}`} fit="shrink" address="/stocks/AAPL/fundamentals" href="/stocks/AAPL/fundamentals" light="/home-study/survey-window-phone-light.webp" dark="/home-study/survey-window-phone-dark.webp" width={346} height={566} alt={WINDOW_ALT} />
          <Paper />
          <Paper phone />
          <span className={styles.sounding} aria-hidden="true" />
          <span className={styles.level} aria-hidden="true" />
          <p className={styles.source}>Apple Inc., Form 10-K, page 32, filed November 3, 2026.</p>
        </div>
      </section>

      <section className={styles.ancestor} aria-labelledby="survey-end">
        <picture>
          <source media="(max-width: 1079px)" srcSet="/home-study/survey-portugal-phone.webp" width={1290} height={2283} />
          <img src="/home-study/survey-portugal.webp" width={1440} height={810} loading="lazy" className={styles.chart} alt="A sea chart of Portugal and northern Spain: straight lines fan out from points in the Atlantic, and the names of the ports are written inland at right angles to the coast, the great ones in gold." />
        </picture>
        <div className={styles.turn}>
          <h2 id="survey-end">Look up another company</h2>
          <div className={styles.search}><EndSearch placeholder="Search a company" /></div>
        </div>
        <p className={styles.chartCredit}>Portugal and the Atlantic, from a portolan atlas, Venice, about 1535, two centuries after our namesake, Pietro Vesconte. University of Pennsylvania, LJS 28.</p>
      </section>
    </HomeStudyShell>
  )
}
