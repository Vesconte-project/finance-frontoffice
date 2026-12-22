import SeriesChart from '@/components/charts/SeriesChart'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { FUNDAMENTALS_MEASURES as COLOURS } from '@/components/stocks/fundamentals/measures'
import ResearchChapter, { LeadStat } from '@/components/stocks/research/ResearchChapter'
import type { CountryLead } from '@/lib/instruments/country'
import { changeTone, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'

/**
 * What makes one country's market its own: a few lines, and one figure where they do not
 * say it themselves. Which figure
 * and which lines is the answer's, not this component's, so every country has the block in
 * the same place and none has the same one.
 *
 * Usage: `<LeadBlock lead={view.lead} />`
 */
export default function LeadBlock({ lead }: { lead: CountryLead }) {
  const { stat } = lead
  return (
    <ResearchChapter
      id="lead"
      label={lead.title}
      measure={COLOURS.dividends}
      lead={stat ? <LeadStat label={stat.label} value={stat.signed ? formatSignedInstrumentValue(stat.value, stat.unit) : formatInstrumentValue(stat.value, stat.unit)} tone={changeTone(stat.value, stat.signed)} context={stat.context} /> : undefined}
    >
      <InstrumentPanel meta={lead.meta}>
        <SeriesChart ariaLabel={lead.title} headline={lead.headline} unit={lead.unit} series={lead.series} ranges={lead.ranges} fill="none" height="clamp(11rem, 9rem + 6vw, 14rem)" />
      </InstrumentPanel>
    </ResearchChapter>
  )
}
