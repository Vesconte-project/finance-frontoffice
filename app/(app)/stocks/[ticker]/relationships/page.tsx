import Link from 'next/link'
import type { Metadata } from 'next'
import ResearchViewShell from '@/components/stocks/ResearchViewShell'
import ResearchFailed from '@/components/stocks/ResearchFailed'
import BeingBuilt from '@/components/stocks/research/BeingBuilt'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import CompanyAtlasPlace from '@/components/atlas/CompanyAtlasPlace'
import { getAtlasCompany, getAtlasOverview } from '@/lib/atlas'
import { zoneHues } from '@/lib/atlas-view'
import { getStockResearchIdentity } from '@/lib/stock-research'
import { companyHref } from '@/lib/instruments/href'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ ticker: string }> }): Promise<Metadata> {
  const { ticker } = await params
  return {
    title: 'Relationships',
    description: `Where ${ticker.toUpperCase()} sits on the weekly market atlas and the companies it moves with.`,
  }
}

export default async function RelationshipsPage({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker: rawTicker } = await params
  const ticker = rawTicker.toUpperCase()
  const [researchResult, atlas, overview] = await Promise.all([
    getStockResearchIdentity(ticker).catch(() => null),
    getAtlasCompany(ticker),
    // Only for the region colours, so the orbit matches the market atlas.
    getAtlasOverview(0),
  ])

  if (!researchResult) return <ResearchFailed ticker={ticker} />
  if (atlas.status === 'unavailable') return <ResearchFailed ticker={ticker} />

  return (
    <ResearchViewShell title="Relationships" showHeader={false}>
      <div data-relationship-page="">
        {atlas.status === 'ok' ? (
          <CompanyAtlasPlace panel={atlas.data} hues={overview.status === 'ok' ? Object.fromEntries(zoneHues(overview.data.zones)) : {}} />
        ) : atlas.status === 'denied' && atlas.reason === 'sign_in_required' ? (
          <ResearchChapter id="related-companies" label="Related companies">
            <p>
              <Link prefetch={false} href={`/sign-up?redirect_url=${companyHref(ticker, 'relationships')}`}>Create a free account</Link> to see where {ticker} sits on the market atlas and the companies it moves with.
            </p>
            <p><Link href="/markets/network">Open the market atlas</Link></p>
          </ResearchChapter>
        ) : (
          <ResearchChapter id="related-companies" label="Related companies">
            <BeingBuilt size="chart">{ticker} is not on this week’s market atlas yet. It appears once it has a year of trading history.</BeingBuilt>
          </ResearchChapter>
        )}
      </div>
    </ResearchViewShell>
  )
}
