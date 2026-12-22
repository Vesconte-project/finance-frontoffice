'use client'

import { useState } from 'react'
import DateSlider, { dateInForce } from '@/components/charts/DateSlider'
import EventLanes from '@/components/charts/EventLanes'
import MatchedColumns from '@/components/charts/MatchedColumns'
import SeriesChart from '@/components/charts/SeriesChart'
import SplitRows from '@/components/charts/SplitRows'
import Treemap from '@/components/charts/Treemap'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import BiggestDaysChart from '@/components/instruments/country/BiggestDaysChart'
import CompanyTable from '@/components/instruments/country/CompanyTable'
import styles from '@/components/instruments/country/Country.module.css'
import LeadBlock from '@/components/instruments/country/LeadBlock'
import OutsideCompanies from '@/components/instruments/country/OutsideCompanies'
import PastReleases from '@/components/instruments/country/PastReleases'
import RecentChanges from '@/components/instruments/country/RecentChanges'
import ReturnParts from '@/components/instruments/country/ReturnParts'
import ReturnStory from '@/components/instruments/country/ReturnStory'
import StateRows from '@/components/instruments/country/StateRows'
import ConnectedTo from '@/components/instruments/ConnectedTo'
import ChapterPair from '@/components/instruments/ChapterPair'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import MarketMap from '@/components/instruments/MarketMap'
import Related from '@/components/instruments/Related'
import TopRanked from '@/components/instruments/TopRanked'
import { FUNDAMENTALS_MEASURES as COLOURS } from '@/components/stocks/fundamentals/measures'
import ResearchChapter, { LeadStat } from '@/components/stocks/research/ResearchChapter'
import { useViewParams } from '@/hooks/useViewValue'
import { everyOption } from '@/lib/choice'
import type { CompanySet, CompanySort } from '@/lib/instruments/country'
import { formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import {
  biggestDays, companyList, countryCalendar, countryCompanies, countryOverview, countryMap, countryRanking, countryStudy, marketFrame, outsideEarners, RELEASE_MEASURES,
  releaseMoves, RETURN_PERIODS, returnDates, returnWindow, WINDOWS, windowStart, type CountrySlug, type ReleaseMeasureKey, type WindowKey,
} from '@/lib/qa/instruments/country'
import { countryFigures } from '@/lib/qa/instruments/countries'
import { MONEY_NAMES } from '@/lib/qa/instruments/reader-money'
import { countryViews } from '@/lib/qa/instruments/choices'
import { viewOptions } from '@/lib/view-params'
import { readCountryChoice } from './country-choices'

/**
 * The three tabs of a country's board. They stand where a page's reads will be: each holds
 * the reader's choices and asks the made-up country for the answer to them.
 */

const PERCENT = { kind: 'percent' } as const
const LINK = { kind: 'index' } as const
const percent = (value: number) => formatInstrumentValue(value, PERCENT)

const useChoice = (slug: CountrySlug) => readCountryChoice(slug, useViewParams())

export function CountryOverviewTab({ slug }: { slug: CountrySlug }) {
  const choice = useChoice(slug)
  const view = countryOverview(slug, choice)
  const dates = returnDates(choice.known)
  const [chosen, setChosen] = useState({ from: '', to: '' })
  const to = dates.includes(chosen.to) ? chosen.to : dates[dates.length - 1]
  const start = (key: WindowKey) => windowStart(key, choice.known)
  const from = [chosen.from, start('10Y')].find((date) => dates.includes(date) && date < to) ?? dates[dates.indexOf(to) - 1]
  const windows = WINDOWS.map(({ key }) => ({ key, from: start(key) }))
  const [by, setBy] = useState<'value' | 'profit'>('value')
  const [period, setPeriod] = useState('1Y')
  const pairs = by === 'value' ? view.sectors.byValue : view.sectors.byProfit
  const links = view.links.find((item) => item.key === period) ?? view.links[0]
  const strongest = links.rows[0]
  const widest = pairs.reduce((most, pair) => (Math.abs(pair.gap) > Math.abs(most.gap) ? pair : most))
  const story = returnWindow(slug, choice, from, to), onDates = (bought: string, sold: string) => setChosen({ from: bought, to: sold })
  // The new first chapter is being tried on Portugal; Japan keeps the one before.
  const study = slug === 'portugal' ? countryStudy(slug, choice) : null, ranking = countryRanking(slug, choice.currency), map = countryMap(slug, choice)
  return (
    <InstrumentPage
      facts={study ? undefined : view.facts}
      lead={study
        ? <InstrumentHero label="Stock market" view={study} context={`with dividends, in ${MONEY_NAMES[choice.currency]}`} defaultRange="10Y" onRange={(key) => setChosen({ from: start(key as WindowKey), to: '' })} />
        : <ReturnStory view={story} dates={dates} windows={windows} onChange={onDates} />}
      rail={study ? undefined : <ConnectedTo connections={view.connections} miniPeriod={`12 months, ${view.pricesIn}`} />}
    >
      {study ? (
        <>
          <MarketMap label="Market map" name={countryFigures(slug).name} value={map.value} currency={choice.currency} industries={map.industries} line={view.lastYear} />
          <ResearchChapter id="sources" label="Return by source">
            <ReturnParts view={story} dates={dates} onChange={onDates} />
          </ResearchChapter>
          <TopRanked label="Company rankings" rows={ranking.rows} first={ranking.first} read={(symbol) => ({ status: 'ok', company: ranking.companies[symbol] })} />
        </>
      ) : null}
      <LeadBlock lead={view.lead} />
      <ResearchChapter
        id="market-economy"
        label="Market and economy"
        actions={<ChoiceControl label="Market measure" value={by} onChange={setBy} options={[{ key: 'value', label: 'Value' }, { key: 'profit', label: 'Profit' }]} />}
        lead={<LeadStat label={widest.name} value={formatSignedInstrumentValue(widest.gap, { kind: 'points', decimals: 1 })} context={`${percent(widest.market)} of the market’s ${by}, ${percent(widest.output)} of output`} />}
      >
        <InstrumentPanel note={`Market ${formatInstrumentDate(choice.known ?? '2026-12-18')}, output ${view.sectors.year}`}>
          <MatchedColumns ariaLabel="Sectors in the market and the economy" left="Stock market" right="Economy" parts={pairs.map((pair) => ({ key: pair.key, name: pair.name, left: pair.market, right: pair.output, gap: pair.gap }))} />
        </InstrumentPanel>
      </ResearchChapter>
      {study ? null : (
        <ChapterPair>
          <ResearchChapter id="state" label="Economic indicators">
            <InstrumentPanel>
              <StateRows name={countryFigures(slug).name} rows={view.state} />
            </InstrumentPanel>
          </ResearchChapter>
          <ResearchChapter
            id="moves-with"
            label="Correlation"
            actions={<ChoiceControl label="Period" value={period} onChange={setPeriod} options={view.links.map((item) => ({ key: item.key, label: item.key }))} />}
          >
            <InstrumentPanel note="Weekly changes; 1 moves together, −1 opposite">
              <LeadStat label={strongest.name} value={formatInstrumentValue(strongest.value ?? 0, LINK)} context={`over ${links.label}`} />
              <RankedBars ariaLabel="Correlation with others" unit={LINK} signed="neutral" max={1} rows={links.rows} />
            </InstrumentPanel>
          </ResearchChapter>
        </ChapterPair>
      )}
      <ResearchChapter id="changed" label="Changes, last 90 days">
        <InstrumentPanel title={view.recent.name} meta="Close">
          <RecentChanges recent={view.recent} />
        </InstrumentPanel>
      </ResearchChapter>
      {study ? <Related label="Related countries" name={countryFigures(slug).name} line={view.lastYear} connections={view.connections} /> : null}
    </InstrumentPage>
  )
}

type EarnedSort = 'value' | 'home'

export function CountryCompaniesTab({ slug }: { slug: CountrySlug }) {
  // Nothing but the two blocks below is read beside another market.
  const { beside, ...held } = useChoice(slug), choice = { ...held, beside: null }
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
  const [outSector, setOutSector] = useState('All')
  const [set, setSet] = useState<CompanySet>('based')
  const [sector, setSector] = useState('All')
  const [order, setOrder] = useState<CompanySort>('value')
  const [whole, ...companies] = view.earned
  const sorted = sort === 'home' ? [...companies].sort((a, b) => b.shares[0] - a.shares[0]) : companies
  const outside = outsideEarners(slug, choice)
  const list = companyList(slug, choice, set, sector, order)
  // Each of these two is set beside another market by itself: the tab's main chart is not.
  const others = viewOptions(countryViews(slug).beside)
  const [weighed, setWeighed] = useState(beside ?? 'none'), [owned, setOwned] = useState(beside ?? 'none')
  const besideOf = (key: string) => (key === 'none' ? view : countryCompanies(slug, { ...choice, beside: key }))
  const { concentration } = besideOf(weighed), { owners } = besideOf(owned)
  return (
    <InstrumentPage
      lead={(
        <InstrumentPanel title="Market by company" meta={`Return ${period.period}`} note="Area: share of market value. Colour: return.">
          <Treemap ariaLabel="Market by sector and company" groups={frame.groups} smaller={frame.smaller} date={date} period={period.period} strong={period.strong} periodInTitle />
          <div className={styles.when}>
            <DateSlider dates={view.dates} date={date} onChange={setAsked} label="Date" />
            <ChoiceControl label="Period" value={years} onChange={setYears} options={RETURN_PERIODS.map((item) => ({ key: item.key as string, label: item.key }))} />
          </div>
        </InstrumentPanel>
      )}
    >
      <ResearchChapter
        id="earned"
        label="Sales by region"
        measure={COLOURS.revenue}
        actions={(
          <ChoiceRow>
            <ChoiceControl label="Order" value={sort} onChange={setSort} options={[{ key: 'value', label: 'Largest' }, { key: 'home', label: 'Domestic share' }]} />
            <ChoiceControl label="Measure" value={measure} onChange={setMeasure} options={[{ key: 'share', label: 'Share' }, { key: 'money', label: 'Money' }]} />
          </ChoiceRow>
        )}
        lead={<LeadStat label={`Sales in ${country}`} value={percent(whole.shares[0])} context={`of ${formatInstrumentValue(whole.money ?? 0, money)}`} />}
      >
        <InstrumentPanel note={`Reported sales, ${view.salesYear}`}>
          <SplitRows ariaLabel="Sales by region" itemName="Company" parts={view.regions} rows={[whole, ...sorted]} written={0} unknown={view.regions.length - 1} money={measure === 'money' ? money : undefined} />
        </InstrumentPanel>
      </ResearchChapter>
      <ResearchChapter
        id="outside"
        label="Foreign companies"
        measure={COLOURS.dividends}
        actions={<ChoiceControl listed label="Sector" value={outside.sectors.includes(outSector) ? outSector : 'All'} options={everyOption(outside.sectors)} onChange={setOutSector} />}
      >
        <InstrumentPanel note={`Reported sales, ${view.salesYear}`}>
          <OutsideCompanies country={country} rows={outside.rows} sector={outside.sectors.includes(outSector) ? outSector : undefined} currency={choice.currency} />
        </InstrumentPanel>
      </ResearchChapter>
      <ChapterPair>
        <ResearchChapter id="concentration" label="Concentration" measure={COLOURS.revenue}>
          <InstrumentPanel meta="Of the market’s value">
            <ChoiceRow><ChoiceControl label="Compare" value={weighed} onChange={setWeighed} options={others} /></ChoiceRow>
            <SeriesChart ariaLabel="Share of the largest companies" headline="level" unit={PERCENT} key={weighed} series={concentration.series} ranges={concentration.ranges} defaultRange="All" fill="none" height="16rem" />
          </InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="owners" label="Ownership" measure={COLOURS.dividends}>
          <InstrumentPanel note={`Reported holdings, ${formatInstrumentDate(owners.date)}`}>
            <ChoiceRow><ChoiceControl label="Compare" value={owned} onChange={setOwned} options={others} /></ChoiceRow>
            <LeadStat label={owners.parts[3]} value={percent(owners.rows[0].shares[3])} context="of the whole market" />
            <SplitRows ariaLabel="Owners by kind" itemName="Company" parts={owners.parts} rows={owners.rows} written={3} />
          </InstrumentPanel>
        </ResearchChapter>
      </ChapterPair>
      <ResearchChapter
        id="list"
        label="All companies"
        measure={COLOURS.revenue}
        actions={(
          <ChoiceRow>
            <ChoiceControl listed label="Sector" value={list.sectors.includes(sector) ? sector : 'All'} options={everyOption(list.sectors)} onChange={setSector} />
            <ChoiceControl label="Companies" value={set} onChange={(next) => { setSet(next); setSector('All') }} options={[{ key: 'based', label: 'Based' }, { key: 'listed', label: 'Listed' }, { key: 'earns', label: 'With sales' }]} />
          </ChoiceRow>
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
  const choice = { ...useChoice(slug), beside: null }
  const view = countryCalendar(slug, choice)
  const inMoney = view.market.returnsIn ? `, ${view.market.returnsIn}` : ''
  const [kind, setKind] = useState('All')
  const [measure, setMeasure] = useState<ReleaseMeasureKey>('stocks')
  const [years, setYears] = useState<'3' | '10'>('10')
  const [release, setRelease] = useState(view.history[0].key)
  const [span, setSpan] = useState<'3' | '10' | '26'>('26')
  const moves = releaseMoves(slug, choice, measure, years === '3' ? 3 : 10)
  const history = view.history.find((item) => item.key === release) ?? view.history[0]
  const days = biggestDays(slug, choice, span === '3' ? 3 : span === '10' ? 10 : 26)
  const unit = RELEASE_MEASURES.find((item) => item.key === measure)!.unit
  const month = new Date(Date.parse(view.today) + 30 * 86_400_000).toISOString().slice(0, 10)
  const [shown, setShown] = useState<'90 days' | '30 days'>('90 days')
  const lane = view.lanes.find((item) => item.label === kind)
  const top = moves.rows[0]
  return (
    <InstrumentPage
      lead={(
        <InstrumentPanel title="Events" actions={(
          <ChoiceRow>
            <div className={styles.wideOnly}><ChoiceControl label="Days shown" value={shown} onChange={setShown} options={[{ key: '90 days', label: '90 days' }, { key: '30 days', label: '30 days' }]} /></div>
            <ChoiceControl listed label="Type" value={lane?.label ?? 'All'} options={everyOption(view.lanes.map((item) => item.label))} onChange={setKind} />
          </ChoiceRow>
        )}>
          <EventLanes ariaLabel="Dated events" lanes={lane ? [lane] : view.lanes} events={lane ? view.events.filter((event) => event.lane === lane.key) : view.events} from={view.from} to={view.to} today={view.today} span={shown} spans={[{ key: '90 days', from: view.from, to: view.to }, { key: '30 days', from: view.today, to: month }]} />
        </InstrumentPanel>
      )}
    >
      <ChapterPair>
        <ResearchChapter id="moves" label="Release-day moves" measure={COLOURS.revenue}>
          <InstrumentPanel note={`Middle change at the close, up or down${measure === 'stocks' ? inMoney : ''}`}>
            <ChoiceRow>
              <ChoiceControl label="Measure" value={measure} onChange={setMeasure} options={RELEASE_MEASURES} />
              <ChoiceControl label="Period" value={years} onChange={setYears} options={[{ key: '3', label: '3Y' }, { key: '10', label: '10Y' }]} />
            </ChoiceRow>
            <LeadStat label={top.name} value={formatInstrumentValue(top.value ?? 0, unit)} context="typical change that day" />
            <RankedBars ariaLabel="Typical change on release days" unit={unit} rows={moves.rows} reference={{ value: moves.ordinary, label: 'Ordinary day' }} />
          </InstrumentPanel>
        </ResearchChapter>
        <ResearchChapter id="past" label="Expected and published" measure={COLOURS.dividends}>
          <InstrumentPanel note={`${view.market.name}, close to close${inMoney}`}>
            <ChoiceRow>
              <ChoiceControl listed label="Release" options={view.history} value={history.key} onChange={setRelease} />
            </ChoiceRow>
            <PastReleases key={history.key} history={history} market={view.market.name} />
          </InstrumentPanel>
        </ResearchChapter>
      </ChapterPair>
      <ResearchChapter
        id="days"
        label="Largest daily moves"
        measure={COLOURS.revenue}
        actions={<ChoiceControl label="Period" value={span} onChange={setSpan} options={[{ key: '3', label: '3Y' }, { key: '10', label: '10Y' }, { key: '26', label: 'All' }]} />}
      >
        <InstrumentPanel title={view.market.name} meta="Published that day" note={view.market.returnsIn ? `Changes ${view.market.returnsIn}` : undefined}>
          <BiggestDaysChart days={days} unit={view.market.unit} />
        </InstrumentPanel>
      </ResearchChapter>
    </InstrumentPage>
  )
}
