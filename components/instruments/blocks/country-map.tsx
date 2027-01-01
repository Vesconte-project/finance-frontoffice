'use client'

import { use, type ReactNode } from 'react'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MarketMap from '@/components/instruments/MarketMap'
import ResearchChapter, { ChapterCard } from '@/components/stocks/research/ResearchChapter'
import BeingBuilt from '@/components/ui/BeingBuilt'
import MissingValue from '@/components/ui/MissingValue'
import { FIGURE_WORDS } from '@/lib/companies/figures'
import type { Answer } from '@/lib/instruments/answer'
import type { CountryLatest, FigureKey } from '@/lib/instruments/countries'
import { countryMap, daysWords, lackingOf, lackingWords, leftWords, whyNone, type CompanyFigure, type CountryCompanies, type MapRow } from '@/lib/instruments/country-companies'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { moneyWords } from '@/lib/instruments/money-words'
import styles from './CountryCompanies.module.css'
import { type At, type Place, PERCENT, times, many, TooFew, Block } from '@/components/instruments/blocks/company-block'

/** The market as a land, with each industry's part beside it. */
export function MarketMapChapter(at: Place<CountryCompanies<MapRow>>) {
  const label = 'Market map', chapter = (inside: ReactNode) => <ResearchChapter id="market-map" label={label}>{inside}</ResearchChapter>
  return (
    <Block {...at} title={label} room="map" around={chapter}>
      {(came) => {
        const map = countryMap(came), { value, on } = came, lacking = lackingWords(value.without, ' more')
        return map
          ? <MarketMap label={label} name={at.name} value={map.value} currency={came.list.currency} industries={map.industries} about={[`In ${moneyWords(came.list.currency)}${on ? `, ${daysWords(on)}` : ''}.`, lacking && `${lacking}.`, leftWords(came.list, ['change'])].filter(Boolean).join(' ')} />
          : chapter(<InstrumentPanel><TooFew of={label} came={came} /></InstrumentPanel>)
      }}
    </Block>
  )
}

/** What a reader studies a market by, beside what its economy says: `latest`. */
const OF_ECONOMY: readonly FigureKey[] = ['inflation', 'policy_rate']

/**
 * The readings of the market that are not its chart's. With `card`, the place of their card, they are the whole card; without
 * it they stand under those of the chart.
 */
export function CompanyReadings({ latest, says, card, ...at }: At<CountryCompanies<MapRow>> & { latest: Promise<Answer<CountryLatest>>; /** What the place says until there are some. */ says: string; card?: ReactNode }) {
  const title = 'Key readings', whole = card !== undefined
  return (
    <Block {...at} title={title} room={whole ? 'card' : 'readings'} waiting={whole ? card : <BeingBuilt>{says}</BeingBuilt>} around={(inside) => (whole ? <ChapterCard title={title}>{inside}</ChapterCard> : inside)}>
      {(came) => { const rows = <ReadingRows came={came} latest={latest} />; return whole ? <ChapterCard title={title}>{rows}</ChapterCard> : rows }}
    </Block>
  )
}
function ReadingRows({ came, latest }: { came: CountryCompanies<MapRow>; latest: Promise<Answer<CountryLatest>> }) {
  const economy = use(latest), of = (figure: CompanyFigure) => `${many(figure.of)} companies${lackingOf(figure) ? `, ${many(lackingOf(figure))} without the figure` : ''}`
  const figures = [{ key: 'priceToEarnings', figure: came.priceToProfit, write: times }, { key: 'dividendYield', figure: came.dividendYield, write: (value: number) => formatInstrumentValue(value, PERCENT) }] as const
  return (
    <ul className={styles.readings} aria-label="Market readings">
      {figures.map(({ key, figure, write }) => (
        <li key={key}>
          <strong>{FIGURE_WORDS[key].name}</strong>
          <span>{figure.value === null ? <MissingValue variant="label" subject={FIGURE_WORDS[key].name} reason={whyNone(figure, came.companies)} /> : write(figure.value)}</span>
          {figure.missing === 'few_companies' ? null : <small>{of(figure)}{'high' in figure && figure.high !== null && figure.value !== null && figure.value > figure.high && figure.losses ? `. ${many(figure.losses)} lost money, which makes it this high.` : ''}</small>}
        </li>
      ))}
      {economy.state === 'ready' ? economy.data.rows.filter(({ key }) => OF_ECONOMY.includes(key)).map(({ key, label, value, unit, of: period }) => (
        <li key={key}><strong>{label}</strong><span>{formatInstrumentValue(value, unit)}</span><small><time>{formatInstrumentDate(period)}</time></small></li>
      )) : null}
    </ul>
  )
}
