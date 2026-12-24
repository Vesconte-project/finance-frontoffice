'use client'

import { useState } from 'react'
import Link from 'next/link'
import DotRows from '@/components/charts/DotRows'
import HeatStrip from '@/components/charts/HeatStrip'
import OverlayChart from '@/components/charts/OverlayChart'
import ScatterPath from '@/components/charts/ScatterPath'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import PanelPair from '@/components/instruments/PanelPair'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import styles from '@/components/instruments/economy/Blocks.module.css'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { FUNDAMENTALS_MEASURES } from '@/components/stocks/fundamentals/measures'
import { useViewValue } from '@/hooks/useViewValue'
import type { Choices, ClimateRow, IndicatorMarkets as Markets, IndicatorMentions, MovedAsset } from '@/lib/instruments/economy'
import { formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { OverlayLine } from '@/lib/instruments/charts-time'
import type { InstrumentUnit } from '@/lib/instruments/view'
import type { ViewChoice } from '@/lib/view-params'

const PERCENT: InstrumentUnit = { kind: 'percent' }
const TIMES: InstrumentUnit = { kind: 'index' }
const SIDES = { above: 'higher than expected', below: 'lower than expected' } as const
const unitOf = (asset: MovedAsset): InstrumentUnit => (asset.unit === 'points' ? { kind: 'points', decimals: 2 } : PERCENT)

/** What the number has meant for bonds, currencies, sectors and companies. */
export default function IndicatorMarkets({ markets, assets, mentions, climates, knownChoice }: {
  markets: Choices<Markets>
  assets: readonly MovedAsset[]
  mentions: Choices<IndicatorMentions>
  climates: Choices<{ limits: { low: number; high: number }; rows: Choices<readonly ClimateRow[]> }>
  knownChoice: ViewChoice
}) {
  const known = useViewValue(knownChoice)
  const data = markets[known]
  return (
    <InstrumentPage lead={<SameDay data={data} assets={assets} />}>
      <PanelPair>
        <Weeks data={data} assets={assets} />
        <Sectors data={data} />
      </PanelPair>
      <Companies data={data} />
      <Mentions data={mentions[known]} />
      <Climates {...climates[known]} />
    </InstrumentPage>
  )
}

/** Each block chooses its own asset, so that a press never changes a chart out of sight. */
function useAsset(assets: readonly MovedAsset[]) {
  const [key, setKey] = useState(assets[0].key)
  return {
    asset: assets.find((item) => item.key === key)!,
    pick: <ChoiceControl listed label="Asset" options={assets.map((item) => ({ key: item.key, label: item.name }))} value={key} onChange={setKey} />,
  }
}

function SameDay({ data, assets }: { data: Markets; assets: readonly MovedAsset[] }) {
  const { asset, pick } = useAsset(assets)
  const [years, setYears] = useState<'5' | '10'>('10')
  const { dots, fit } = data.assets[asset.key].sameDay[years]
  const last = dots[dots.length - 1]
  return (
    <InstrumentPanel title="Release-day moves" meta="Across: 1 is a typical miss">
      <ScatterPath
        ariaLabel={`${asset.name} on release days`}
        itemName="Release"
        x={{ label: 'Higher or lower than expected', unit: TIMES, signed: true }}
        y={{ label: asset.name, unit: unitOf(asset), signed: true }}
        items={dots.map((dot) => ({ key: dot.period, name: formatInstrumentDate(dot.period), x: dot.surprise, y: dot.move }))}
        chosen={last.period}
        fit={fit}
      />
      <ChoiceRow>
        {pick}
        <ChoiceControl label="Years" options={[{ key: '5', label: '5Y' }, { key: '10', label: '10Y' }]} value={years} onChange={setYears} />
        {asset.href ? <Link prefetch={false} href={asset.href} className={styles.link}>Open page</Link> : null}
      </ChoiceRow>
    </InstrumentPanel>
  )
}

function Weeks({ data, assets }: { data: Markets; assets: readonly MovedAsset[] }) {
  const { asset, pick } = useAsset(assets)
  const [side, setSide] = useState<'both' | 'above' | 'below'>('both')
  const { after, middle } = data.assets[asset.key]
  const middles = (['above', 'below'] as const).filter((name) => side === 'both' || side === name).map((name): OverlayLine => ({ key: name, label: `Typical, ${SIDES[name]}`, group: name === 'above' ? 0 : 1, middle: true, path: middle[name].map((value, step) => ({ step, value })) }))
  const shown = after.filter((item) => side === 'both' || item.side === side)
  return (
    <InstrumentPanel title="Next 20 trading days" meta={`${asset.name}, last ${after.length} releases`}>
      <dl className={styles.figures}>
        {(['above', 'below'] as const).filter((name) => side === 'both' || side === name).map((name) => (
          <div key={name}><dt>Typical move, {SIDES[name]}</dt><dd>{formatSignedInstrumentValue(middle[name][20], unitOf(asset))}</dd></div>
        ))}
      </dl>
      <OverlayChart
        ariaLabel={`${asset.name} after a release`}
        unit={unitOf(asset)}
        stepName="trading day"
        startLabel="release"
        groups={['Higher than expected', 'Lower than expected']}
        toned
        lines={[...shown.map((item): OverlayLine => ({ key: item.period, label: formatInstrumentDate(item.period), group: item.side === 'above' ? 0 : 1, path: item.days.map((value, step) => ({ step, value })) })), ...middles]}
      />
      <ChoiceRow>
        {pick}
        <ChoiceControl label="Side" options={[{ key: 'both', label: 'Both' }, { key: 'above', label: 'Higher' }, { key: 'below', label: 'Lower' }]} value={side} onChange={setSide} />
      </ChoiceRow>
    </InstrumentPanel>
  )
}

function Sectors({ data }: { data: Markets }) {
  const [days, setDays] = useState<'1' | '5' | '20'>('1')
  return (
    <InstrumentPanel title="Moves by sector" meta="Average move" measure={FUNDAMENTALS_MEASURES.dividends}>
      <DotRows
        ariaLabel="Average move by sector"
        unit={PERCENT}
        signed
        zero
        joined
        rowName="Sector"
        legend={[{ look: 'measureDot', label: 'Higher than expected' }, { look: 'ring', label: 'Lower than expected' }]}
        rows={data.sectors[days].map((sector) => ({
          key: sector.key, label: sector.name, basis: `${sector.releases.above} higher, ${sector.releases.below} lower`,
          marks: sector.above === null || sector.below === null ? [] : [
            { key: 'below', label: 'Lower than expected', value: sector.below, look: 'ring' as const },
            { key: 'above', label: 'Higher than expected', value: sector.above, look: 'measureDot' as const },
          ],
          missing: sector.above === null ? 'Too few releases' : undefined,
        }))}
      />
      <ChoiceRow>
        <ChoiceControl label="Trading days" options={[{ key: '1', label: '1 day' }, { key: '5', label: '5 days' }, { key: '20', label: '20 days' }]} value={days} onChange={setDays} />
      </ChoiceRow>
    </InstrumentPanel>
  )
}

const SECTORS = [{ key: 'all', label: 'All sectors' }, { key: 'energy', label: 'Energy' }, { key: 'banks', label: 'Banks' }, { key: 'technology', label: 'Technology' }, { key: 'utilities', label: 'Utilities' }] as const

function Companies({ data }: { data: Markets }) {
  const [sector, setSector] = useState<(typeof SECTORS)[number]['key']>('all')
  const [size, setSize] = useState<'any' | 'large'>('any')
  const lists = data.companies[`${sector}:${size}`]
  const most = Math.max(...[...lists.higher, ...lists.lower].map((row) => Math.abs(row.value ?? 0)))
  return (
    <ResearchChapter
      id="companies"
      label="Largest company moves"
      measure={FUNDAMENTALS_MEASURES.revenue}
      actions={(
        <>
          <ChoiceControl listed label="Sector" options={SECTORS} value={sector} onChange={setSector} />
          <ChoiceControl label="Size" options={[{ key: 'any', label: 'All sizes' }, { key: 'large', label: 'Large' }]} value={size} onChange={setSize} />
        </>
      )}
    >
      <PanelPair inside>
        {([['higher', 'Higher than expected'], ['lower', 'Lower than expected']] as const).map(([side, title]) => (
          <InstrumentPanel key={side} title={title} meta="Average move that day"><RankedBars ariaLabel={`Largest company moves, ${title.toLowerCase()}`} unit={PERCENT} signed="price" max={most} min={-most} rows={lists[side]} /></InstrumentPanel>
        ))}
      </PanelPair>
    </ResearchChapter>
  )
}

function Mentions({ data }: { data: IndicatorMentions }) {
  const [phrase, setPhrase] = useState(Object.keys(data.phrases)[0])
  const { rows } = data.phrases[phrase]
  const [sector, setSector] = useState(rows[0].key)
  const passages = data.passages[phrase][sector]
  const share = (
    <InstrumentPanel title="Share of companies" meta="In their reports, each year">
      <HeatStrip
        ariaLabel="Share of companies by sector"
        columns={data.years}
        rows={rows}
        scale={{ kind: 'amount', unit: { kind: 'percent', decimals: 0 }, min: 0, max: 80 }}
        valueLabel="Companies with mentions"
      />
    </InstrumentPanel>
  )
  return (
    <ResearchChapter
      id="mentions"
      label="Company mentions"
      measure={FUNDAMENTALS_MEASURES.dividends}
      actions={<ChoiceControl label="Phrase" options={Object.entries(data.phrases).map(([value, item]) => ({ key: value, label: item.label }))} value={phrase} onChange={setPhrase} />}
    >
      {passages.length ? (
        <PanelPair wide="first" inside>
          {share}
          <InstrumentPanel title="Report quotes" actions={<ChoiceControl listed label="Sector" options={rows.map((row) => ({ key: row.key, label: row.label }))} value={sector} onChange={setSector} />}>
            <ul className={styles.passages}>
              {passages.map((passage) => (
                <li key={passage.key}>
                  {passage.href ? <Link prefetch={false} href={passage.href} className={styles.passageName}>{passage.company}</Link> : <span className={styles.passageName}>{passage.company}</span>}
                  <p>“{passage.words}”</p>
                  <small>{passage.filing}, {formatInstrumentDate(passage.date)}</small>
                </li>
              ))}
            </ul>
          </InstrumentPanel>
        </PanelPair>
      ) : share}
    </ResearchChapter>
  )
}

function Climates({ rows, limits }: { rows: Choices<readonly ClimateRow[]>; limits: { low: number; high: number } }) {
  const [way, setWay] = useState<'all' | 'rising' | 'falling'>('all')
  const names = { low: `Below ${formatInstrumentValue(limits.low, PERCENT)}`, middle: 'Between', high: `Above ${formatInstrumentValue(limits.high, PERCENT)}` }
  return (
    <ResearchChapter
      id="climates"
      label="Returns by inflation level"
      measure={FUNDAMENTALS_MEASURES.revenue}
      actions={<ChoiceControl label="Direction" options={[{ key: 'all', label: 'All' }, { key: 'rising', label: 'Rising' }, { key: 'falling', label: 'Falling' }]} value={way} onChange={setWay} />}
    >
      <InstrumentPanel title="Return after inflation" meta="Over the next 12 months">
        <DotRows
          ariaLabel="Return after inflation over the next 12 months"
          unit={PERCENT}
          signed
          zero
          readBy="mark"
          rowName="Inflation"
          endName="Typical"
          dense
          legend={[{ look: 'dot', label: 'One period' }, { look: 'tick', label: 'Typical' }]}
          rows={rows[way].map((row) => ({
            key: `${row.asset}-${row.level}`, group: row.asset, label: names[row.level],
            marks: [
              ...row.episodes.map((episode) => ({ key: episode.from, label: `From ${formatInstrumentDate(episode.from)}`, value: episode.value, look: 'dot' as const, note: `to ${formatInstrumentDate(episode.to)}` })),
              ...(row.episodes.length ? [{ key: 'middle', label: 'Typical', value: row.middle, look: 'tick' as const }] : []),
            ],
            end: row.episodes.length ? formatSignedInstrumentValue(row.middle, PERCENT) : undefined,
            missing: row.episodes.length ? undefined : 'No periods',
          }))}
        />
      </InstrumentPanel>
    </ResearchChapter>
  )
}
