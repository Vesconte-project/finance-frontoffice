import { FactRows, FigureRows } from '@/components/instruments/fund/FundFacts'
import ResearchChapter, { ChapterCard } from '@/components/stocks/research/ResearchChapter'
import BeingBuilt from '@/components/ui/BeingBuilt'
import type { FundAbout } from '@/lib/instruments/fund-about'
import styles from './FundFacts.module.css'

/** What the fund is, in its own words, beside its facts, and under both the figures of its portfolio. */
export default function AboutFund({ id, label, about: { description, source, facts, portfolio } }: { id: string; label: string; about: FundAbout }) {
  return (
    <ResearchChapter
      id={id} label={label}
      lead={description
        ? <div><p className={styles.description} data-business-description="">{description}</p>{source ? <p className={styles.source} data-description-source="">{source}</p> : null}</div>
        : <BeingBuilt size="inline">What the fund invests in, and why, is being added.</BeingBuilt>}
      aside={facts.length ? <ChapterCard title="Fund facts"><FactRows facts={facts} /></ChapterCard> : <BeingBuilt label="Fund facts">Issuer, category, structure and identifiers are being added.</BeingBuilt>}
    >
      {portfolio.length ? <FigureRows figures={portfolio} /> : <BeingBuilt>The fund’s portfolio figures are being added.</BeingBuilt>}
    </ResearchChapter>
  )
}
