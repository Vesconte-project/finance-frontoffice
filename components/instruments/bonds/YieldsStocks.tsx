'use client'

import { useState } from 'react'
import DotRows from '@/components/charts/DotRows'
import Histogram from '@/components/charts/Histogram'
import SeriesChart from '@/components/charts/SeriesChart'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import PanelPair from '@/components/instruments/PanelPair'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { useViewValue } from '@/hooks/useViewValue'
import type { YieldsStocks as Data } from '@/lib/instruments/bonds'
import { formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import { viewOptions, type ViewChoice } from '@/lib/view-params'
import FundRows from '@/components/instruments/FundRows'
import { YearsScale, YearsTrack } from './FundTracks'
import styles from './Bonds.module.css'

const YIELD: InstrumentUnit = { kind: 'percent', decimals: 2 }
/** The years written over the funds. */
const YEARS = [0, 10, 20, 30]
const PROFIT = 'var(--accent)'
const PAID = 'color-mix(in oklch, var(--accent) 55%, var(--up))'

/** Bonds beside shares: which pays more, whether they fall together, who feels a jump, and what to hold instead. */
export default function YieldsStocks({ data, maturityView }: { data: Data; maturityView: ViewChoice }) {
  const [term, setTerm] = useState(useViewValue(maturityView))
  const [sector, setSector] = useState(data.sectors[0].key)
  const [basis, setBasis] = useState('expected')
  const [window, setWindow] = useState('1')
  const [linkTerm, setLinkTerm] = useState('10y')
  const [side, setSide] = useState('up')
  const [felt, setFelt] = useState('10y')
  const [measure, setMeasure] = useState('dividend')
  const [order, setOrder] = useState('paid')
  const [band, setBand] = useState('all')

  const earnings = data.earnings[sector][basis], link = data.link[window][linkTerm], jump = data.jumps[side][felt]
  const { paying } = data
  const mark = paying.yields[term], termName = maturityView.options.find((option) => option.value === term)!.label
  const above = paying.companies.filter((company) => company.values[measure] > mark)
    .sort((a, b) => (order === 'paid' ? b.values[measure] - a.values[measure] : b.size - a.size))
  const funds = data.funds.filter((fund) => band === 'all' || fund.band === band)

  return (
    <InstrumentPage
      lead={(
        <InstrumentPanel title="Profit and bond yields" meta="Percent of price, a year">
          <SeriesChart
            key={`${sector}-${basis}`} ariaLabel={`Profit per $100 of shares of ${data.sectors.find((item) => item.key === sector)!.label.toLowerCase()} and the 10-year yield`} headline="level" unit={YIELD}
            series={[earnings.earnings, data.nominal, data.real]} ranges={earnings.ranges} defaultRange="All" area={{ label: 'Difference', between: ['earnings', 'nominal'] }}
          />
          <p className={styles.stat}><strong>{formatInstrumentValue(Math.abs(earnings.gap), { kind: 'points' })}</strong> {earnings.gap < 0 ? 'below' : 'above'} the 10-year, {formatInstrumentValue(earnings.against, YIELD)} in {formatInstrumentDate(earnings.gapDate)}; {earnings.gapPlace}</p>
          <ChoiceRow>
            <ChoiceControl analyticsId="yields_sector" label="Companies" listed value={sector} onChange={setSector} options={data.sectors} />
            <ChoiceControl analyticsId="yields_earnings" label="Profit" value={basis} onChange={setBasis} options={[{ key: 'expected', label: 'Expected profit' }, { key: 'past', label: 'Past profit' }]} />
          </ChoiceRow>
        </InstrumentPanel>
      )}
    >
      <ResearchChapter id="link" label="Correlation" measure={PAID} actions={(
        <ChoiceRow>
          <ChoiceControl analyticsId="yields_link_term" label="Bonds" value={linkTerm} onChange={setLinkTerm} options={[{ key: '2y', label: '2-year' }, { key: '10y', label: '10-year' }, { key: '30y', label: '30-year' }]} />
          <ChoiceControl analyticsId="yields_link_window" label="Window" value={window} onChange={setWindow} options={[{ key: '1', label: '1 year' }, { key: '3', label: '3 years' }]} />
        </ChoiceRow>
      )}>
        <InstrumentPanel title="Daily moves" meta="Shares and bond prices: 1 together, −1 opposite">
          <SeriesChart ariaLabel="Correlation of daily returns, shares and bonds" headline="level" unit={{ kind: 'index', decimals: 2 }} series={[link.series]} fill="zero" domain={[-1, 1]} spans={data.highInflation} height="16rem" />
        </InstrumentPanel>
      </ResearchChapter>

      <ResearchChapter id="jumps" label="Large yield moves" measure={PROFIT} actions={(
        <ChoiceRow>
          <ChoiceControl analyticsId="yields_jump_side" label="Direction" value={side} onChange={setSide} options={[{ key: 'up', label: 'Jump up' }, { key: 'down', label: 'Drop' }]} />
          <ChoiceControl analyticsId="yields_jump_term" label="Yield" value={felt} onChange={setFelt} options={[{ key: '2y', label: '2-year' }, { key: '10y', label: '10-year' }, { key: 'real', label: 'After inflation' }]} />
        </ChoiceRow>
      )}>
        <InstrumentPanel title="Share prices by sector" meta={`${jump.days} largest days since ${jump.since}, usual move ${formatSignedInstrumentValue(jump.size, { kind: 'points' })}`}>
          <DotRows ariaLabel="Share price change by sector on the largest days of the yield" unit={{ kind: 'percent' }} signed zero joined rowName="Sector" legend={[{ look: 'measureDot', label: 'Same day' }, { look: 'ring', label: '20 days later' }]} rows={jump.rows} domain={[-2.7, 2.7]} />
        </InstrumentPanel>
      </ResearchChapter>

      <ResearchChapter id="paying" label="Yields above bonds" measure={PAID} actions={(
        <ChoiceRow>
          <ChoiceControl analyticsId="yields_paying" label="Measure" value={measure} onChange={setMeasure} options={[{ key: 'dividend', label: 'Dividend' }, { key: 'cash', label: 'Free cash' }]} />
          <ChoiceControl analyticsId="yields_paying_term" label="Bonds" value={term} onChange={setTerm} options={viewOptions(maturityView)} />
        </ChoiceRow>
      )}>
        <PanelPair inside wide="first">
          <InstrumentPanel title={measure === 'dividend' ? 'Dividend yield' : 'Free cash yield'} meta={`${paying.counted} large companies`} note={measure === 'dividend' ? 'A dividend can be cut; a government bond’s interest is fixed.' : 'Cash left after investment, against the share price.'}>
            <p className={styles.stat}><strong>{paying.above[measure][term]}</strong> of {paying.counted} above the {termName}</p>
            <Histogram ariaLabel={`Companies by ${measure === 'dividend' ? 'dividend' : 'free cash'} yield`} axisLabel="Percent of the share price" counted="companies" unit={{ kind: 'percent', decimals: 1 }} bins={paying.bins[measure][term]} none={paying.none[measure] > 0 ? { label: measure === 'dividend' ? 'No dividend' : 'No free cash', count: paying.none[measure] } : undefined} marker={{ value: mark, label: `${termName}, ${formatInstrumentValue(mark, YIELD)}` }} side="above" height="18rem" />
          </InstrumentPanel>
          <InstrumentPanel title="Companies above bonds" meta={`${above.length} companies`}>
            <ChoiceRow><ChoiceControl analyticsId="yields_paying_order" label="Order" value={order} onChange={setOrder} options={[{ key: 'paid', label: 'Highest yield' }, { key: 'size', label: 'Largest' }]} /></ChoiceRow>
            <div className={styles.scrolls} tabIndex={0} role="region" aria-label="Companies above bonds" data-lenis-prevent="">
              <RankedBars ariaLabel={`Companies paying more than the ${termName}`} unit={{ kind: 'percent' }} rows={above.map((company) => ({ key: company.key, name: company.name, href: company.href, value: company.values[measure], basis: company.sector }))} />
            </div>
          </InstrumentPanel>
        </PanelPair>
      </ResearchChapter>

      <ResearchChapter id="funds" label="Bond funds" measure={PROFIT} actions={(
        <ChoiceControl analyticsId="yields_funds" label="Maturity" value={band} onChange={setBand} options={[{ key: 'all', label: 'All' }, { key: 'short', label: 'Short' }, { key: 'middle', label: 'Middle' }, { key: 'long', label: 'Long' }]} />
      )}>
        <InstrumentPanel title="Years to repayment">
          <FundRows
            ariaLabel="Funds that hold US government bonds" funds={funds} drawing={{ head: <YearsScale scale={YEARS} />, of: (fund) => <YearsTrack scale={YEARS} from={fund.from} to={fund.to} ariaLabel={`Bonds of ${fund.from} to ${fund.to} years`} /> }}
            figures={[{ label: 'Yield', cell: (fund) => formatInstrumentValue(fund.yield, YIELD) }, { label: 'Yearly cost', cell: (fund) => formatInstrumentValue(fund.cost, YIELD) }, { label: 'In these bonds', cell: (fund) => formatInstrumentValue(fund.share ?? 0, { kind: 'percent', decimals: 0 }) }]}
          />
        </InstrumentPanel>
      </ResearchChapter>
    </InstrumentPage>
  )
}
