import Image from 'next/image'
import { ArrowUpRight } from 'lucide-react'
import HeaderSearch from '@/components/HeaderSearch'
import TapToActivateField from '@/components/search/TapToActivateField'
import HeroSearch from '../HeroSearch'
import HomeFooter from '../HomeFooter'
import HomeStudyShell from '../HomeStudyShell'
import BrowserWindow from '../window/BrowserWindow'
import open from '../open/HomeOpen.module.css'
import Plate from './Plate'
import styles from './HomeCharts.module.css'

const FILING = 'https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/aapl-20260926.htm'

/** A company's page in a browser window, at two sizes: as a window 566px wide shows it, and as a phone does. CSS shows one. */
function Company({ code, chapter = '', page, wide, phone, alt }: { code: string; chapter?: string; page: string; wide: number; phone: number; alt: string }) {
  const address = `/stocks/${code}/fundamentals`
  return (
    <div className={styles.window}>
      {([[page, 566, wide, styles.wide], [`${page}-phone`, 348, phone, styles.narrow]] as const).map(([name, width, height, className]) => (
        <BrowserWindow
          key={name}
          className={className}
          address={address}
          href={`${address}${chapter}`}
          light={`/home-study/${name}-light.webp`}
          dark={`/home-study/${name}-dark.webp`}
          width={width}
          height={height}
          alt={alt}
        />
      ))}
    </div>
  )
}

/** Sea charts of the 1530s, whose lines are the first screen's network drawn by hand, and companies' pages of today lying on them. */
export default function HomeCharts() {
  return (
    <HomeStudyShell
      footer={<HomeFooter />}
      hero={
        <div className={open.first}>
          <div className={open.opening}>
            {/* The words and a margin round them, as one place the network makes room for. */}
            <div className={open.room} data-field-obstacle aria-hidden="true" />
            <h1><span>Look up a company</span> <span>before you invest.</span></h1>
            <p className={open.lede}>What it earns, what it owes and what it pays its shareholders, each number with its source and date.</p>
            <div className={open.search}><HeroSearch placeholder="Search a company" /></div>
            <p className={open.reach}>About 650 listed companies, free to read without an account.</p>
          </div>
        </div>
      }
    >
      <div className={styles.pages}>
        <section className={styles.earns} aria-labelledby="earns-title">
          <h2 id="earns-title">What Apple earns</h2>
          <div className={styles.coast}>
            <Plate
              className={styles.sheet}
              name="charts-coast"
              width={2880}
              height={2000}
              narrow={{ name: 'charts-coast-phone', width: 780, height: 1920 }}
              alt="A sea chart on vellum: the coast of Portugal and Spain with its harbours named by hand in red and brown, among them Porto and Lisbon, crossed by fine straight lines that leave from points"
            />
            <Company code="AAPL" page="charts-earns" wide={736} phone={566} alt="Apple on Vesconte: sales of $478.83 billion in fiscal 2026" />
          </div>
          <p className={styles.caption}>Portugal and the Atlantic, from a portolan atlas. Venice, about 1535, probably the workshop of Battista Agnese. University of Pennsylvania Libraries.</p>
        </section>

        <section className={styles.columns} aria-labelledby="columns-title">
          <h2 id="columns-title">Still kept in columns</h2>
          <a className={styles.link} href={FILING}>Read Apple’s filing <ArrowUpRight size={18} strokeWidth={1.7} aria-hidden="true" /></a>
          <Plate
            className={styles.table}
            name="charts-table"
            width={1336}
            height={1632}
            narrow={{ name: 'charts-table-phone', width: 1170, height: 1154, upTo: 1399 }}
            alt="Columns of numbers written by hand in red and gold, ruled in gold on vellum"
          />
          <Plate
            className={styles.filing}
            name="charts-filing"
            width={1632}
            height={2112}
            narrow={{ name: 'charts-filing-phone', width: 696, height: 900, upTo: 1399 }}
            alt="Apple’s statement of operations for fiscal 2026, with total net sales of $478,834 million marked"
          />
          <p className={styles.caption}>Table of declinations. Battista Agnese, Venice, 1540 to 1550. Wrocław University Library.</p>
          <p className={styles.caption}>Apple Inc., Form 10-K, filed November 3, 2026, page 32.</p>
        </section>

        <section className={styles.owes} aria-labelledby="owes-title">
          <h2 id="owes-title">What Apple owes</h2>
          <Plate
            className={styles.lagoon}
            name="charts-venice"
            width={1880}
            height={1760}
            narrow={{ name: 'charts-venice-phone', width: 780, height: 900 }}
            alt="A sea chart of Venice, its lagoon and Istria, the coast in strong blue and the islands in green"
          />
          <Company code="AAPL" chapter="#cash-and-debt" page="charts-owes" wide={681} phone={599} alt="Apple on Vesconte: $80.1 billion of debt against $36.3 billion of cash at the end of fiscal 2026" />
          <p className={styles.caption}>The upper Adriatic with Venice, about 1535, probably the workshop of Battista Agnese. University of Pennsylvania Libraries.</p>
        </section>

        <section className={styles.pays} aria-labelledby="pays-title">
          <h2 id="pays-title">What Coca-Cola pays</h2>
          <Image
            className={styles.book}
            src="/home-study/charts-compass-book.webp"
            width={1600}
            height={2065}
            unoptimized
            alt="A gilt pocket compass made as a small closed book, its cover engraved with hours, degrees and a map of the world"
          />
          <Company code="KO" chapter="#dividends" page="charts-pays" wide={660} phone={489} alt="Coca-Cola on Vesconte: $8.78 billion of dividends paid in fiscal 2025" />
          <p className={styles.caption}>Compass made as a gilt book, 6.8 cm high. France, 1575 to 1600. Rijksmuseum, Amsterdam.</p>
        </section>

        <section className={styles.name} aria-labelledby="name-title">
          <h2 id="name-title">Named after Pietro Vesconte, who signed the oldest surviving dated sea chart, in 1311.</h2>
          {/* The first screen's field, without its part in the network. */}
          <div className={`dock-search ${styles.search}`} data-reveal-ready="true">
            <TapToActivateField className="dock-search__field">
              <HeaderSearch className="w-full" maxSuggestions={4} placeholder="Search a company" />
            </TapToActivateField>
          </div>
        </section>
      </div>
    </HomeStudyShell>
  )
}
