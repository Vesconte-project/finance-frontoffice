import CostCurve from '@/components/charts/CostCurve'
import DotRows from '@/components/charts/DotRows'
import EventLanes from '@/components/charts/EventLanes'
import FallsChart from '@/components/charts/FallsChart'
import HeatStrip from '@/components/charts/HeatStrip'
import MarginPanels from '@/components/charts/MarginPanels'
import Columns from '@/components/charts/Columns'
import PlaceMap from '@/components/charts/PlaceMap'
import PriceLanes from '@/components/charts/PriceLanes'
import ScatterPath from '@/components/charts/ScatterPath'
import SeriesChart from '@/components/charts/SeriesChart'
import AlignedCharts from '@/components/instruments/AlignedCharts'
import ChapterPair from '@/components/instruments/ChapterPair'
import ConnectedTo from '@/components/instruments/ConnectedTo'
import ExposureLedger from '@/components/instruments/ExposureLedger'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import ForecastMisses from '@/components/instruments/market/ForecastMisses'
import market from '@/components/instruments/market/Market.module.css'
import RegionBars from '@/components/instruments/market/RegionBars'
import PanelPair from '@/components/instruments/PanelPair'
import RankedBars from '@/components/instruments/RankedBars'
import SwitchPanel, { type PanelChoice } from '@/components/instruments/SwitchPanel'
import { FUNDAMENTALS_MEASURES as MEASURES } from '@/components/stocks/fundamentals/measures'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import type { Balance, ForecastEditions, Producers } from '@/lib/instruments/commodity'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import { FUND_NAMES } from '@/lib/qa/instruments/companies'
import type { BoardView, InstrumentBoards } from '@/lib/qa/instruments/board'
import {
  BUYERS, GOLD_IDENTITY, GOLD_SUPPLY, GRADE_VIEW, HIGH_INFLATION, OIL_COMPANIES, OIL_ECONOMY, OIL_IDENTITY, OIL_MOVED, OIL_SUPPLY, oilOverview, STOCK_CHOICES, TRADE_REGIONS, WHEAT_IDENTITY, WHEAT_SUPPLY, type Grade,
} from '@/lib/qa/instruments/commodity'
import { LAST_DAY } from '@/lib/qa/instruments/seed'
import { viewValue } from '@/lib/view-params'
import styles from './FxCommodity.module.css'

const PERCENT: InstrumentUnit = { kind: 'percent' }
const WHOLE: InstrumentUnit = { kind: 'percent', decimals: 0 }
const USD: InstrumentUnit = { kind: 'money', currency: 'USD' }
const AMOUNT: InstrumentUnit = { kind: 'index' }
const TONNES: InstrumentUnit = { kind: 'count' }

const options = (...pairs: readonly (readonly [key: string, label: string])[]) => pairs.map(([key, label]) => ({ key, label }))
const views = <T,>(keys: readonly string[], draw: (key: string) => T) => Object.fromEntries(keys.map((key) => [key, draw(key)]))
const cross = (first: readonly string[], second: readonly string[]) => first.flatMap((a) => second.map((b) => `${a}/${b}`))

/* ---------- Oil ---------- */

function Overview({ view }: { view: BoardView }) {
  const grade = viewValue(GRADE_VIEW, view.grade) as Grade
  const page = oilOverview(grade)
  const money: PanelChoice = { key: 'money', label: 'Prices', options: options(['asTraded', 'Price'], ['afterInflation', 'After inflation']) }
  const kinds = ['asTraded', 'afterInflation'] as const
  return (
    <InstrumentPage
      facts={page.facts}
      lead={(
        <SwitchPanel
          title="Price"
          lead
          choices={[money]}
          metas={{ asTraded: `${grade} spot, US$ a barrel`, afterInflation: `${grade} spot, in Nov 2026 US$` }}
          views={views(kinds, (kind) => (
            <SeriesChart ariaLabel="Price" headline="return" unit={USD} series={page.price[kind as typeof kinds[number]].series} ranges={page.price[kind as typeof kinds[number]].ranges} defaultRange="All" marks={page.shocks} />
          ))}
        />
      )}
      rail={<ConnectedTo connections={page.connections} miniPeriod="12 months" />}
    >
      <ResearchChapter id="returns" label="Change by period" measure={MEASURES.revenue}>
        <InstrumentPanel meta={`${grade} spot, to ${formatInstrumentDate(LAST_DAY)}`}>
          <RankedBars ariaLabel="Change of the price by period" unit={PERCENT} signed="price" rows={page.returns} />
        </InstrumentPanel>
      </ResearchChapter>
      <ResearchChapter id="moves-with" label="Price, storage and dollar" measure={MEASURES.revenue}>
        <AlignedCharts meta={`${grade} spot, US$ a barrel`} unit={USD} price={page.drivers.price} drivers={page.drivers.by} />
      </ResearchChapter>
      <ResearchChapter id="falls" label="Deepest falls" measure="var(--down)">
        <SwitchPanel
          metas={{ asTraded: `${grade} spot, daily closes`, afterInflation: `${grade} spot, in Nov 2026 US$` }}
          choices={[money]}
          views={views(kinds, (kind) => <FallsChart ariaLabel="Below the last high" data={page.falls[kind as typeof kinds[number]]} />)}
        />
      </ResearchChapter>
      <ChapterPair>
        <ResearchChapter id="after-reports" label="Storage report reaction" measure={MEASURES.dividends}>
          <SwitchPanel
            meta="One dot a weekly report, 2 years"
            choices={[{ key: 'days', label: 'Period', options: options(['1', '1 day'], ['5', '1 week']) }]}
            views={views(['1', '5'], (days) => (
              <ScatterPath
                ariaLabel="Oil in storage and the price after each report"
                itemName="Report"
                items={page.reports[days as '1' | '5']}
                x={{ label: 'US crude against usual, million barrels', unit: AMOUNT, signed: true }}
                y={{ label: `${grade} after ${days === '1' ? '1 day' : '1 week'}`, unit: PERCENT, signed: true }}
                corners={{ topLeft: 'Less oil, price up', bottomRight: 'More oil, price down' }}
              />
            ))}
          />
        </ResearchChapter>
        <ResearchChapter id="when-others-fall" label="Oil and other assets" measure={MEASURES.revenue}>
          <SwitchPanel
            meta="One dot a quarter"
            choices={[{ key: 'other', label: 'Compare', options: options(['shares', 'Shares'], ['bonds', 'Bonds']) }]}
            views={views(['shares', 'bonds'], (other) => (
              <ScatterPath
                ariaLabel={`Oil and ${other}, by quarter`}
                itemName="Quarter"
                items={page.withOthers[other as 'shares' | 'bonds']}
                x={{ label: other === 'shares' ? FUND_NAMES.QAWLD : 'Qa Global Bond ETF', unit: PERCENT, signed: true }}
                y={{ label: grade, unit: PERCENT, signed: true }}
                filledLabel={`Inflation above ${HIGH_INFLATION}%`}
                plainLabel="Other quarters"
              />
            ))}
          />
        </ResearchChapter>
      </ChapterPair>
    </InstrumentPage>
  )
}

/** With `map` where the place explains the supply: a crop's weather, not a mine's. */
function ProducersChapter({ label, producers, labels, unitName, map = false }: { label: string; producers: Producers; labels: Readonly<Record<string, string>>; unitName: string; map?: boolean }) {
  return (
    <ResearchChapter id="producers" label={label} measure={MEASURES.revenue}>
      <SwitchPanel
        meta={unitName}
        choices={[{ key: 'measure', label: 'Measure', options: Object.entries(labels).map(([key, label]) => ({ key, label })) }]}
        views={views(Object.keys(producers), (measure) => (
          <div key="places" className={map ? styles.places : undefined}>
            {map ? <PlaceMap ariaLabel={`${labels[measure]} by country`} unit={PERCENT} valueLabel="Share of the world" places={producers[measure].places} /> : null}
            <RankedBars ariaLabel={`${labels[measure]}: the ten largest`} unit={PERCENT} rows={producers[measure].rows} />
          </div>
        ))}
      />
    </ResearchChapter>
  )
}

function BalanceChart({ balance, unit, defaultRange }: { balance: Balance; unit: InstrumentUnit; defaultRange: string }) {
  return <SeriesChart ariaLabel="Supply and use" headline="level" unit={unit} series={balance.series} ranges={balance.ranges} defaultRange={defaultRange} area={{ between: ['supply', 'use'], label: 'Surplus', crossed: 'Shortage' }} expectedFrom={balance.expectedFrom} />
}

function EditionsChapter({ label, meta, editions, places, unit, startLabel }: { label: string; meta: string; editions: ForecastEditions; places: Readonly<Record<string, string>>; unit: InstrumentUnit; startLabel: string }) {
  return (
    <ResearchChapter id="forecast" label={label} measure={MEASURES.dividends}>
      <SwitchPanel
        meta={meta}
        choices={[{ key: 'place', label: 'Place', options: Object.keys(editions).map((key) => ({ key, label: places[key] })) }]}
        views={views(Object.keys(editions), (place) => <ForecastMisses key={place} ariaLabel={label} unit={unit} startLabel={startLabel} data={editions[place]} />)}
      />
    </ResearchChapter>
  )
}

function OilSupply() {
  const page = OIL_SUPPLY
  const { products, regions } = STOCK_CHOICES
  return (
    <InstrumentPage
      lead={(
        <SwitchPanel
          title="Oil in storage"
          meta="Million barrels, each week"
          lead
          choices={[
            { key: 'product', label: 'Product', options: Object.entries(products).map(([key, label]) => ({ key, label })) },
            { key: 'region', label: 'Region', listed: true, options: Object.entries(regions).map(([key, label]) => ({ key, label })) },
          ]}
          views={views(cross(Object.keys(products), Object.keys(regions)), (key) => {
            const stocks = page.stocks[key]
            return (
              <div className={styles.parts}>
                <SeriesChart ariaLabel="Oil in storage" headline="level" unit={AMOUNT} series={stocks.series} ranges={stocks.ranges} defaultRange="3Y" area={stocks.usual} fill="none" />
                <h3 className={styles.part}>Weekly change</h3>
                <Columns ariaLabel="Change of oil in storage by week" itemName="Week" unit={AMOUNT} signed series={['Change']} tickLabel="Usual for the week" items={stocks.weeks} height="10rem" fills history written="never" />
              </div>
            )
          })}
        />
      )}
    >
      <ResearchChapter id="producers" label="Producing countries" measure={MEASURES.revenue}>
        <SwitchPanel
          meta="Share of the world, 14 countries, 2025"
          choices={[{ key: 'measure', label: 'Measure', options: options(['output', 'Output'], ['exports', 'Exports'], ['reserves', 'Reserves']) }]}
          views={views(Object.keys(page.producers), (measure) => <RegionBars key={measure} ariaLabel="Share of the world by region" unit={PERCENT} regions={page.producers[measure]} />)}
        />
      </ResearchChapter>
      <ResearchChapter id="balance" label="Supply and use" measure={MEASURES.cash}>
        <SwitchPanel
          meta="Million barrels a day"
          choices={[{ key: 'agency', label: 'Agency', options: options(['eia', 'EIA'], ['opec', 'OPEC']) }]}
          views={views(Object.keys(page.balance), (agency) => <BalanceChart balance={page.balance[agency]} unit={AMOUNT} defaultRange="5Y" />)}
        />
      </ResearchChapter>
      <ChapterPair>
        <EditionsChapter label="Demand forecasts" meta="Forecast less final figure, million barrels a day" editions={page.editions} places={{ world: 'World', us: 'US' }} unit={AMOUNT} startLabel="first forecast" />
        <ResearchChapter id="coming" label="Future supply" measure={MEASURES.revenue}>
          <SwitchPanel
            metas={{ spare: 'Million barrels a day', rigs: 'Drilling for oil in the US' }}
            choices={[{ key: 'what', label: 'Measure', options: options(['spare', 'Output held back'], ['rigs', 'Rigs']) }]}
            views={{
              spare: <SeriesChart ariaLabel="Output held back" headline="level" unit={AMOUNT} series={page.spare.series} ranges={page.spare.ranges} defaultRange="10Y" />,
              rigs: <SeriesChart ariaLabel="US oil rigs" headline="level" unit={TONNES} series={page.rigs.series} ranges={page.rigs.ranges} defaultRange="10Y" />,
            }}
          />
        </ResearchChapter>
      </ChapterPair>
    </InstrumentPage>
  )
}

function OilCompanies() {
  const page = OIL_COMPANIES
  return (
    <InstrumentPage
      lead={(
        <InstrumentPanel title="Revenue and costs" meta="Oil and fuel, as filed">
          <ExposureLedger ariaLabel="Oil's share of revenue and costs" rows={page.exposures} sorts={['revenue']} bySide homeLabel="Country" />
        </InstrumentPanel>
      )}
    >
      <ResearchChapter id="cost" label="Production cost" measure={MEASURES.revenue}>
        <SwitchPanel
          meta="Listed producers, US$ a barrel"
          choices={[{ key: 'cost', label: 'Cost', defaultValue: 'allIn', options: options(['cash', 'Cash cost'], ['allIn', 'Full cost']) }]}
          views={views(['cash', 'allIn'], (cost) => (
            <CostCurve ariaLabel="Cost of a barrel by producer" unit={USD} outputLabel="Million barrels a day" blocks={page.costs[cost as 'cash' | 'allIn']} price={{ value: OIL_IDENTITY.value!.value!, label: 'WTI spot' }} />
          ))}
        />
      </ResearchChapter>
      <ChapterPair>
        <ResearchChapter id="stated-effect" label="Oil sensitivity" measure={MEASURES.dividends}>
          <SwitchPanel
            meta="On yearly profit, own filings"
            choices={[{ key: 'year', label: 'Year', options: options(['2025', '2025'], ['2024', '2024']) }]}
            views={views(['2025', '2024'], (year) => (
              <DotRows ariaLabel="Stated effect on profit" unit={PERCENT} signed zero rowName="Company" endName="Effect" domain={[-20, 25]} rows={page.stated[year]} legend={[{ look: 'measureDot', label: 'Effect on profit' }]} />
            ))}
          />
        </ResearchChapter>
        <ResearchChapter id="sold-ahead" label="Output sold ahead" measure={MEASURES.cash}>
          <SwitchPanel
            meta="Output at a fixed price"
            choices={[{ key: 'year', label: 'Year', options: options(['2027', '2027'], ['2028', '2028'], ['2029', '2029']) }]}
            views={views(['2027', '2028', '2029'], (year) => <RankedBars ariaLabel={`Share of ${year} output sold ahead`} unit={WHOLE} max={100} rows={page.hedged[year]} />)}
          />
        </ResearchChapter>
      </ChapterPair>
      <ResearchChapter id="shares-moved" label="Share price reaction" measure={MEASURES.revenue}>
        <InstrumentPanel meta="Average month in 10 years, less world shares">
          <DotRows ariaLabel="Shares in months oil moved" unit={PERCENT} signed zero joined rowName="Company" rows={page.moved.rows} legend={[{ look: 'ring', label: `Oil fell ${OIL_MOVED}% or more, ${page.moved.down} months` }, { look: 'measureDot', label: `Oil rose ${OIL_MOVED}% or more, ${page.moved.up} months` }]} />
        </InstrumentPanel>
      </ResearchChapter>
      <ResearchChapter id="margins" label="Margins and oil price" measure={MEASURES.margin}>
        <SwitchPanel
          meta="By quarter"
          choices={[{ key: 'side', label: 'Companies', options: options(['producers', 'Producers'], ['users', 'Users']) }]}
          views={views(['producers', 'users'], (side) => (
            <MarginPanels ariaLabel="Operating margin and the price of oil" priceLabel="WTI, average" priceUnit={USD} panels={page.margins[side as 'producers' | 'users']} />
          ))}
        />
      </ResearchChapter>
    </InstrumentPage>
  )
}

function OilEconomy() {
  const page = OIL_ECONOMY
  return (
    <InstrumentPage
      lead={(
        <SwitchPanel
          title="Oil and consumer prices"
          meta="Change since the start"
          lead
          choices={[{ key: 'start', label: 'Start', options: page.travel.map(({ key, label }) => ({ key, label })) }]}
          views={Object.fromEntries(page.travel.map(({ key, label, lanes }) => [key, <PriceLanes key={key} ariaLabel={`Prices since ${label}`} lanes={lanes} />]))}
        />
      )}
    >
      <ChapterPair>
        <ResearchChapter id="net-exports" label="Net exports by country" measure={MEASURES.revenue}>
          <SwitchPanel
            meta="Net oil exports, share of GDP"
            choices={[
              { key: 'region', label: 'Region', listed: true, options: TRADE_REGIONS.map((key) => ({ key, label: key })) },
              { key: 'year', label: 'Year', options: options(['2025', '2025'], ['2015', '2015']) },
            ]}
            views={views(Object.keys(page.netExports), (key) => <RankedBars ariaLabel="Net oil exports by country" unit={PERCENT} signed="neutral" rows={page.netExports[key]} />)}
          />
        </ResearchChapter>
        <ResearchChapter id="currencies" label="Oil-linked currencies" measure={MEASURES.dividends}>
          <SwitchPanel
            meta="1 is always together, −1 always opposite"
            choices={[{ key: 'years', label: 'Period', defaultValue: '10Y', options: options(['1Y', '1Y'], ['5Y', '5Y'], ['10Y', '10Y']) }]}
            views={views(Object.keys(page.currencies), (years) => (
              <DotRows ariaLabel="Correlation of currencies with oil" unit={{ kind: 'index', decimals: 2 }} signed zero rowName="Currency" endName="Correlation" domain={[-1, 1]} rows={page.currencies[years]} legend={[{ look: 'measureDot', label: 'Monthly changes' }, { look: 'band', label: 'Range, single years' }]} />
            ))}
          />
        </ResearchChapter>
      </ChapterPair>
      <ResearchChapter id="inflation" label="Contribution to inflation" measure={MEASURES.revenue}>
        <SwitchPanel
          meta="Prices over 12 months"
          choices={[{ key: 'country', label: 'Country', options: page.inflation.map(({ key, name }) => ({ key, label: name })) }]}
          views={Object.fromEntries(page.inflation.map(({ key, months }) => [key, (
            <Columns key={key} ariaLabel="Oil's contribution to inflation by month" itemName="Month" unit={PERCENT} series={['Oil and fuel', 'Everything else']} items={months} totalLabel="All prices" height="15rem" fills history />
          )]))}
        />
      </ResearchChapter>
      <ResearchChapter id="rules" label="Policy decisions" measure={MEASURES.cash}>
        <InstrumentPanel>
          <EventLanes ariaLabel="Decisions on oil" lanes={page.rules.lanes} events={page.rules.events} from={page.rules.from} to={page.rules.to} today={LAST_DAY} />
        </InstrumentPanel>
      </ResearchChapter>
    </InstrumentPage>
  )
}

/* ---------- Gold ---------- */

function GoldSupply() {
  const page = GOLD_SUPPLY
  const buyers = ['all', ...BUYERS]
  return (
    <InstrumentPage
      lead={(
        <SwitchPanel
          title="Demand by buyer"
          lead
          metas={Object.fromEntries(buyers.flatMap((buyer) => [[`tonnes/${buyer}`, 'Tonnes, each quarter'], [`dollars/${buyer}`, 'US$, each quarter']]))}
          choices={[
            { key: 'unit', label: 'Unit', options: options(['tonnes', 'Tonnes'], ['dollars', 'US$']) },
            { key: 'buyer', label: 'Buyer', listed: true, options: buyers.map((key) => ({ key, label: key === 'all' ? 'All buyers' : key })) },
          ]}
          views={views(cross(['tonnes', 'dollars'], buyers), (key) => {
            const [unit, buyer] = key.split('/'), order = page.buyers.indexOf(buyer), items = page.demand[unit]
            return (
              <Columns
                ariaLabel="Gold bought, by buyer"
                fills
                history
                written="never"
                itemName="Quarter"
                height="22rem"
                unit={unit === 'tonnes' ? TONNES : { kind: 'money-compact', currency: 'USD' }}
                series={order === -1 ? page.buyers : [buyer]}
                items={order === -1 ? items : items.map(({ key, label, name, values }) => ({ key, label, name, values: [values[order]] }))}
                totalLabel={order === -1 ? 'All buyers' : undefined}
                shadeFrom={order === -1 ? undefined : order}
              />
            )
          })}
        />
      )}
    >
      <ProducersChapter label="Producing countries" producers={page.producers} labels={{ output: 'Output', exports: 'Exports', reserves: 'Reserves' }} unitName="Share of the world, 2025" />
      <ChapterPair>
        <ResearchChapter id="above-ground" label="Gold above ground" measure={MEASURES.cash}>
          <InstrumentPanel meta="All ever mined, tonnes, end of 2025">
            <div className={styles.parts} data-spread-path="">
              <p className={market.said}><strong>{formatInstrumentValue(page.aboveGround.total, TONNES)}</strong> <span>a year of mining adds {formatInstrumentValue(page.aboveGround.share, PERCENT)}</span></p>
              <RankedBars ariaLabel="Gold above ground by holder, and a year of mining" unit={TONNES} rows={page.aboveGround.rows} />
            </div>
          </InstrumentPanel>
        </ResearchChapter>
        <EditionsChapter label="Output forecasts" meta="Forecast less final figure, tonnes" editions={page.editions} places={{ world: 'World' }} unit={TONNES} startLabel="first forecast" />
      </ChapterPair>
      <ResearchChapter id="coming" label="New mines" measure={MEASURES.revenue}>
        <PanelPair inside>
          <InstrumentPanel title="By start year" meta="Tonnes a year">
            <Columns ariaLabel="New mines by start year" itemName="Start" unit={AMOUNT} series={['Being built', 'Planned']} items={page.mines.byYear} height="15rem" fills history />
          </InstrumentPanel>
          <InstrumentPanel title="Largest new mines" meta="Tonnes a year">
            <RankedBars ariaLabel="Largest new mines" unit={AMOUNT} rows={page.mines.largest} />
          </InstrumentPanel>
        </PanelPair>
      </ResearchChapter>
    </InstrumentPage>
  )
}

/* ---------- Wheat ---------- */

function WheatSupply() {
  const page = WHEAT_SUPPLY
  return (
    <InstrumentPage
      lead={(
        <SwitchPanel
          title="Stocks and price"
          meta="One dot a crop year"
          lead
          choices={[{ key: 'who', label: 'Place', options: options(['world', 'World'], ['exporters', 'Main exporters']) }]}
          views={views(['world', 'exporters'], (who) => (
            <ScatterPath ariaLabel="Wheat stocks at the end of the year, and price" itemName="Crop year" items={page.scarcity[who]} chosen={page.thisYear} x={{ label: 'Stocks left, share of use', unit: PERCENT }} y={{ label: 'Price in Nov 2026 US$, a tonne', unit: { kind: 'count' } }} />
          ))}
        />
      )}
    >
      <ProducersChapter map label="Producing countries" producers={page.producers} labels={{ output: 'Harvest', exports: 'Exports', stocks: 'Stocks' }} unitName="Share of the world, 2025/26" />
      <ChapterPair>
        <ResearchChapter id="balance" label="Harvest and use" measure={MEASURES.cash}>
          <InstrumentPanel meta="Million tonnes, crop years to June">
            <BalanceChart balance={page.balance} unit={TONNES} defaultRange="10Y" />
          </InstrumentPanel>
        </ResearchChapter>
        <EditionsChapter label="Harvest forecasts" meta="Forecast less final figure, million tonnes" editions={page.editions} places={{ world: 'World', us: 'US' }} unit={AMOUNT} startLabel="first estimate" />
      </ChapterPair>
      <ResearchChapter id="coming" label="Growing season" measure={MEASURES.dividends}>
        <PanelPair inside>
          <InstrumentPanel title="Planting and harvest" meta="By month">
            <HeatStrip ariaLabel="Planting and harvest by country" columns={page.calendar.months} rows={page.calendar.rows} scale={{ kind: 'states', states: [{ key: 'plant', label: 'Planting', mark: 'low' }, { key: 'grow', label: 'Growing', mark: 'flat' }, { key: 'harvest', label: 'Harvest', mark: 'full' }] }} />
          </InstrumentPanel>
          <InstrumentPanel title="Rain and crops" meta="Rain against usual, %">
            <HeatStrip ariaLabel="Rain by country and month" valueLabel="Rain against usual" endLabel="Condition" columns={page.rain.months} rows={page.rain.rows} scale={{ kind: 'signed', unit: WHOLE, full: 60, tone: 'neutral' }} />
          </InstrumentPanel>
        </PanelPair>
      </ResearchChapter>
    </InstrumentPage>
  )
}

const boards: InstrumentBoards = {
  'crude-oil': {
    identity: OIL_IDENTITY,
    tabs: {
      overview: (view) => <Overview view={view} />,
      'supply-demand': () => <OilSupply />,
      companies: () => <OilCompanies />,
      economy: () => <OilEconomy />,
    },
  },
  gold: { identity: GOLD_IDENTITY, tabs: { 'supply-demand': () => <GoldSupply /> } },
  wheat: { identity: WHEAT_IDENTITY, tabs: { 'supply-demand': () => <WheatSupply /> } },
}

export default boards
