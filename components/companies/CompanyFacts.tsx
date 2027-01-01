import type { ReactNode } from 'react'
import Link from 'next/link'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import { valueOf, type Company } from '@/lib/companies/contract'
import { writeChange, writeFigure } from '@/lib/companies/format'
import { placeOfListing } from '@/lib/exchange-names'
import { MISSING_REASON } from '@/lib/missing-value'
import type { RankingCompany } from '@/lib/ranking-company'
import { cn } from '@/lib/utils'
import { useCompanyCard } from './company-cards'
import { useShared } from './shared'
import StoppedPrice from './StoppedPrice'
import YearLine, { yearLabel } from './YearLine'
import styles from './OpenCompany.module.css'
import { companyHref } from '@/lib/instruments/href'

/** Beside the figures of an open company: its price and year, what it is, and the way to its page. */
export default function CompanyFacts({ company, withMarketCap = false, children }: { company: Company; withMarketCap?: boolean; children?: ReactNode }) {
  const { cards } = useShared()
  const read = useCompanyCard(cards, company.symbol)
  return (
    <div className={styles.company}>
      {children}
      <div className={styles.quote} aria-busy={read.status === 'loading' || undefined}>
        {read.status === 'loading' ? null : <Quote card={read.status === 'ready' ? read.company : null} />}
      </div>
      <Facts company={company} withMarketCap={withMarketCap} />
      <Link prefetch={false} className={cn(buttonClass(), styles.toPage)} href={companyHref(company.symbol)}>Open company page</Link>
    </div>
  )
}

export function Facts({ company, withMarketCap }: { company: Company; withMarketCap: boolean }) {
  const marketCap = withMarketCap ? valueOf(company, 'marketCap') : null
  return (
    <dl className={styles.facts}>
      {marketCap === null ? null : <><dt>Market cap</dt><dd data-number="">{writeFigure('marketCap', marketCap)}</dd></>}
      <dt>Sector</dt><dd>{company.sector ?? <MissingValue variant="label" reason={MISSING_REASON.notKnown} />}</dd>
      <dt>Listed in</dt><dd>{placeOfListing(company) ?? <MissingValue variant="label" reason={MISSING_REASON.notKnown} />}</dd>
    </dl>
  )
}

function Quote({ card }: { card: RankingCompany | null }) {
  if (card?.listingMark) return <p className={styles.price}><StoppedPrice mark={card.listingMark} /></p>
  if (!card?.price) return <p className={styles.price}><MissingValue variant="label" reason={`Price ${MISSING_REASON.notAvailableNow.toLowerCase()}`} /></p>
  const { price, change, line } = card
  return (
    <>
      <p className={styles.price}>
        {price}
        {change ? <small>{writeChange(change.percent)} · {change.span}</small> : null}
      </p>
      {line && line.length > 1 ? <YearLine line={line} label={yearLabel(change?.span)} /> : null}
    </>
  )
}
