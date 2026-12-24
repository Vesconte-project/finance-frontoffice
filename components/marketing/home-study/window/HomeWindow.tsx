import Link from 'next/link'
import type { ReactNode } from 'react'
import HeroSearch from '../HeroSearch'
import HomeFooter from '../HomeFooter'
import HomeStudyShell from '../HomeStudyShell'
import opening from '../open/HomeOpen.module.css'
import AddressSearch, { AskTitle } from './AddressSearch'
import { BAY, BAY_PHONE } from './bay-chart'
import Chart, { OpenWater } from './Chart'
import Stand from './Stand'
import styles from './HomeWindow.module.css'

/** One file for each theme; CSS alone picks one, and the other stays on the server. */
function Picture({ name, width, height, alt }: { name: string; width: number; height: number; alt: string }) {
  return (['light', 'dark'] as const).map((theme) => (
    // eslint-disable-next-line @next/next/no-img-element -- already the exact pixels for the size shown; a second pass would soften it
    <img key={theme} src={`/home-study/window-${name}-${theme}.webp`} width={width} height={height} alt={alt} loading="lazy" decoding="sync" className={styles[theme]} />
  ))
}

/** Rows of the filing, one of them ruled from edge to edge of the window. */
function Sheet({ name, width, height, alt, className }: { name: string; width: number; height: number; alt: string; className: string }) {
  return (
    <div className={`${styles.sheet} ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a drawing of the filing's own letters, sharp at any size */}
      <img src={`/home-study/window-${name}.svg`} width={width} height={height} alt={alt} loading="lazy" />
      <span className={styles.row} aria-hidden="true" />
    </div>
  )
}

/**
 * One state of the window. Every state draws the same window in the same place, so as a straight edge crosses the
 * screen only the address and what is under it change. One level line leaves the window on both sides at the height of
 * the company: its place on the chart, the middle of its building, its number, the row in its filing.
 */
function State({ bar, caption, aside, className, children }: { bar: ReactNode; caption?: ReactNode; aside?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <Stand className={className ? `${styles.state} ${className}` : styles.state}>
      <figure className={styles.stage}>
        <div className={styles.window}>
          <div className={styles.bar}>
            <span className={styles.dots} aria-hidden="true"><i /><i /><i /></span>
            {bar}
          </div>
          <div className={styles.page}>{children}</div>
        </div>
        {caption ? <figcaption className={styles.caption}><span>{caption}</span><span>{aside}</span></figcaption> : null}
      </figure>
    </Stand>
  )
}

/** The address is the title. `before` and `after` are its quiet ends; `shorten` leaves them out on a phone, where only the main part fits. */
function Address({ title, before, shorten, after, children }: { title: string; before?: string; shorten?: boolean; after?: string; children: string }) {
  const end = shorten ? styles.end : undefined
  return (
    <h2 className={styles.address} aria-label={title}>
      {before ? <span className={end}>{before}</span> : null}
      <strong>{children}</strong>
      {after ? <span className={end}>{after}</span> : null}
    </h2>
  )
}

/** The report itself in that filing: the document the SEC's own index of Apple's filings names as the main one. */
const FILING = 'https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/aapl-20260926.htm'
const [SITE, FOLDER, REPORT] = ['sec.gov', '/Archives/edgar/data/320193/000032019326000026/', 'aapl-20260926.htm']

const CHART = 'A chart of San Francisco Bay and the Pacific coast in fine lines, with thirteen companies written beside their head offices. The ruled lines leave from one of them, Apple.'
const PLACE = 'Apple Park from straight above: a perfect ring of a building with a garden inside it.'
const PAGE = 'Apple’s page on Vesconte: revenue of $478.83 billion in fiscal 2026, and each quarter since fiscal 2022. The last one is picked out: $114 billion.'
const PAGE_PHONE = 'Apple’s page on Vesconte: revenue of $478.83 billion in fiscal 2026, and each year since 2021.'
const PAPER = 'The income statement in Apple’s annual report, with one row marked: total net sales, $478,834 million for the year ended September 26, 2026.'

/** One company at four addresses: on the chart, on the ground, on our page and in its own filing. Then the address is yours to write. */
export default function HomeWindow() {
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
      {/* The field listens for clicks on the whole page and leaves out what carries this attribute. Without it a tap on a
          window opens a company hidden behind it. */}
      <div className={styles.story} contentEditable={false}>
        <State
          bar={<Address title="Apple on the chart" before="San Francisco Bay, California   " shorten>37° 20′ N  122° 01′ W</Address>}
          caption="Listed companies’ head offices, yearly sales above $40 billion."
          aside="Shore: US Census"
        >
          <div className={styles.wide}><Chart chart={BAY} radius={330} label={CHART} /><span className={styles.level} aria-hidden="true" /></div>
          <div className={styles.phone}><Chart chart={BAY_PHONE} radius={160} label={CHART} level /></div>
        </State>

        <State
          bar={<Address title="Apple’s head office" after=", Cupertino, California">One Apple Park Way</Address>}
          caption={<>Apple Park, winter <span className={styles.whole}>2021–22</span>.</>}
          aside="Photo: Santa Clara County"
        >
          <div className={styles.wide}><Picture name="place" width={948} height={766} alt={PLACE} /></div>
          <div className={styles.phone}><Picture name="place-phone" width={350} height={372} alt={PLACE} /></div>
        </State>

        <State
          bar={
            <>
              <div className={styles.wide}><Address title="Apple’s page on Vesconte" before="vesconte.com/stocks/AAPL/" after="?period=quarters">fundamentals</Address></div>
              <div className={styles.phone}><Address title="Apple’s page on Vesconte" before="vesconte.com/stocks/AAPL/">fundamentals</Address></div>
            </>
          }
          caption={<>Sales by <span className={styles.whenWide}>quarter</span><span className={styles.whenPhone}>year</span>.</>}
          aside={
            <>
              <Link className={styles.whenWide} href="/stocks/AAPL/fundamentals?period=quarters" prefetch={false}>See Apple</Link>
              <Link className={styles.whenPhone} href="/stocks/AAPL/fundamentals" prefetch={false}>See Apple</Link>
            </>
          }
        >
          <div className={styles.wide}><Picture name="page" width={948} height={766} alt={PAGE} /></div>
          <div className={styles.phone}><Picture name="page-phone" width={346} height={566} alt={PAGE_PHONE} /></div>
        </State>

        <State
          bar={
            <>
              <div className={styles.wide}><Address title="Apple’s annual report" before={SITE + FOLDER}>{REPORT}</Address></div>
              <div className={styles.phone}><Address title="Apple’s annual report" after="/Archives/edgar">{SITE}</Address></div>
            </>
          }
          caption="Annual report, page 32, filed November 3, 2026."
          aside={<a href={FILING}>Read the filing</a>}
        >
          <Sheet name="paper" width={830} height={571} alt={PAPER} className={styles.wide!} />
          <Sheet name="paper-phone" width={350} height={396} alt={PAPER} className={styles.phone!} />
        </State>

        <State
          className={styles.last}
          bar={<div className={styles.ask}><span>vesconte.com/stocks/</span><AddressSearch /></div>}
        >
          <div className={styles.wide}><OpenWater width={948} height={420} x={474} radius={330} /></div>
          <div className={styles.phone}><OpenWater width={350} height={250} x={264} radius={160} /></div>
          <AskTitle className={styles.next}>Look up another company</AskTitle>
        </State>
      </div>
    </HomeStudyShell>
  )
}
