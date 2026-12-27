import ResearchViewShell, { ResearchAdPlacement } from '@/components/stocks/ResearchViewShell'
import BeingBuilt from '@/components/stocks/research/BeingBuilt'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import MultiplesChapter from '@/components/stocks/valuation/MultiplesChapter'
import PriceAssumesChapter from '@/components/stocks/valuation/PriceAssumesChapter'
import styles from '@/components/stocks/valuation/Valuation.module.css'
import { lifecycleView, showsLastSession } from '@/lib/listing-lifecycle'
import type { StockResearchData } from '@/lib/stock-research'
import type { MultipleKey, MultipleReading } from '@/lib/valuation-reading'

/**
 * Valuation, in the Spec's order: multiples, peers and what the price assumes.
 * Only reported multiples are drawn; peers and sector remain placeholders
 * (ENG-89, ENG-91, ENG-165). The site shows no rating or price target.
 */
export default function StockValuationResearch({
  data,
  multiples,
}: {
  data: StockResearchData
  multiples: Record<MultipleKey, MultipleReading>
}) {
  const isFund = data.kind === 'fund'
  const lastSession = showsLastSession(lifecycleView(data.summary))
  return (
    <ResearchViewShell data={data} title="Valuation" showHeader={false}>
      <div className={styles.chapters} data-valuation="">
        <MultiplesChapter multiples={multiples} ticker={data.ticker} lastSession={lastSession} />
        {isFund ? null : (
          <>
            <ResearchChapter
              id="peers"
              label="Against its peers"
              band
              aside={<BeingBuilt label="The chosen peer">A peer’s P/E, its expected growth and how it sits against the trend are being added.</BeingBuilt>}
            >
              <BeingBuilt size="chart">
                {data.ticker}’s P/E against expected growth over three years, beside its peers and their trend, is being added.
              </BeingBuilt>
            </ResearchChapter>
            <PriceAssumesChapter ticker={data.ticker} inputs={data.summary.asset?.assetType === 'equity' ? data.summary.earningsModelInputs : null} lastSession={lastSession} />
          </>
        )}
      </div>
      <ResearchAdPlacement />
    </ResearchViewShell>
  )
}
