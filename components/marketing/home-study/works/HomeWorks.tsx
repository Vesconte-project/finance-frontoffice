import type { ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import BrowserWindow, { type BrowserWindowProps } from '../window/BrowserWindow'
import HomeFooter from '../HomeFooter'
import HomeStudyShell from '../HomeStudyShell'
import HeroSearch from '../HeroSearch'
import opening from '../open/HomeOpen.module.css'
import Print from './Print'
import styles from './HomeWorks.module.css'

const REPORT = 'https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/aapl-20260926.htm'

type Page = { file: string; width: number; height: number; fit?: BrowserWindowProps['fit'] }

/** A company's page in a browser window, photographed at the width of a wide screen, a tablet and a phone. CSS shows the one that fits. */
function Accounts({ address, alt, wide, tablet, phone }: { address: string; alt: string; wide: Page; tablet?: Page; phone: Page }) {
  const pages = [
    [wide, tablet ? styles.wide : styles.large],
    ...(tablet ? [[tablet, styles.tablet] as const] : []),
    [phone, styles.phone],
  ] as const
  return (
    <div className={styles.window}>
      {pages.map(([{ file, ...size }, className]) => (
        <BrowserWindow
          key={file}
          className={className}
          address={className === styles.phone ? address.split('#')[0]! : address}
          href={address}
          light={`/home-study/${file}-light.webp`}
          dark={`/home-study/${file}-dark.webp`}
          alt={alt}
          {...size}
        />
      ))}
    </div>
  )
}

/** What hangs beside a picture on a museum's wall: what and where, who made it, who holds it. */
function Plate({ children }: { children: ReactNode }) {
  return <p className={styles.plate}><span>{children}</span> <span>Photograph by Louis Lafon.</span> <span>The Metropolitan Museum of Art.</span></p>
}

/** Companies build things. Louis Lafon's photographs of works, 1879 to 1892, and in front of them the accounts of three companies of today. */
export default function HomeWorks() {
  return (
    <HomeStudyShell
      footer={<HomeFooter />}
      hero={
        <div className={opening.first}>
          <div className={opening.opening}>
            {/* The words and a margin round them, as one place the network makes room for. */}
            <div className={opening.room} data-field-obstacle aria-hidden="true" />
            <h1><span>Look up a company</span> <span>before you invest.</span></h1>
            <p className={opening.lede}>What it earns, what it owes and what it pays its shareholders, each number with its source and date.</p>
            <div className={opening.search}><HeroSearch placeholder="Search a company" /></div>
            <p className={opening.reach}>About 650 listed companies, free to read without an account.</p>
          </div>
        </div>
      }
    >
      <div className={styles.works}>
        <section className={styles.earns} aria-labelledby="works-earns">
          <div className={styles.strip}>
            <h2 id="works-earns" data-field-obstacle>What Apple earns</h2>
            <p data-field-obstacle>Behind every share there is a company at work.</p>
          </div>
          <div className={styles.stand}>
            <Print
              name="viaduct"
              size={[2880, 1761]}
              phone={[1170, 1609]}
              alt="Some twenty people in hats and dark coats stand in a row across the deck of a new iron viaduct, with workmen perched in the girders behind them."
            />
            <Accounts
              address="/stocks/AAPL/fundamentals"
              alt="Apple’s page on Vesconte: $478.83 billion of sales in fiscal 2026, beside the years before it."
              wide={{ file: 'window-aapl-earns', width: 1044, height: 806, fit: 'shrink' }}
              tablet={{ file: 'works-window-mid-earns', width: 566, height: 736 }}
              phone={{ file: 'works-window-phone-earns', width: 348, height: 562 }}
            />
          </div>
          <Plate>Lessart Viaduct on the Rance, France, 1879.</Plate>
        </section>

        <section className={styles.owes} aria-labelledby="works-owes">
          <h2 id="works-owes">What Microsoft owes</h2>
          <Print
            name="jetty"
            size={[2880, 591]}
            phone={[1170, 622]}
            alt="A long iron jetty runs out over a sea so still that it is as pale as the sky. One man stands alone on it."
          />
          <Accounts
            address="/stocks/MSFT/fundamentals#cash-and-debt"
            alt="Microsoft’s cash and debt on Vesconte: $40.3 billion of debt against $20.9 billion of cash at the end of fiscal 2026, and when the debt falls due."
            wide={{ file: 'window-msft-owes', width: 1080, height: 709, fit: 'shrink' }}
            tablet={{ file: 'works-window-mid-owes', width: 718, height: 820 }}
            phone={{ file: 'works-window-phone-owes', width: 348, height: 700 }}
          />
          <Plate>Tubular jetty, Bayonne, France, 1892.</Plate>
        </section>

        <section className={styles.pays} aria-labelledby="works-pays">
          <h2 id="works-pays">What Coca-Cola pays</h2>
          <Print
            name="hall"
            size={[2400, 1615]}
            phone={[1170, 1230]}
            alt="A long engineering hall lit through its glass roof, with great spoked wheels along one wall."
          />
          <Accounts
            address="/stocks/KO/fundamentals#dividends"
            alt="Coca-Cola’s dividends on Vesconte: $8.78 billion paid to shareholders in fiscal 2025, and each year since 2021."
            wide={{ file: 'works-window-pays', width: 566, height: 660 }}
            phone={{ file: 'works-window-phone-pays', width: 348, height: 489 }}
          />
          <Plate>Factory interior, about 1880.</Plate>
        </section>

        <section className={styles.source} aria-labelledby="works-source">
          <h2 id="works-source">Where it says so</h2>
          <Print
            name="site"
            size={[1640, 1353]}
            phone={[1170, 1343]}
            alt="Workmen stand on the top floor of a building that is still a bare iron frame, open to the sky."
          />
          <Plate>Construction site, 1880s.</Plate>
          {/* The number on the site and the same number in the report, on one line. */}
          <p className={styles.number}>
            <strong>$478.83B</strong>
            <span className={styles.thread} aria-hidden="true" />
            <span className={styles.what}>Apple’s sales, fiscal 2026</span>
          </p>
          {/* The report itself. The phone has the first of its three years, at the size it is printed. */}
          <div className={styles.sheet}>
            <picture>
              <source media="(max-width: 767px)" srcSet="/home-study/works-sheet-phone.webp" width={696} height={900} />
              <img
                src="/home-study/source-aapl-10k-page-light.webp"
                width={816}
                height={1056}
                loading="lazy"
                decoding="sync"
                alt="Apple’s consolidated statements of operations, with the line of total net sales marked: 478,834 million dollars in fiscal 2026."
              />
            </picture>
          </div>
          <p className={styles.filed}>Apple Inc., Form 10-K, filed November 3, 2026, page 32<span className={styles.phone}>, first column</span></p>
          <a href={REPORT} className={styles.link}>
            Read Apple’s annual report <ArrowUpRight size={18} strokeWidth={1.7} aria-hidden="true" />
          </a>
        </section>

        <section className={styles.again} aria-labelledby="works-again">
          <h2 id="works-again">Look up another company</h2>
          <div className={opening.search}><HeroSearch placeholder="Search a company" /></div>
        </section>
      </div>
    </HomeStudyShell>
  )
}
