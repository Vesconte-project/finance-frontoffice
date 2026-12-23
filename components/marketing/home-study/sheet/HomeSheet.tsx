import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import HomeStudyShell from '../HomeStudyShell'
import HomeFooter from '../HomeFooter'
import HeroSearch from '../HeroSearch'
import CompanySheet from './CompanySheet'
import KeptBoard from './KeptBoard'
import YearByYear from './YearByYear'
import styles from './HomeSheet.module.css'

function Section({ title, line, source, ground, link, children }: { title: string; line: string; source: string; ground: 'surface' | 'page'; link?: { href: string; label: string }; children: ReactNode }) {
  return (
    <section className={styles.section} data-ground={ground}>
      <div className={styles.column}>
        <header className={styles.head}>
          <h2>{title}</h2>
          <p className={styles.line}>{line}</p>
          {link ? <Link prefetch={false} href={link.href}>{link.label}<ArrowRight aria-hidden="true" strokeWidth={1.5} /></Link> : null}
        </header>
        {children}
        <p className={styles.source}>{source}</p>
      </div>
    </section>
  )
}

/** One real company, opened beside the search from the first second. */
export default function HomeSheet() {
  return (
    <HomeStudyShell
      footer={<HomeFooter />}
      hero={
        <div className={styles.first}>
          <div className={styles.words}>
            {/* The words and their margin, as one place the network leaves room for. */}
            <div className={styles.room} data-field-obstacle aria-hidden="true" />
            <h1>See where a&nbsp;company’s money goes.</h1>
            <p className={styles.lead}>Look up a company before you invest: what it sells, earns, owes and pays its shareholders.</p>
            <div className={styles.search}><HeroSearch placeholder="Search a company, like Nike" /></div>
            <p className={styles.free}><span>About 650 companies in the US, Europe and Asia.</span> <span>Free, no account needed.</span></p>
          </div>
          <div className={styles.beside}>
            <div className={styles.room} data-field-obstacle aria-hidden="true" />
            <CompanySheet />
          </div>
        </div>
      }
    >
      <div className={styles.under}>
        <div className={styles.room} data-field-obstacle aria-hidden="true" />
        <CompanySheet />
      </div>
      <Section
        ground="surface"
        title="See it year by year"
        line="Twenty years of Apple’s own accounts."
        source="Apple’s annual reports, fiscal 2007 to 2026, the latest filed Nov 3, 2026. Dividends adjusted for share splits."
      >
        <YearByYear />
      </Section>
      <Section
        ground="page"
        title="See how it compares"
        line="What is left of every $100 in sales, after all costs and tax."
        link={{ href: '/picks/weekly', label: 'This week’s ranking' }}
        source="Each company’s latest annual report filed with the SEC, fiscal years ended Dec 2025 to Oct 2026"
      >
        <KeptBoard />
      </Section>
    </HomeStudyShell>
  )
}
