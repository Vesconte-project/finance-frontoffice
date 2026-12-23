import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { formatFullDay } from '@/lib/format-date'
import HomeStudyShell from '../HomeStudyShell'
import HomeFooter from '../HomeFooter'
import HeroSearch from '../HeroSearch'
import Compare from './Compare'
import Dividend from './Dividend'
import MoneyFlow, { PROFIT_PER_100 } from './MoneyFlow'
import { COCA_COLA_FILED, COCA_COLA_YEARS } from './coca-cola'
import { APPLE_FILING } from './money-flow'
import styles from './HomeOpen.module.css'

const latest = COCA_COLA_YEARS[COCA_COLA_YEARS.length - 1]!

function Open({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} prefetch={false} className={styles.link}>
      {children} <ArrowUpRight size={18} strokeWidth={1.7} aria-hidden="true" />
    </Link>
  )
}

/** What a reader can do on Vesconte: follow a company's money, check its dividend, compare it with others. All real figures. */
export default function HomeOpen() {
  return (
    <HomeStudyShell
      footer={<HomeFooter />}
      hero={
        <div className={styles.first}>
          <div className={styles.opening}>
            {/* The words and a margin round them, as one place the network makes room for. */}
            <div className={styles.room} data-field-obstacle aria-hidden="true" />
            <h1><span>Look up a company</span> <span>before you invest.</span></h1>
            <p className={styles.lede}>What it earns, what it owes and what it pays its shareholders, each number with its source and date.</p>
            <div className={styles.search}><HeroSearch placeholder="Search a company" /></div>
            <p className={styles.reach}>About 650 listed companies, free to read without an account.</p>
          </div>
        </div>
      }
    >
      <section className={`${styles.money} ${styles.beside}`} aria-labelledby="money-title">
        <div className={styles.column}>
          <div className={styles.words}>
            <h2 id="money-title">See where the money goes</h2>
            <p>Apple, fiscal {APPLE_FILING.fiscalYear}.</p>
            <p className={styles.reading}><strong>${PROFIT_PER_100}</strong> of every $100 in sales was left as net profit</p>
            <Open href="/stocks/AAPL">Open Apple</Open>
            <p className={styles.source}>Apple’s annual report, filed {formatFullDay(APPLE_FILING.filed)}</p>
          </div>
          <MoneyFlow />
        </div>
      </section>
      <section className={`${styles.dividend} ${styles.beside}`} aria-labelledby="dividend-title">
        <div className={styles.column}>
          <div className={styles.words}>
            <h2 id="dividend-title">See if profit covers the dividend</h2>
            <p>Coca-Cola, for one share, every year since {COCA_COLA_YEARS[0]!.year}.</p>
            <p className={styles.reading}><strong>{Math.round((latest.paid / latest.earned) * 100)}%</strong> of its {latest.year} profit went to the dividend</p>
            <Open href="/stocks/KO">Open Coca-Cola</Open>
            <p className={styles.source}>Coca-Cola’s annual reports, the latest filed {formatFullDay(COCA_COLA_FILED)}</p>
          </div>
          <Dividend />
        </div>
      </section>
      <section className={styles.compare} aria-labelledby="compare-title">
        <div className={styles.column}>
          <div className={styles.words}>
            <h2 id="compare-title">Compare companies on equal terms</h2>
            <p>For every $100 of sales, from each company’s latest annual report.</p>
            <Open href="/picks/weekly">See this week’s ranking</Open>
          </div>
          <Compare />
          <p className={styles.source}>Annual reports filed with the SEC. Debt is what each company had borrowed at the year’s end.</p>
        </div>
      </section>
    </HomeStudyShell>
  )
}
