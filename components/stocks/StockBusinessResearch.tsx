import WhatItDependsOn, { type DependsOn } from '@/components/stocks/WhatItDependsOn'
import ResearchViewShell, { ResearchAdPlacement } from '@/components/stocks/ResearchViewShell'
import BeingBuilt from '@/components/stocks/research/BeingBuilt'
import ResearchChapter, { ChapterCard } from '@/components/stocks/research/ResearchChapter'
import type { TickerFinancialRow } from '@/lib/finance'
import type { StockResearchData } from '@/lib/stock-research'
import { descriptionSourceLabel } from '@/lib/research-provenance'
import { assetMetadataParts } from '@/lib/asset-metadata'
import { investorPageOf } from '@/lib/investor-pages'
import { resolveStockAsset } from '@/lib/stock-asset-kind'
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

function FactValue({ label, value }: { label: string; value: string }) {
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
    resolveStockAsset({
      assetType: asset?.assetType,
      ticker: data.ticker,
      name: data.name,
      latestFundamentals: data.summary.latestFundamentals ?? [],
    }).badge,
    asset?.exchange ?? null,
    '',
  )
  const reported = new Set(data.profileFacts.map((row) => row.label.trim().toLowerCase()))
  const rows: TickerFinancialRow[] = []
  if (!reported.has('type') && !reported.has('asset type')) rows.push({ label: 'Type', value: kind })
  if (exchange && !reported.has('exchange')) rows.push({ label: 'Exchange', value: exchange })
  return rows
}

/** `investorPage`: the front page of the company's own investor section, always the last row. */
function Facts({ rows, investorPage = null }: { rows: TickerFinancialRow[]; investorPage?: string | null }) {
  return (
    <dl className={styles.facts}>
      {rows.map((row) => (
        <div key={`${row.label}-${row.value}`}>
          <dt>{row.label}</dt>
          <dd><FactValue label={row.label} value={row.value} /></dd>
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
  const facts = [...listingFacts(data), ...data.profileFacts, ...data.identifiers]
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
function FundBusiness({ data }: { data: StockResearchData }) {
  const holdings = data.fundamentals.holdings
  const sectors = data.fundamentals.sectorWeights
  const terms = [...data.fundamentals.distributions, ...data.fundamentals.risk]
  const facts = [...listingFacts(data), ...data.profileFacts, ...data.identifiers]
  return (
    <>
      <ResearchChapter
        id="what-it-holds"
        label="What the fund holds"
        lead={data.description ? (
          <BusinessDescription data={data} />
        ) : (
          <BeingBuilt size="inline">What the fund invests in, and why, is being added.</BeingBuilt>
        )}
        aside={facts.length > 0 ? (
          <ChapterCard title="Fund facts"><Facts rows={facts} /></ChapterCard>
        ) : (
          <BeingBuilt label="Fund facts">Issuer, category, structure and identifiers are being added.</BeingBuilt>
        )}
      >
        {holdings.length > 0 ? (
          <ol className={styles.holdingsList} aria-label="Largest holdings">
            {holdings.slice(0, 10).map((holding) => (
              <li className={styles.holding} key={`${holding.symbol}-${holding.name}`}>
                <strong>{holding.symbol} · {holding.name}</strong>
                {holding.weightPercent === null ? null : <span>{`${holding.weightPercent.toFixed(2)}%`}</span>}
              </li>
            ))}
          </ol>
        ) : (
          <BeingBuilt size="chart">The fund’s holdings and their weights are being added.</BeingBuilt>
        )}
      </ResearchChapter>
      <ResearchChapter id="exposure" label="Sector exposure" band>
        {sectors.length > 0 ? (
          <ul className={styles.sectorList}>
            {sectors.slice(0, 10).map((sector) => {
              const width = Math.max(0, Math.min(100, sector.weightPercent ?? 0))
              return (
                <li className={styles.sector} key={sector.sector}>
                  <strong>{sector.sector}</strong>
                  {sector.weightPercent === null ? null : <span>{`${sector.weightPercent.toFixed(2)}%`}</span>}
                  <div className={styles.sectorTrack} aria-hidden="true"><i style={{ width: `${width}%` }} /></div>
                </li>
              )
            })}
          </ul>
        ) : (
          <BeingBuilt>The fund’s sector and industry exposure is being added.</BeingBuilt>
        )}
      </ResearchChapter>
      <ResearchChapter id="distributions-risk" label="Distributions and risk">
        {terms.length > 0 ? <Facts rows={terms} /> : <BeingBuilt>Distribution history and the fund’s risk detail are being added.</BeingBuilt>}
      </ResearchChapter>
    </>
  )
}

export default function StockBusinessResearch({ data, dependsOn }: { data: StockResearchData; /** What a company says it depends on. Not asked of a fund. */ dependsOn?: DependsOn }) {
  return (
    <ResearchViewShell data={data} title="Business" showHeader={false}>
      <div className={business.chapters} data-business="">
        {data.kind === 'fund' ? <FundBusiness data={data} /> : <CompanyBusiness data={data} dependsOn={dependsOn} />}
      </div>
      <ResearchAdPlacement />
    </ResearchViewShell>
  )
}
