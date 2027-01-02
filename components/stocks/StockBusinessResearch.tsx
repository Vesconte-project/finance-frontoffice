import Link from 'next/link'
import WhatItDependsOn, { type DependsOn } from '@/components/stocks/WhatItDependsOn'
import ResearchViewShell, { ResearchAdPlacement } from '@/components/stocks/ResearchViewShell'
import BeingBuilt from '@/components/stocks/research/BeingBuilt'
import ResearchChapter, { ChapterCard } from '@/components/stocks/research/ResearchChapter'
import type { TickerFinancialRow } from '@/lib/finance'
import type { StockResearchData } from '@/lib/stock-research'
import { descriptionSourceLabel } from '@/lib/research-provenance'
import { assetMetadataParts } from '@/lib/asset-metadata'
import { companyCountry } from '@/lib/company-countries'
import { investorPageOf } from '@/lib/investor-pages'
import styles from './ResearchViews.module.css'
import business from './StockBusinessResearch.module.css'
import { formatFullDay } from '@/lib/format-date'

function safeWebsite(value: string): string | null {
  try {
    const normalized = /^https?:\/\//i.test(value) ? value : `https://${value}`
    const url = new URL(normalized)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null
  } catch {
    return null
  }
}

/** `href`: the page of this site that the value opens. */
type Fact = TickerFinancialRow & { href?: string | null }

function FactValue({ label, value, href }: Fact) {
  if (href) return <Link prefetch={false} href={href}>{value}</Link>
  const website = /website|homepage|url/i.test(label) ? safeWebsite(value) : null
  if (!website) return value
  return <a href={website} target="_blank" rel="noreferrer">{value}</a>
}

/**
 * The listing's type and exchange. They used to sit in the ticker hero beside
 * the price; the founder moved them here (2026-11-10) so the hero keeps only
 * what is read first.
 */
function listingFacts(data: StockResearchData): TickerFinancialRow[] {
  const asset = data.summary.asset
  const { kind, exchange } = assetMetadataParts(
    'Equity',
    asset?.exchange ?? null,
    '',
  )
  const reported = new Set(data.profileFacts.map((row) => row.label.trim().toLowerCase()))
  const rows: TickerFinancialRow[] = []
  if (!reported.has('type') && !reported.has('asset type')) rows.push({ label: 'Type', value: kind })
  if (exchange && !reported.has('exchange')) rows.push({ label: 'Exchange', value: exchange })
  return rows
}

/**
 * Where the company is from, and the reported facts after it. The reported "Country" is that of the exchange, so it is
 * written as where the company is listed, and opens the page of that country when its home is another one.
 */
function withCountries(data: StockResearchData): Fact[] {
  const home = companyCountry(data.summary.homeCountry), listed = companyCountry(data.summary.listedCountry)
  return [
    ...(home ? [{ label: 'Based in', value: home.name, href: home.href }] : []),
    ...data.profileFacts.map((row): Fact => (
      listed && row.label.trim().toLowerCase() === 'country'
        ? { label: 'Listed in', value: listed.name, href: home && home.code !== listed.code ? listed.href : null }
        : row
    )),
  ]
}

/** `investorPage`: the front page of the company's own investor section, always the last row. */
function Facts({ rows, investorPage = null }: { rows: Fact[]; investorPage?: string | null }) {
  return (
    <dl className={styles.facts}>
      {rows.map((row) => (
        <div key={`${row.label}-${row.value}`}>
          <dt>{row.label}</dt>
          <dd><FactValue {...row} /></dd>
        </div>
      ))}
      {investorPage ? (
        <div data-investor-page="">
          <dt>Investor relations</dt>
          <dd>
            <a href={investorPage} target="_blank" rel="noreferrer">
              Company’s investor page<span aria-hidden="true">&nbsp;↗</span><span className="sr-only"> (opens in a new tab)</span>
            </a>
          </dd>
        </div>
      ) : null}
    </dl>
  )
}

/**
 * Business (formerly Profile): how the company works. The description and the
 * profile facts are what the backend reports today. The map of what it buys,
 * makes and sells waits on segment and cost data (ENG-160, ENG-163) and is being
 * built. What it depends on is what its annual report says (`WhatItDependsOn`).
 */
function BusinessDescription({ data }: { data: StockResearchData }) {
  const fetchedAt = data.fundamentals.aboutFetchedAt
  const date = formatFullDay(fetchedAt)
  const sourceLabel = descriptionSourceLabel(data.fundamentals.aboutSource, data.fundamentals.aboutSourceName)
  return (
    <div>
      <p className={business.description} data-business-description="">{data.description}</p>
      {sourceLabel ? (
        <p className={business.descriptionSource} data-description-source="">
          Source: {sourceLabel}{date ? ` · retrieved ${date}` : ''}
        </p>
      ) : null}
    </div>
  )
}

function CompanyBusiness({ data, dependsOn }: { data: StockResearchData; dependsOn?: DependsOn }) {
  const facts = [...listingFacts(data), ...withCountries(data), ...data.identifiers]
  const investorPage = investorPageOf(data.ticker)
  return (
    <>
      <ResearchChapter
        id="how-it-works"
        label="How the business works"
        lead={data.description ? (
          <BusinessDescription data={data} />
        ) : (
          <BeingBuilt size="inline">A description of {data.name} is being added.</BeingBuilt>
        )}
        aside={facts.length > 0 ? (
          <ChapterCard title="Company facts">
            <Facts rows={facts} investorPage={investorPage} />
          </ChapterCard>
        ) : (
          <BeingBuilt label="Company facts">Sector, industry, head office, employees and identifiers are being added.</BeingBuilt>
        )}
      >
        <BeingBuilt size="chart">
          What the company buys, what it makes and who pays for it, business by business and region by region, is being added.
        </BeingBuilt>
      </ResearchChapter>
      <WhatItDependsOn
        ticker={data.ticker}
        name={data.name}
        {...dependsOn}
        waiting={(
          <BeingBuilt>
            Its main suppliers, its exposure to energy and other inputs, and how concentrated its customers are, each with the number behind it, are being added.
          </BeingBuilt>
        )}
      />
    </>
  )
}

/** A fund's business is what it holds; these are the fund fields the backend reports. */
export default function StockBusinessResearch({ data, dependsOn }: { data: StockResearchData; /** What a company says it depends on. Not asked of a fund. */ dependsOn?: DependsOn }) {
  return (
    <ResearchViewShell data={data} title="Business" showHeader={false}>
      <div className={business.chapters} data-business="">
        <CompanyBusiness data={data} dependsOn={dependsOn} />
      </div>
      <ResearchAdPlacement />
    </ResearchViewShell>
  )
}
