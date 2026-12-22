'use client'

import { useState, type ReactNode } from 'react'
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
const unitOf = (asset: MovedAsset): InstrumentUnit => (asset.unit === 'points' ? { kind: 'points', decimals: 2 } : PERCENT)

/** What the number has meant for bonds, currencies, sectors and companies. */
export default function IndicatorMarkets({ markets, assets, mentions, climates, knownChoice }: {
  markets: Choices<Markets>
  assets: readonly MovedAsset[]
  mentions: IndicatorMentions
  climates: { limits: { low: number; high: number }; rows: Choices<Choices<readonly ClimateRow[]>> }
  knownChoice: ViewChoice
}) {
  const known = useViewValue(knownChoice)
  const data = markets[known]
  const [key, setKey] = useState(assets[0].key)
  const asset = assets.find((item) => item.key === key)!
  const pick = <ChoiceControl listed label="Asset" options={assets.map((item) => ({ key: item.key, label: item.name }))} value={key} onChange={setKey} />
  return (
    <InstrumentPage lead={<SameDay data={data} asset={asset} pick={pick} />}>
      <PanelPair>
        <Weeks data={data} asset={asset} pick={pick} />
        <Sectors data={data} />
      </PanelPair>
      <Companies data={data} />
      <Mentions data={mentions} until={known === 'today' ? null : known.slice(0, 4)} />
      <Climates rows={climates.rows[known]} limits={climates.limits} />
    </InstrumentPage>
  )
}

function SameDay({ data, asset, pick }: { data: Markets; asset: MovedAsset; pick: ReactNode }) {
  const [years, setYears] = useState<'5' | '10'>('10')
  const { dots, fit } = data.assets[asset.key].sameDay[years]
  const last = dots[dots.length - 1]
  return (
    <InstrumentPanel title="Same day" meta="From the close before to that day's close">
      <ScatterPath
        ariaLabel={`${asset.name} on release days`}
        itemName="Release"
        x={{ label: 'Surprise, in usual sizes', unit: TIMES, signed: true }}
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

function Weeks({ data, asset, pick }: { data: Markets; asset: MovedAsset; pick: ReactNode }) {
  const [side, setSide] = useState<'both' | 'above' | 'below'>('both')
  const { after, middle } = data.assets[asset.key]
  const middles = (['above', 'below'] as const).filter((name) => side === 'both' || side === name).map((name): OverlayLine => ({ key: name, label: `Middle, ${name} expected`, group: name === 'above' ? 0 : 1, middle: true, path: middle[name].map((value, step) => ({ step, value })) }))
  const shown = after.filter((item) => side === 'both' || item.side === side)
  return (
    <InstrumentPanel title="The weeks after" meta={`${asset.name}, last ${after.length} releases`}>
      <dl className={styles.figures}>
        {(['above', 'below'] as const).filter((name) => side === 'both' || side === name).map((name) => (
          <div key={name}><dt>Middle after 20 days, {name}</dt><dd>{formatSignedInstrumentValue(middle[name][20], unitOf(asset))}</dd></div>
        ))}
      </dl>
      <OverlayChart
        ariaLabel={`${asset.name} after a release`}
        unit={unitOf(asset)}
        stepName="trading day"
        startLabel="release"
        groups={['Above expected', 'Below expected']}
        toned
        lines={[...shown.map((item): OverlayLine => ({ key: item.period, label: formatInstrumentDate(item.period), group: item.side === 'above' ? 0 : 1, path: item.days.map((value, step) => ({ step, value })) })), ...middles]}
      />
      <ChoiceRow>
        {pick}
        <ChoiceControl label="Side" options={[{ key: 'both', label: 'Both' }, { key: 'above', label: 'Above' }, { key: 'below', label: 'Below' }]} value={side} onChange={setSide} />
      </ChoiceRow>
    </InstrumentPanel>
  )
}

function Sectors({ data }: { data: Markets }) {
  const [days, setDays] = useState<'1' | '5' | '20'>('1')
  return (
    <InstrumentPanel title="Sector by sector" meta="Average move" measure={FUNDAMENTALS_MEASURES.dividends}>
      <DotRows
        ariaLabel="Average move by sector"
        unit={PERCENT}
        signed
        zero
        joined
        rowName="Sector"
        legend={[{ look: 'measureDot', label: 'Above expected' }, { look: 'ring', label: 'Below expected' }]}
        rows={data.sectors[days].map((sector) => ({
          key: sector.key, label: sector.name, basis: `${sector.releases} releases`,
          marks: sector.above === null || sector.below === null ? [] : [
            { key: 'below', label: 'Below expected', value: sector.below, look: 'ring' as const },
            { key: 'above', label: 'Above expected', value: sector.above, look: 'measureDot' as const },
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
  const most = Math.max(...[...lists.rose, ...lists.fell].map((row) => Math.abs(row.value ?? 0)))
  return (
    <ResearchChapter
      id="companies"
      label="Companies that moved most"
      measure={FUNDAMENTALS_MEASURES.revenue}
      actions={(
        <>
          <ChoiceControl listed label="Sector" options={SECTORS} value={sector} onChange={setSector} />
          <ChoiceControl label="Size" options={[{ key: 'any', label: 'Any size' }, { key: 'large', label: 'Large' }]} value={size} onChange={setSize} />
        </>
      )}
    >
      <PanelPair inside>
        {lists.rose.length ? <InstrumentPanel title="Rose" meta="Average on releases above expected"><RankedBars ariaLabel="Companies that rose" unit={PERCENT} signed="price" max={most} rows={lists.rose} /></InstrumentPanel> : null}
        {lists.fell.length ? <InstrumentPanel title="Fell" meta="Average on releases above expected"><RankedBars ariaLabel="Companies that fell" unit={PERCENT} signed="price" min={-most} rows={lists.fell} /></InstrumentPanel> : null}
      </PanelPair>
    </ResearchChapter>
  )
}

function Mentions({ data, until }: { data: IndicatorMentions; until: string | null }) {
  const [phrase, setPhrase] = useState(Object.keys(data.phrases)[0])
  const { rows } = data.phrases[phrase]
  const [sector, setSector] = useState(rows[0].key)
  const shown = data.years.flatMap((year, index) => (until === null || year.key < until ? [index] : []))
  const passages = until === null ? data.passages[phrase][sector] : []
  return (
    <ResearchChapter
      id="mentions"
      label="Who names it"
      measure={FUNDAMENTALS_MEASURES.dividends}
      actions={<ChoiceControl label="Phrase" options={Object.entries(data.phrases).map(([value, item]) => ({ key: value, label: item.label }))} value={phrase} onChange={setPhrase} />}
    >
      <PanelPair wide={passages.length ? 'first' : undefined} inside>
        <InstrumentPanel title="Share of companies" meta="In their reports, each year">
          <HeatStrip
            ariaLabel="Share of companies naming it"
            columns={shown.map((index) => data.years[index])}
            rows={rows.map((row) => ({ ...row, cells: shown.map((index) => row.cells[index]) }))}
            scale={{ kind: 'amount', unit: { kind: 'percent', decimals: 0 }, min: 0, max: 80 }}
            valueLabel="Companies naming it"
          />
        </InstrumentPanel>
        {passages.length ? (
          <InstrumentPanel title="In their words" actions={<ChoiceControl listed label="Sector" options={rows.map((row) => ({ key: row.key, label: row.label }))} value={sector} onChange={setSector} />}>
            <ul className={styles.passages}>
              {passages.map((passage) => (
                <li key={passage.key}>
                  <Link prefetch={false} href={passage.href} className={styles.passageName}>{passage.company}</Link>
                  <p>“{passage.words}”</p>
                  <small>{passage.filing}, {formatInstrumentDate(passage.date)}</small>
                </li>
              ))}
            </ul>
          </InstrumentPanel>
        ) : null}
      </PanelPair>
    </ResearchChapter>
  )
}

function Climates({ rows, limits }: { rows: Choices<readonly ClimateRow[]>; limits: { low: number; high: number } }) {
  const [way, setWay] = useState<'all' | 'rising' | 'falling'>('all')
  const names = { low: `Below ${formatInstrumentValue(limits.low, PERCENT)}`, middle: 'Between', high: `Above ${formatInstrumentValue(limits.high, PERCENT)}` }
  return (
    <ResearchChapter
      id="climates"
      label="After low and high"
      measure={FUNDAMENTALS_MEASURES.cash}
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
          endName="Middle"
          legend={[{ look: 'dot', label: 'One episode' }, { look: 'tick', label: 'Middle' }]}
          rows={rows[way].map((row) => ({
            key: `${row.asset}-${row.level}`, group: row.asset, label: names[row.level],
            marks: [
              ...row.episodes.map((episode) => ({ key: episode.from, label: `From ${formatInstrumentDate(episode.from)}`, value: episode.value, look: 'dot' as const, note: `to ${formatInstrumentDate(episode.to)}` })),
              ...(row.episodes.length ? [{ key: 'middle', label: 'Middle', value: row.middle, look: 'tick' as const }] : []),
            ],
            end: row.episodes.length ? formatSignedInstrumentValue(row.middle, PERCENT) : undefined,
            missing: row.episodes.length ? undefined : 'No episodes',
          }))}
        />
      </InstrumentPanel>
    </ResearchChapter>
  )
}
