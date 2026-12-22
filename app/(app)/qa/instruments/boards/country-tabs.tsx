'use client'

import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'next/navigation'
import DateSlider, { dateInForce } from '@/components/charts/DateSlider'
import EventLanes from '@/components/charts/EventLanes'
import MatchedColumns from '@/components/charts/MatchedColumns'
import SeriesChart from '@/components/charts/SeriesChart'
import SplitRows from '@/components/charts/SplitRows'
import Treemap from '@/components/charts/Treemap'
import BiggestDaysChart from '@/components/instruments/country/BiggestDaysChart'
import CompanyTable from '@/components/instruments/country/CompanyTable'
import styles from '@/components/instruments/country/Country.module.css'
import PastReleases from '@/components/instruments/country/PastReleases'
import RecentChanges from '@/components/instruments/country/RecentChanges'
import ReturnStory from '@/components/instruments/country/ReturnStory'
import StateRows from '@/components/instruments/country/StateRows'
import ConnectedTo from '@/components/instruments/ConnectedTo'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import { FUNDAMENTALS_MEASURES as COLOURS } from '@/components/stocks/fundamentals/measures'
import ResearchChapter, { LeadStat } from '@/components/stocks/research/ResearchChapter'
import FilterChip from '@/components/ui/FilterChip'
import SegmentedControl from '@/components/ui/SegmentedControl'
import Select from '@/components/ui/Select'
import type { CompanySet, CompanySort } from '@/lib/instruments/country'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import {
  biggestDays, companyList, countryCalendar, countryCompanies, countryOverview, DEFAULT_BOUGHT, marketFrame, outsideEarners, RELEASE_MEASURES,
  releaseMoves, RETURN_PERIODS, returnDates, returnWindow, type CountrySlug, type ReleaseMeasureKey,
} from '@/lib/qa/instruments/country'
import { countryFigures } from '@/lib/qa/instruments/countries'
import { readCountryChoice } from './country-choices'

/**
 * The three tabs of a country's board. They stand where a page's reads will be: each holds
 * the reader's choices and asks the made-up country for the answer to them.
 */

const PERCENT = { kind: 'percent' } as const
const LINK = { kind: 'index' } as const
const percent = (value: number) => formatInstrumentValue(value, PERCENT)

const useChoice = (slug: CountrySlug) => readCountryChoice(slug, useSearchParams())

function Pick({ label, value, options, onChange }: { label: string; value: string; options: readonly string[]; onChange: (value: string) => void }) {
  return (
    <label className={styles.pick}>
      {label}
      <Select value={value} onChange={(event) => onChange(event.target.value)}>
        {['All', ...options].map((option) => <option key={option}>{option}</option>)}
      </Select>
    </label>
  )
}

function Segments<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { key: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <SegmentedControl
      ariaLabel={label}
      options={options.map((option) => option.key)}
      optionDetails={Object.fromEntries(options.map((option) => [option.key, { label: option.label }])) as Record<T, { label: string }>}
      value={value}
      onChange={onChange}
    />
  )
}
const Pair = ({ children }: { children: ReactNode }) => <div className={styles.pair}>{children}</div>

export function CountryOverviewTab({ slug }: { slug: CountrySlug }) {
  const choice = useChoice(slug)
  const view = countryOverview(slug, choice)
  const dates = returnDates(choice.known)
  const [chosen, setChosen] = useState({ from: DEFAULT_BOUGHT, to: '' })
  const to = dates.includes(chosen.to) ? chosen.to : dates[dates.length - 1]
  const from = dates.includes(chosen.from) && chosen.from < to ? chosen.from : dates[dates.indexOf(to) - 1]
  const [by, setBy] = useState<'value' | 'profit'>('value')
  const [period, setPeriod] = useState('1Y')
  const pairs = by === 'value' ? view.sectors.byValue : view.sectors.byProfit
  const links = view.links.find((item) => item.key === period) ?? view.links[0]
  const strongest = links.rows[0]
  const highest = pairs[0]
  return (
    <InstrumentPage
      facts={view.facts}
      lead={<ReturnStory view={returnWindow(slug, choice, from, to)} dates={dates} onChange={(start, end) => setChosen({ from: start, to: end })} />}
      rail={<ConnectedTo connections={view.connections} miniPeriod="12 months" />}
    >
      <ResearchChapter
        id="market-economy"
        label="Market and economy"
        measure={COLOURS.revenue}
        actions={<Segments label="Market measured by" value={by} onChange={setBy} options={[{ key: 'value', label: 'Value' }, { key: 'profit', label: 'Profit' }]} />}
        lead={<LeadStat label={highest.name} value={percent(highest.market)} context={`of the market’s ${by}, ${percent(highest.output)} of output`} />}
      >
        <InstrumentPanel note={`Market ${formatInstrumentDate(choice.known ?? '2026-12-18')}, output ${view.sectors.year}`}>
          <MatchedColumns ariaLabel="Sectors in the market and the economy" left="Stock market" right="Economy" parts={pairs.map((pair) => ({ key: pair.key, name: pair.name, left: pair.market, right: pair.output, gap: pair.gap }))} />
        </InstrumentPanel>
      </ResearchChapter>
      <Pair>
        <ResearchChapter id="state" label="State of the country" measure={COLOURS.dividends}>
          <InstrumentPanel>
            <StateRows name={countryFigures(slug).name} rows={view.state} />
          </InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter
          id="moves-with"
          label="Moves with"
          measure={COLOURS.revenue}
          actions={<Segments label="Period" value={period} onChange={setPeriod} options={view.links.map((item) => ({ key: item.key, label: item.key }))} />}
        >
          <InstrumentPanel note="Weekly changes; 1 moves together, −1 opposite">
            <LeadStat label={strongest.name} value={formatInstrumentValue(strongest.value ?? 0, LINK)} context={`over ${links.label}`} />
            <RankedBars ariaLabel="Link with others" unit={LINK} signed="neutral" max={1} rows={links.rows} miniDomain={[-1, 1]} miniLabel="1-year link, through 5 years" />
          </InstrumentPanel>
        </ResearchChapter>
      </Pair>
      <ResearchChapter id="changed" label="Changed in 90 days" measure={COLOURS.revenue}>
        <InstrumentPanel title={view.recent.name} meta="Close">
          <RecentChanges recent={view.recent} />
        </InstrumentPanel>
      </ResearchChapter>
    </InstrumentPage>
  )
}

type EarnedSort = 'value' | 'home'

export function CountryCompaniesTab({ slug }: { slug: CountrySlug }) {
  const choice = useChoice(slug)
  const view = countryCompanies(slug, choice)
  const country = countryFigures(slug).name
  const money = { kind: 'money-compact', currency: choice.currency } as const
  const [asked, setAsked] = useState('')
  const date = dateInForce(view.dates, asked || view.dates[view.dates.length - 1]) ?? view.dates[view.dates.length - 1]
  const [years, setYears] = useState<string>('1Y')
  const period = RETURN_PERIODS.find((item) => item.key === years) ?? RETURN_PERIODS[0]
  const frame = marketFrame(slug, choice.currency, date, years)
  const [sort, setSort] = useState<EarnedSort>('value')
  const [measure, setMeasure] = useState<'share' | 'money'>('share')
  const [all, setAll] = useState(false)
  const [outSector, setOutSector] = useState('All')
  const [outBy, setOutBy] = useState<'share' | 'money'>('share')
  const [set, setSet] = useState<CompanySet>('based')
  const [sector, setSector] = useState('All')
  const [order, setOrder] = useState<CompanySort>('value')
  const [whole, ...companies] = view.earned
  const sorted = sort === 'home' ? [...companies].sort((a, b) => b.shares[0] - a.shares[0]) : companies
  const outside = outsideEarners(slug, choice, outSector, outBy)
  const list = companyList(slug, choice, set, sector, order)
  const ten = view.concentration.series[0].points
  return (
    <InstrumentPage
      lead={(
        <InstrumentPanel
          title="The market by company"
          meta="Share of market value"
          actions={<Segments label="Return over" value={years} onChange={setYears} options={RETURN_PERIODS.map((item) => ({ key: item.key as string, label: item.key }))} />}
        >
          <Treemap ariaLabel="Market by sector and company" groups={frame.groups} date={date} period={period.period} strong={period.years === 1 ? 20 : 100} />
          <DateSlider dates={view.dates} date={date} onChange={setAsked} label="Market on" />
        </InstrumentPanel>
      )}
    >
      <ResearchChapter
        id="earned"
        label="Where they earn"
        measure={COLOURS.revenue}
        actions={(
          <div className={styles.controls}>
            <Segments label="Order" value={sort} onChange={setSort} options={[{ key: 'value', label: 'Largest' }, { key: 'home', label: 'Most at home' }]} />
            <Segments label="Measure" value={measure} onChange={setMeasure} options={[{ key: 'share', label: 'Share' }, { key: 'money', label: 'Money' }]} />
          </div>
        )}
        lead={<LeadStat label={`Sales in ${country}`} value={percent(whole.shares[0])} context={`of ${formatInstrumentValue(whole.money ?? 0, money)}`} />}
      >
        <InstrumentPanel note={`Reported sales, ${view.salesYear}`}>
          <SplitRows ariaLabel="Sales by region" itemName="Company" parts={view.regions} rows={[whole, ...(all ? sorted : sorted.slice(0, 10))]} written={0} unknown={view.regions.length - 1} money={measure === 'money' ? money : undefined} />
          <button type="button" className={styles.more} aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show 10' : `Show all ${sorted.length}`}</button>
        </InstrumentPanel>
      </ResearchChapter>
      <ResearchChapter
        id="outside"
        label="Foreign companies here"
        measure={COLOURS.dividends}
        actions={(
          <div className={styles.controls}>
            <Pick label="Sector" value={outside.sectors.includes(outSector) ? outSector : 'All'} options={outside.sectors} onChange={setOutSector} />
            <Segments label="Measure" value={outBy} onChange={setOutBy} options={[{ key: 'share', label: 'Share' }, { key: 'money', label: 'Money' }]} />
          </div>
        )}
      >
        <InstrumentPanel title={outBy === 'share' ? `Share of sales in ${country}` : `Sales in ${country}`} note={`Reported sales, ${view.salesYear}`}>
          <RankedBars ariaLabel={`Sales in ${country}`} unit={outBy === 'share' ? PERCENT : money} rows={outside.rows} />
        </InstrumentPanel>
      </ResearchChapter>
      <Pair>
        <ResearchChapter id="concentration" label="Weight of the largest" measure={COLOURS.revenue}>
          <InstrumentPanel>
            <LeadStat label="Top 10 companies" value={percent(ten[ten.length - 1].value)} context="of the market’s value" />
            <SeriesChart ariaLabel="Share of the largest companies" unit={PERCENT} series={view.concentration.series} ranges={view.concentration.ranges} defaultRange="All" fill="none" height="16rem" />
          </InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="owners" label="Who owns them" measure={COLOURS.dividends}>
          <InstrumentPanel note={`Reported holdings, ${formatInstrumentDate(view.owners.date)}`}>
            <LeadStat label={view.owners.parts[3]} value={percent(view.owners.rows[0].shares[3])} context="of the whole market" />
            <SplitRows ariaLabel="Owners by kind" itemName="Company" parts={view.owners.parts} rows={view.owners.rows} written={3} />
          </InstrumentPanel>
        </ResearchChapter>
      </Pair>
      <ResearchChapter
        id="list"
        label="All companies"
        measure={COLOURS.revenue}
        actions={(
          <div className={styles.controls}>
            <Pick label="Sector" value={list.sectors.includes(sector) ? sector : 'All'} options={list.sectors} onChange={setSector} />
            <Segments label="Companies" value={set} onChange={(next) => { setSet(next); setSector('All') }} options={[{ key: 'based', label: 'Based here' }, { key: 'listed', label: 'Listed here' }, { key: 'earns', label: 'Earns here' }]} />
          </div>
        )}
      >
        <InstrumentPanel>
          <CompanyTable list={list} sort={order} onSort={setOrder} currency={choice.currency} country={country} showBased={set !== 'based'} />
        </InstrumentPanel>
      </ResearchChapter>
    </InstrumentPage>
  )
}

export function CountryCalendarTab({ slug }: { slug: CountrySlug }) {
  const choice = useChoice(slug)
  const view = countryCalendar(slug, choice)
  const [off, setOff] = useState<readonly string[]>([])
  const [measure, setMeasure] = useState<ReleaseMeasureKey>('stocks')
  const [years, setYears] = useState<'3' | '10'>('10')
  const [release, setRelease] = useState(view.history[0].key)
  const [span, setSpan] = useState<'3' | '10' | '26'>('26')
  const moves = releaseMoves(slug, choice, measure, years === '3' ? 3 : 10)
  const history = view.history.find((item) => item.key === release) ?? view.history[0]
  const days = biggestDays(slug, choice, span === '3' ? 3 : span === '10' ? 10 : 26)
  const unit = RELEASE_MEASURES.find((item) => item.key === measure)!.unit
  const week = new Date(Date.parse(view.today) + 13 * 86_400_000).toISOString().slice(0, 10)
  const lanes = view.lanes.filter((lane) => !off.includes(lane.key))
  const top = moves.rows[0]
  return (
    <InstrumentPage
      lead={(
        <InstrumentPanel title="Next 90 days">
          <div className={styles.controls} role="group" aria-label="Kinds of event">
            {view.lanes.map((lane) => (
              <FilterChip key={lane.key} label={lane.label} active={!off.includes(lane.key)} className={styles.chip} onClick={() => setOff(off.includes(lane.key) ? off.filter((key) => key !== lane.key) : off.length === view.lanes.length - 1 ? [] : [...off, lane.key])} />
            ))}
          </div>
          <EventLanes ariaLabel="Dated events" lanes={lanes} events={view.events.filter((event) => !off.includes(event.lane))} from={view.from} to={view.to} today={view.today} spans={[{ key: '90 days', from: view.from, to: view.to }, { key: '2 weeks', from: view.today, to: week }]} />
        </InstrumentPanel>
      )}
    >
      <Pair>
        <ResearchChapter id="moves" label="What moves this market" measure={COLOURS.revenue}>
          <InstrumentPanel note="Middle change at the close, up or down">
            <div className={styles.controls}>
              <Segments label="Measure" value={measure} onChange={setMeasure} options={RELEASE_MEASURES} />
              <Segments label="Period" value={years} onChange={setYears} options={[{ key: '3', label: '3Y' }, { key: '10', label: '10Y' }]} />
            </div>
            <LeadStat label={top.name} value={formatInstrumentValue(top.value ?? 0, unit)} context="typical change that day" />
            <RankedBars ariaLabel="Typical change on release days" unit={unit} rows={moves.rows} reference={{ value: moves.ordinary, label: 'Ordinary day' }} />
          </InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="past" label="Expected and published" measure={COLOURS.dividends}>
          <InstrumentPanel note={`${view.market.name}, close to close`}>
            <div className={styles.controls}>
              <label className={styles.pick}>
                Release
                <Select value={history.key} onChange={(event) => setRelease(event.target.value)}>
                  {view.history.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
                </Select>
              </label>
            </div>
            <PastReleases key={history.key} history={history} market={view.market.name} />
          </InstrumentPanel>
        </ResearchChapter>
      </Pair>
      <ResearchChapter
        id="days"
        label="Largest days"
        measure={COLOURS.revenue}
        actions={<Segments label="Period" value={span} onChange={setSpan} options={[{ key: '3', label: '3Y' }, { key: '10', label: '10Y' }, { key: '26', label: 'All' }]} />}
      >
        <InstrumentPanel title={view.market.name} meta="Published that day">
          <BiggestDaysChart days={days} unit={view.market.unit} />
        </InstrumentPanel>
      </ResearchChapter>
    </InstrumentPage>
  )
}
