import type { Metadata } from 'next'
import AtlasExplorer from '@/components/atlas/AtlasExplorer'
import LegalLinks from '@/components/legal/LegalLinks'
import WeeklyRankingWayOut from '@/components/picks/WeeklyRankingWayOut'
import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'
import { getAtlasOverview } from '@/lib/atlas'

export const metadata: Metadata = {
  title: 'Correlation',
  description: 'A weekly map of which companies move together beyond the market.',
}

// The atlas depends on the reader's session and on the newest built week: never prerendered.
export const dynamic = 'force-dynamic'

// Levels 0 and 1 make the whole-map view; deeper levels load by area as a signed-in reader zooms in.
const FIRST_LEVEL = 1

export default async function MarketAtlasPage() {
  const result = await getAtlasOverview(FIRST_LEVEL)

  if (result.status === 'ok') {
    return (
      <>
        {/* The map is the page; its name is for assistive technology and the compact header. */}
        <h1 className="sr-only">Correlation</h1>
        {/* The site footer is hidden here, so the map's own sheet carries the legal links. */}
        <AtlasExplorer initial={result.data} legal={<LegalLinks />} />
      </>
    )
  }

  // Before the first week the route has nothing to show; any other refusal is a failed read.
  return result.status === 'not_found' ? (
    <StatePrompt id="atlas.unpublished" actions={(copy) => <WeeklyRankingWayOut copy={copy} analyticsId="atlas_way_out" />} />
  ) : (
    <StatePrompt id="atlas.failed" actions={(copy) => <RetryButton variant="primary">{copy.primary}</RetryButton>} />
  )
}
