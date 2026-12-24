import Link from 'next/link'
import type { ReactNode } from 'react'
import { APPLE_FILING } from '@/components/marketing/home-study/open/money-flow'
import HeroSearch from '../HeroSearch'
import HomeFooter from '../HomeFooter'
import HomeStudyShell from '../HomeStudyShell'
import opening from '../open/HomeOpen.module.css'
import { BAY, BAY_PHONE } from './bay-chart'
import Chart, { ChartGround } from './Chart'
import styles from './HomeWindow.module.css'

/** One file for each theme; CSS alone picks one, and the other stays on the server. */
function Picture({ name, width, height, alt }: { name: string; width: number; height: number; alt: string }) {
  return (['light', 'dark'] as const).map((theme) => (
    // eslint-disable-next-line @next/next/no-img-element -- already the exact pixels for the size shown; a second pass would soften it
    <img key={theme} src={`/home-study/window-stage-${name}-${theme}.webp`} width={width} height={height} alt={alt} loading="lazy" decoding="sync" className={styles[theme]} />
  ))
}

/** A page of the filing with one row ruled from one edge of the window to the other. */
function Sheet({ name, width, height, alt, className }: { name: string; width: number; height: number; alt: string; className: string }) {
  return (
    <div className={`${styles.sheet} ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a drawing of the filing's own letters, sharp at any size */}
      <img src={`/home-study/window-stage-${name}.svg`} width={width} height={height} alt={alt} loading="lazy" />
      <span className={styles.rule} aria-hidden="true" />
    </div>
  )
}

/**
 * One state of the window. Every state draws the same window in the same place, so as a straight edge crosses
 * the screen only the address and what is under it change. `before` and `after` are the quiet ends of the address;
 * `shorten` leaves the first one out on a phone, where only the last part fits.
 */
function State({ title, before, shorten, address, after, ground, caption, aside, className, children }: {
  title: string; before?: string; shorten?: boolean; address: string; after?: string; ground?: ReactNode; caption: ReactNode; aside: ReactNode; className?: string; children: ReactNode
}) {
  return (
    <section className={className ? `${styles.state} ${className}` : styles.state}>
      <div className={styles.stage}>
        <figure className={styles.figure}>
          {ground}
          <div className={styles.window}>
            <div className={styles.bar}>
              <span className={styles.dots} aria-hidden="true"><i /><i /><i /></span>
              <h2 className={styles.address} aria-label={title}>
                {before ? <span className={shorten ? styles.path : undefined}>{before}</span> : null}
                <strong>{address}</strong>
                {after ? <span>{after}</span> : null}
              </h2>
            </div>
            <div className={styles.page}>{children}</div>
          </div>
          <figcaption className={styles.caption}><span>{caption}</span><span>{aside}</span></figcaption>
        </figure>
      </div>
    </section>
  )
}

/** The filing's real address, as a browser shows it. */
const FILING = APPLE_FILING.href.replace('https://www.', '')

const BAY_LABEL = 'A chart of San Francisco Bay and the Pacific coast in fine lines, with companies written beside their head offices. The ruled lines all leave from one point, Apple.'
const PLACE = 'Apple Park from straight above: a perfect ring of a building with a garden inside it.'
const PAGE = 'Apple’s page on Vesconte: revenue of $478.83 billion in fiscal 2026, and every year since 2009.'
const PAPER = 'The income statement in Apple’s annual report, with one row marked: total net sales, $478,834 million for the year ended September 26, 2026.'

/** One company at four addresses: on the chart, on the ground, on our page and in its own filing. */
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
      <State
        className={styles.night}
        title="Apple on the chart"
        before="San Francisco Bay, California   "
        shorten
        address="37° 20′ N  122° 01′ W"
        ground={<ChartGround chart={BAY} radius={430} />}
        caption="Head offices. Gold: the five largest profits."
        aside="Shore: US Census"
      >
        <div className={styles.wide}><Chart chart={BAY} radius={430} size={14} label={BAY_LABEL} /></div>
        <div className={styles.phone}><Chart chart={BAY_PHONE} radius={300} size={13} label={BAY_LABEL} /></div>
      </State>

      <State title="Apple’s head office" address="One Apple Park Way" after=", Cupertino, California" caption="Apple Park from above, winter 2021–22." aside="Photograph: County of Santa Clara">
        <div className={styles.wide}><Picture name="place" width={980} height={737} alt={PLACE} /></div>
        <div className={styles.phone}><Picture name="place-phone" width={350} height={350} alt={PLACE} /></div>
      </State>

      <State title="Apple’s page on Vesconte" before="vesconte.com/stocks/AAPL/" address="fundamentals" caption={<>Apple’s sales, <span className={styles.whenWide}>2009 to 2026</span><span className={styles.whenPhone}>2021 to 2026</span>.</>} aside={<Link href="/stocks/AAPL/fundamentals" prefetch={false}>See Apple</Link>}>
        <div className={styles.wide}><Picture name="page" width={980} height={737} alt={PAGE} /></div>
        <div className={styles.phone}><Picture name="page-phone" width={346} height={566} alt={PAGE} /></div>
      </State>

      <State className={styles.filed} title="Apple’s annual report" before={FILING.slice(0, FILING.lastIndexOf('/') + 1)} shorten address={FILING.slice(FILING.lastIndexOf('/') + 1)} caption="Apple, Form 10-K, filed November 3, 2026, page 32." aside={<a href={APPLE_FILING.href}>Read the filing</a>}>
        <Sheet name="paper" width={848} height={891} alt={PAPER} className={styles.wide!} />
        <Sheet name="paper-phone" width={350} height={396} alt={PAPER} className={styles.phone!} />
      </State>
    </HomeStudyShell>
  )
}
