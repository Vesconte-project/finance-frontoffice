import type { ReactNode } from 'react'
import Link from 'next/link'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import { valueOf, type Company } from '@/lib/companies/contract'
import { writeFigure } from '@/lib/companies/format'
import { placeOfListing } from '@/lib/exchange-names'
import { MISSING_REASON } from '@/lib/missing-value'
import type { RankingCompany } from '@/lib/ranking-company'
import { cn } from '@/lib/utils'
import { useCompanyCard } from './company-cards'
import { useShared } from './shared'
import styles from './OpenCompany.module.css'

const LINE = { width: 220, height: 44, pad: 3 }

/** Beside the figures of an open company: its price and year, what it is, and the way to its page. */
export default function CompanyFacts({ company, withMarketCap = false, children }: { company: Company; withMarketCap?: boolean; children?: ReactNode }) {
  const { cards } = useShared()
  const read = useCompanyCard(cards, company.symbol)
  const marketCap = withMarketCap ? valueOf(company, 'marketCap') : null
  return (
    <div className={styles.company}>
      {children}
      <div className={styles.quote} aria-busy={read.status === 'loading' || undefined}>
        {read.status === 'loading' ? null : <Quote card={read.status === 'ready' ? read.company : null} />}
      </div>
      <dl className={styles.facts}>
        {marketCap === null ? null : <><dt>Market cap</dt><dd data-number="">{writeFigure('marketCap', marketCap)}</dd></>}
        <dt>Sector</dt><dd>{company.sector ?? <MissingValue variant="label" reason={MISSING_REASON.notKnown} />}</dd>
        <dt>Listed in</dt><dd>{placeOfListing(company) ?? <MissingValue variant="label" reason={MISSING_REASON.notKnown} />}</dd>
      </dl>
      <Link prefetch={false} className={cn(buttonClass(), styles.toPage)} href={`/stocks/${encodeURIComponent(company.symbol)}`}>Open company page</Link>
    </div>
  )
}

function Quote({ card }: { card: RankingCompany | null }) {
  if (!card?.price) return <p className={styles.price}><MissingValue variant="label" reason={`Price ${MISSING_REASON.notAvailableNow.toLowerCase()}`} /></p>
  const { price, change, line } = card
  return (
    <>
      <p className={styles.price}>
        {price}
        {change ? <small>{change.percent > 0 ? '+' : change.percent < 0 ? '−' : ''}{Math.abs(change.percent)}% · {change.span}</small> : null}
      </p>
      {line && line.length > 1 ? <YearLine line={line} span={change?.span ?? null} /> : null}
    </>
  )
}

function YearLine({ line, span }: { line: readonly number[]; span: string | null }) {
  const low = Math.min(...line)
  const range = Math.max(...line) - low || 1
  const points = line.map((close, index) => {
    const x = (index / (line.length - 1)) * LINE.width
    const y = LINE.height - LINE.pad - ((close - low) / range) * (LINE.height - LINE.pad * 2)
    return `${x.toFixed(1)} ${y.toFixed(1)}`
  })
  return (
    <svg viewBox={`0 0 ${LINE.width} ${LINE.height}`} preserveAspectRatio="none" role="img" aria-label={!span || span === '1Y' ? 'Price over one year' : `Price ${span}`}>
      <path d={`M${points.join('L')}`} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
