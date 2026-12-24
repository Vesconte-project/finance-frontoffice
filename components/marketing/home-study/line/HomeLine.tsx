import EndSearch from '../above/EndSearch'
import HeroSearch from '../HeroSearch'
import HomeFooter from '../HomeFooter'
import HomeStudyShell from '../HomeStudyShell'
import opening from '../open/HomeOpen.module.css'
import BrowserWindow from '../window/BrowserWindow'
import styles from './HomeLine.module.css'

/*
 * One straight line for each company: from its building seen from above, to its number on our page, to the row of the
 * filed report the number comes from. Apple's is level, through the centre of the ring. Nvidia's is a seam of its own
 * roof, carried on past the building. Every position below is measured, not judged by eye: the tables that give them
 * are the roof's surveyed corners, the page's own layout and the outlines of the filed PDF.
 */

type Themed = { file: string; ext: 'webp' | 'svg'; width: number; height: number; alt: string; className?: string }

/** One picture with a file for each theme. CSS alone picks one; the hidden one is lazy and stays on the server. */
function Picture({ file, ext, width, height, alt, className }: Themed) {
  return (
    <>
      {(['light', 'dark'] as const).map((theme) => (
        // eslint-disable-next-line @next/next/no-img-element -- already the exact file for the size shown
        <img key={theme} src={`/home-study/line-${file}-${theme}.${ext}`} width={width} height={height} alt={alt} loading="lazy" decoding="sync" className={`${styles[theme]} ${className ?? ''}`} />
      ))}
    </>
  )
}

const APPLE_REPORT = 'https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/'
const NVIDIA_REPORT = 'https://www.sec.gov/Archives/edgar/data/1045810/000104581026000021/nvda-20260125.htm'

function Apple() {
  return (
    <section className={`${styles.scene} ${styles.apple}`} aria-labelledby="line-apple">
      {/* eslint-disable-next-line @next/next/no-img-element -- a drawing, sharp at any size */}
      <img className={styles.map} src="/home-study/line-apple-map.svg" width={4400} height={1880} alt="" loading="lazy" />
      <div className={styles.column}>
        <h2 id="line-apple">What Apple sold</h2>
        {/* eslint-disable-next-line @next/next/no-img-element -- already the exact file for the size shown */}
        <img className={styles.ring} src="/home-study/line-apple-ring.webp" width={1240} height={1240} alt="Apple Park from straight above: a perfect ring of a building with gardens inside it." loading="lazy" decoding="sync" />
        {/* eslint-disable-next-line @next/next/no-img-element -- the half a phone shows, at its own size */}
        <img className={styles.half} src="/home-study/line-apple-ring-phone.webp" width={361} height={660} alt="Half of Apple Park from straight above, cut through its centre." loading="lazy" decoding="sync" />
        <div className={styles.page}>
          <BrowserWindow
            address="/stocks/AAPL/fundamentals"
            href="/stocks/AAPL/fundamentals"
            light="/home-study/line-window-apple.webp"
            dark="/home-study/line-window-apple.webp"
            width={346}
            height={566}
            alt="Apple’s page on Vesconte: $478.83 billion in sales, and each year since 2021."
          />
          <i className={styles.toNumber} aria-hidden="true" />
        </div>
        <a className={styles.paper} href={APPLE_REPORT}>
          {/* eslint-disable-next-line @next/next/no-img-element -- the printed page's own outlines */}
          <img src="/home-study/line-paper-apple.svg" width={404} height={605} alt="Apple’s statement of operations, year ended September 26, 2026, in millions. One row is marked: total net sales, 478,834." loading="lazy" />
          <i className={styles.row} aria-hidden="true" />
        </a>
        <i className={styles.line} aria-hidden="true" />
      </div>
      <div className={styles.credits}>
        <p>Apple Park, Cupertino, California, winter 2021–22. Photograph: County of Santa Clara. Map: © OpenStreetMap contributors.</p>
        <p>Apple Inc., Form 10-K, page 32, filed November 3, 2026.</p>
      </div>
    </section>
  )
}

function Nvidia() {
  return (
    <section className={`${styles.scene} ${styles.nvidia}`} aria-labelledby="line-nvidia">
      <div className={styles.column}>
        <h2 id="line-nvidia">What Nvidia kept</h2>
        <div className={styles.stage}>
          <div className={styles.west}><Picture file="nvidia-west" ext="webp" width={561} height={1320} alt="" /></div>
          <div className={styles.roof}><Picture file="nvidia" ext="webp" width={1016} height={992} alt="Nvidia’s Endeavor building from straight above: a white roof of triangles, cut along one of its own seams." /></div>
          <div className={styles.roofPhone}><Picture file="nvidia-phone" ext="webp" width={362} height={520} alt="Nvidia’s Endeavor building from straight above, cut along one of its own seams." /></div>
          <div className={styles.page}>
            <BrowserWindow
              address="/stocks/NVDA/financials"
              href="/stocks/NVDA/financials"
              light="/home-study/line-window-nvidia-light.webp"
              dark="/home-study/line-window-nvidia-dark.webp"
              width={346}
              height={549}
              alt="Nvidia’s page on Vesconte: net income of $120.07 billion in fiscal 2026, and every year since 2010."
            />
            <i className={styles.toNumber} aria-hidden="true" />
          </div>
          <a className={styles.paper} href={NVIDIA_REPORT}>
            <div className={styles.wide}><Picture file="paper-nvidia" ext="svg" width={840} height={572} alt="Nvidia’s statement of income, year ended January 25, 2026, in millions. The last row is marked: net income, 120,067." /></div>
            <div className={styles.narrow}><Picture file="paper-nvidia-phone" ext="svg" width={350} height={381} alt="Nvidia’s statement of income, year ended January 25, 2026, in millions. The last row is marked: net income, 120,067." /></div>
            <i className={styles.row} aria-hidden="true" />
          </a>
          {/* From the corner of the roof's lattice, along its seam, past the row, to the number. */}
          <svg className={styles.seam} width={1352} height={1190} aria-hidden="true"><line x1="232" y1="362" x2="1038" y2="833.15" /></svg>
          <i className={styles.line} aria-hidden="true" />
        </div>
      </div>
      <div className={styles.credits}>
        <p>Nvidia’s Endeavor building, Santa Clara, California, late 2022. Photograph: County of Santa Clara.</p>
        <p>NVIDIA Corporation, Form 10-K, page 51, filed February 25, 2026.</p>
      </div>
    </section>
  )
}

export default function HomeLine() {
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
      <Apple />
      <Nvidia />
      <section className={styles.end} aria-labelledby="line-end">
        <div className={styles.column}>
          <h2 id="line-end">Look up another company</h2>
          <div className={styles.search}><EndSearch placeholder="Search a company" /></div>
        </div>
      </section>
    </HomeStudyShell>
  )
}
