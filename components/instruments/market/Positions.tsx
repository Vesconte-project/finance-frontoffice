'use client'

import { useState } from 'react'
import DotRows from '@/components/charts/DotRows'
import SeriesChart from '@/components/charts/SeriesChart'
import Answered from '@/components/instruments/Answered'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import PanelPair from '@/components/instruments/PanelPair'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import type { Answer } from '@/lib/instruments/answer'
import { formatInstrumentDate, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { Holder, Positions as Data } from '@/lib/instruments/positions'
import styles from './Positions.module.css'

const TITLE = 'Futures positions', SHARE = { kind: 'percent' } as const
const contracts = (count: number) => count.toLocaleString('en-US')

/**
 * Who holds which side of the futures of an instrument of any kind, by type of holder, each beside its own usual range.
 * `long` says what a long position gains from, which is not plain of a currency or a bond. No side is a colour: neither
 * is good news. The market is named above the rows: a page can be of another grade than the one it counts. An instrument whose futures nobody reports on has no such chapter.
 *
 * Usage: `<PositionsChapter {...at} long={longWords('commodity', id, name)} positions={positionsOf(id)} />`
 */
export function PositionsChapter({ name, page, first, long, positions }: { name: string; page: string; first: Promise<Answer<unknown>>; long: string; positions: Promise<Answer<Data | null>> }) {
  return (
    <Answered answer={positions} name={TITLE} ticker={name} page={page} first={first} limit="instrument" minHeight="30rem" around={(inside) => <ResearchChapter id="positions" label={TITLE}>{inside}</ResearchChapter>}>
      {(data) => (data ? <ResearchChapter id="positions" label={TITLE}><Positions data={data} long={long} /></ResearchChapter> : null)}
    </Answered>
  )
}

function Positions({ data: { title, open, date, released, years, holders }, long }: { data: Data; long: string }) {
  const [chosen, choose] = useState(holders[0].key), shown = holders.find(({ key }) => key === chosen) ?? holders[0]
  const usual = years && `Usual range, ${years}`, counted = formatInstrumentDate(date)
  return (
    <PanelPair inside>
      <InstrumentPanel title="Net position by holder" meta={`${title}: long less short, share of open contracts`} note={`${contracts(open)} contracts open. Counted ${counted}${released ? `, public ${formatInstrumentDate(released)}` : ''}.`}>
        <p className={styles.long}>{long}</p>
        <DotRows
          ariaLabel="Net position by holder" unit={SHARE} signed zero rowName="Holder"
          legend={[{ look: 'measureDot', label: counted }, ...(usual ? [{ look: 'band' as const, label: usual }] : [])]}
          rows={holders.map((holder) => ({
            key: holder.key, label: holder.name, basis: holder.who, end: formatSignedInstrumentValue(holder.share, SHARE), marks: [{ key: 'now', label: counted, value: holder.share, look: 'measureDot' }],
            ...(holder.usual && usual ? { span: { ...holder.usual, label: usual } } : {}),
          }))}
        />
      </InstrumentPanel>
      <InstrumentPanel title="Net position over time">
        <ChoiceRow><ChoiceControl label="Holder" listed options={holders.map(({ key, name }) => ({ key, label: name }))} value={shown.key} onChange={choose} analyticsId="positions_holder" /></ChoiceRow>
        <Sides holder={shown} />
        <SeriesChart
          key={shown.key} ariaLabel={`${shown.name}, long less short in percent of open contracts`} headline="level" unit={SHARE} series={[{ key: shown.key, label: shown.name, points: shown.points }]} ranges={shown.ranges} defaultRange="5Y" gaps={shown.gaps}
          fill="none" reference={{ value: 0, label: 'As many long as short' }} {...(shown.usual && usual ? { band: { ...shown.usual, label: usual } } : {})}
        />
      </InstrumentPanel>
    </PanelPair>
  )
}

function Sides({ holder: { long, short, week, standing } }: { holder: Holder }) {
  return (
    <dl className={styles.sides} aria-live="polite">
      <div><dt>Long</dt><dd>{contracts(long)}</dd></div>
      <div><dt>Short</dt><dd>{contracts(short)}</dd></div>
      {week ? <div><dt>Since {formatInstrumentDate(week.from)}</dt><dd>{week.net === 0 ? 'No change' : `${contracts(Math.abs(week.net))} toward ${week.net > 0 ? 'long' : 'short'}`}</dd></div> : null}
      {standing ? <p>{standing}</p> : null}
    </dl>
  )
}
