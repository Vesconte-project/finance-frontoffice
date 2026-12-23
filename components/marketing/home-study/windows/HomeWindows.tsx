import Image from 'next/image'
import { ArrowUpRight } from 'lucide-react'
import HomeStudyShell from '../HomeStudyShell'
import HomeFooter from '../HomeFooter'
import HeroSearch from '../HeroSearch'
import BrowserWindow from '../window/BrowserWindow'
import first from '../open/HomeOpen.module.css'
import OwesWindow from './OwesWindow'
import PicturesReady from './PicturesReady'
import Title from './Title'
import styles from './HomeWindows.module.css'

const FILING = 'https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/aapl-20260926.htm'
const ROWS = 'Apple’s consolidated statements of operations, with the line of total net sales marked: 478,834 million dollars in 2026.'

/** A page as a wide screen shows it, or as a phone does. `width` and `height` are the size it is shown at. */
type Shown = { address: string; file: string; width: number; height: number }

function Page({ wide, phone, hash = '', alt }: { wide: Shown; phone: Shown; hash?: string; alt: string }) {
  return ([[wide, styles.wide], [phone, styles.phone]] as const).map(([{ address, file, width, height }, kind]) => (
    <div key={file} className={kind}>
      <BrowserWindow
        className={styles.window}
        address={address}
        href={`${address}${hash}`}
        light={`/home-study/${file}-light.webp`}
        dark={`/home-study/${file}-dark.webp`}
        width={width}
        height={height}
        fit="shrink"
        alt={alt}
      />
    </div>
  ))
}

/** The site at work after the first screen, on one ground: a number beside the page it was filed on, then what is owed and what is paid. */
export default function HomeWindows() {
  return (
    <HomeStudyShell
      footer={<HomeFooter />}
      hero={
        <div className={first.first}>
          <div className={first.opening}>
            {/* The words and a margin round them, as one place the network makes room for. */}
            <div className={first.room} data-field-obstacle aria-hidden="true" />
            <h1><span>Look up a company</span> <span>before you invest.</span></h1>
            <p className={first.lede}>What it earns, what it owes and what it pays its shareholders, each number with its source and date.</p>
            <div className={first.search}><HeroSearch placeholder="Search a company" /></div>
            <p className={first.reach}>About 650 listed companies, free to read without an account.</p>
          </div>
        </div>
      }
    >
      <PicturesReady>
        <section className={styles.ground} aria-label="What a company earns, owes and pays">
          <div className={styles.column}>
            <Title href="/stocks/AAPL/fundamentals">What Apple earns</Title>
            <figure className={styles.proof}>
              <div className={styles.number}>
                <Page
                  wide={{ address: '/stocks/AAPL/fundamentals', file: 'windows-earns', width: 566, height: 612 }}
                  phone={{ address: '/stocks/AAPL/fundamentals', file: 'windows-earns-phone', width: 346, height: 456 }}
                  alt="Apple’s page: $478.83 billion in sales in fiscal 2026."
                />
              </div>
              <div className={styles.sheet}>
                <Image className={styles.wide} src="/home-study/windows-sheet.webp" alt={ROWS} width={824} height={810} unoptimized />
                <Image className={styles.phone} src="/home-study/windows-sheet-phone.webp" alt={ROWS} width={350} height={478} unoptimized />
              </div>
              {/* The number on the site and the same number on paper stand on one line, and this is that line. */}
              <span className={styles.thread} aria-hidden="true" />
              <p className={styles.shades}>Each shade is one quarter.</p>
              <figcaption>
                <a href={FILING}>
                  Apple Inc., Form 10-K, filed November 3, 2026, page 32<span className={styles.phoneOnly}>, first column</span>
                  <ArrowUpRight size={15} strokeWidth={1.7} aria-hidden="true" />
                </a>
              </figcaption>
            </figure>

            <div className={styles.pair}>
              <OwesWindow />
              <div className={styles.pays}>
                <Title href="/stocks/KO/fundamentals#dividends">What Coca-Cola pays</Title>
                <Page
                  wide={{ address: '/stocks/KO/fundamentals', file: 'windows-pays', width: 478, height: 590 }}
                  phone={{ address: '/stocks/KO/fundamentals', file: 'windows-pays-phone', width: 346, height: 489 }}
                  hash="#dividends"
                  alt="Coca-Cola’s dividends year by year, $8.78 billion paid to shareholders in fiscal 2025."
                />
              </div>
            </div>
          </div>
        </section>
      </PicturesReady>
    </HomeStudyShell>
  )
}
