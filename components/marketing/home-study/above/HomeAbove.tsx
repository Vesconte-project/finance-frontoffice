import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import BrowserWindow from '../window/BrowserWindow'
import HeroSearch from '../HeroSearch'
import HomeFooter from '../HomeFooter'
import HomeStudyShell from '../HomeStudyShell'
import opening from '../open/HomeOpen.module.css'
import Aerial from './Aerial'
import EndSearch from './EndSearch'
import styles from './HomeAbove.module.css'

/** `paper`: a filing is one file, white in both themes. */
type Shot = { file: string; width: number; height: number; paper?: boolean }

const shot = ({ file, paper, ...size }: Shot) => ({
  ...size,
  light: `/home-study/${file}${paper ? '' : '-light'}.webp`,
  dark: `/home-study/${file}${paper ? '' : '-dark'}.webp`,
})

/** A page in a window: as wide as a computer shows it, and on a phone as a phone shows it, both at their real size. */
function Page({ address, href, wide, phone, alt, className }: { address: string; href?: string; wide: Shot; phone: Shot; alt: string; className: string }) {
  return (
    <div className={className}>
      <div className={styles.wide}><BrowserWindow address={address} href={href ?? address} {...shot(wide)} alt={alt} /></div>
      <div className={styles.phone}><BrowserWindow address={address.split('#')[0]!} href={href ?? address} {...shot(phone)} alt={alt} /></div>
    </div>
  )
}

/** The scene's name and the way to the company's page. */
function Heading({ id, company, symbol, children }: { id: string; company: string; symbol: string; children: string }) {
  return (
    <div className={styles.heading}>
      <h2 id={id}>{children}</h2>
      <Link href={`/stocks/${symbol}`} prefetch={false}>See {company} <ArrowUpRight size={18} strokeWidth={1.7} aria-hidden="true" /></Link>
    </div>
  )
}

/** What a picture shows, where and when, then who took it. */
function Plate({ children }: { children: string }) {
  return <p className={styles.plate}><span>{children}</span> <span>Aerial photograph: USDA NAIP.</span></p>
}

const NVIDIA_FILING = 'https://www.sec.gov/Archives/edgar/data/1045810/000104581026000021/nvda-20260125.htm'

/** Three companies seen from straight above, each with its own filed accounts in front of it; then the reader's turn. */
export default function HomeAbove() {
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
      <section className={`${styles.scene} ${styles.nvidia}`} aria-labelledby="above-earns">
        <Heading id="above-earns" company="Nvidia" symbol="NVDA">What Nvidia earns</Heading>
        <Aerial name="nvidia" width={2496} height={1349} className={styles.ground} alt="Nvidia’s two headquarters buildings from straight above: vast white roofs cut like crystals, joined by a bridge over a motorway to an older campus." />
        <Page
          className={styles.window}
          address="/stocks/NVDA/financials"
          wide={{ file: 'window-nvda-net-income', width: 566, height: 661 }}
          phone={{ file: 'above-window-phone-earns', width: 348, height: 549 }}
          alt="Nvidia’s page on Vesconte: net income of $120.07 billion in fiscal 2026, and every year since 2010."
        />
        <Page
          className={styles.filing}
          address={NVIDIA_FILING.replace('https://www.', '')}
          href={NVIDIA_FILING}
          wide={{ file: 'above-filing-nvda', width: 460, height: 360, paper: true }}
          phone={{ file: 'above-filing-nvda-phone', width: 348, height: 510, paper: true }}
          alt="The income statement in Nvidia’s annual report, with one row marked: net income, $120,067 million for the year ended January 25, 2026."
        />
        <Plate>Nvidia headquarters, Santa Clara, California, 2024.</Plate>
        <p className={`${styles.plate} ${styles.source}`}>NVIDIA Corporation, Form 10-K, filed February 25, 2026, page 51.</p>
      </section>

      <section className={`${styles.scene} ${styles.microsoft}`} aria-labelledby="above-owes">
        <Heading id="above-owes" company="Microsoft" symbol="MSFT">What Microsoft owes</Heading>
        <Aerial name="quincy" width={1500} height={1857} className={styles.ground} alt="A Microsoft data center from straight above: long white halls in rows, an electricity yard beside them and dark farm fields all round." />
        <Page
          className={styles.window}
          address="/stocks/MSFT/fundamentals#cash-and-debt"
          wide={{ file: 'above-window-owes', width: 682, height: 744 }}
          phone={{ file: 'above-window-phone-owes', width: 348, height: 556 }}
          alt="Microsoft’s cash and debt on Vesconte: $40.3 billion of debt against $20.9 billion of cash at the end of fiscal 2026, and the years before."
        />
        <Plate>Microsoft data center, Quincy, Washington, 2023.</Plate>
      </section>

      <section className={`${styles.scene} ${styles.apple}`} aria-labelledby="above-pays">
        <Heading id="above-pays" company="Apple" symbol="AAPL">What Apple pays out</Heading>
        <Aerial name="apple" width={2496} height={1349} className={styles.ground} alt="Apple Park from straight above: a perfect ring of a building with an orchard and a pond inside it." />
        <Page
          className={styles.window}
          address="/stocks/AAPL/fundamentals#dividends"
          wide={{ file: 'window-aapl-pays', width: 566, height: 659 }}
          phone={{ file: 'above-window-phone-pays', width: 348, height: 490 }}
          alt="Apple’s dividends on Vesconte: $15.72 billion paid to shareholders in fiscal 2026, and each year since 2021."
        />
        <Plate>Apple Park, Cupertino, California, 2024.</Plate>
      </section>

      <section className={styles.end} aria-labelledby="above-end">
        <div className={styles.turn}>
          <h2 id="above-end">Look up another company</h2>
          <div className={styles.search}><EndSearch placeholder="Search a company" /></div>
        </div>
        <Plate>Solar mirrors, Tonopah, Nevada, 2024.</Plate>
        <div className={styles.sky}>
          <Aerial name="mirrors" width={2360} height={1328} className={styles.ring} alt="Thousands of square mirrors stand in rings round a tower, sky blue on one side and navy on the other." />
        </div>
      </section>
    </HomeStudyShell>
  )
}
