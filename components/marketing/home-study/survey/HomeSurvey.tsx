import EndSearch from '../above/EndSearch'
import HeroSearch from '../HeroSearch'
import HomeFooter from '../HomeFooter'
import HomeStudyShell from '../HomeStudyShell'
import opening from '../open/HomeOpen.module.css'
import ApplePlan from './ApplePlan'
import styles from './HomeSurvey.module.css'
import NvidiaPlan, { REPORT as NVIDIA_REPORT } from './NvidiaPlan'

/** Apple's own copy of the report the figures come from. The page numbered 32 is the 35th of the file. */
const REPORT = 'https://s2.q4cdn.com/470004039/files/doc_earnings/2026/q4/filing/10K-Q4-2026-as-filed.pdf#page=35'

/** A company's place is seen, then drawn. One line runs from the place to its number and on to the row it was filed in. */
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
      <section className={styles.part} aria-label="Apple’s sales, from the place to the report">
        <div className={styles.run}>
          <ApplePlan />
          <p className={styles.credit}>Apple Park, Cupertino, California, winter 2021–22. Photograph: County of Santa Clara. Lines: © OpenStreetMap contributors. <span className={styles.unbroken}>Sales: Apple’s annual reports, <span className={styles.onDesk}>2009</span><span className={styles.onPhone}>2016</span> to 2026.</span></p>
          <a className={styles.paper} href={REPORT}>
            {([['', 1352, 334], ['-phone', 350, 190]] as const).map(([cut, width, height]) => (
              // eslint-disable-next-line @next/next/no-img-element -- a vector file, shown as it is
              <img key={cut} src={`/home-study/survey-strip${cut}.svg`} width={width} height={height} loading="lazy" className={cut ? styles.onPhone : styles.onDesk} alt="Apple’s net sales, as filed. Total net sales: 478,834 million dollars for the year ended September 26, 2026." />
            ))}
          </a>
          <span className={styles.drop} aria-hidden="true" />
        </div>
        <p className={styles.credit}>Apple Inc., Form 10-K, page 32, in millions of dollars, filed November 3, 2026.</p>
      </section>

      <section className={`${styles.part} ${styles.nvidia}`} aria-label="Nvidia’s revenue, from the place to the page">
        <NvidiaPlan />
        <p className={styles.credit}>Nvidia, Santa Clara, California, late 2022, north to the right. Photograph: County of Santa Clara. Lines: © OpenStreetMap contributors. <span className={styles.wide}>NVIDIA Corporation, Form 10-K, page 51, filed February 25, 2026.</span><span className={styles.close}>Revenue: <a href={NVIDIA_REPORT}>Form 10-K, page 51</a>, filed February 25, 2026.</span></p>
      </section>

      <section className={`${styles.part} ${styles.ancestor}`} aria-labelledby="survey-end">
        {([['', 1920, 856, 'Spain, Portugal and the western Mediterranean'], ['-phone', 640, 560, 'Portugal and north-west Spain']] as const).map(([cut, width, height, shores]) => (
          // eslint-disable-next-line @next/next/no-img-element -- already the exact file for the size shown; the hidden one is lazy and stays on the server
          <img key={cut} src={`/home-study/survey-chart${cut}.webp`} width={width} height={height} loading="lazy" className={`${styles.chart} ${cut ? styles.onPhone : styles.onDesk}`} alt={`A sea chart of ${shores}: straight lines fan out from points in the Atlantic, and the names of the ports are written at right angles to the coast, the great ones in gold.`} />
        ))}
        <div className={styles.turn}>
          <h2 id="survey-end">Look up <br />another company</h2>
          <div className={styles.search}><EndSearch placeholder="Search a company" /></div>
        </div>
        <p className={styles.credit}><span className={styles.onDesk}>Spain, Portugal and the western Mediterranean</span><span className={styles.onPhone}>Portugal and north-west Spain</span>, redrawn from a portolan atlas, Venice, about 1535, two centuries after our namesake, Pietro Vesconte. University of Pennsylvania, LJS 28.</p>
      </section>
    </HomeStudyShell>
  )
}
