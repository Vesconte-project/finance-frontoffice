import DensityStrips from '@/components/charts/DensityStrips'
import DotRows from '@/components/charts/DotRows'
import ExpectedPath from '@/components/charts/ExpectedPath'
import PeriodBars from '@/components/charts/PeriodBars'
import River from '@/components/charts/River'
import ScatterPath from '@/components/charts/ScatterPath'
import SeriesChart from '@/components/charts/SeriesChart'
import ViewControls from '@/components/charts/ViewControls'
import Waterfall from '@/components/charts/Waterfall'
import ChapterPair from '@/components/instruments/ChapterPair'
import ConnectedTo from '@/components/instruments/ConnectedTo'
import ExposureLedger from '@/components/instruments/ExposureLedger'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import SwitchPanel, { type PanelChoice } from '@/components/instruments/SwitchPanel'
import { FUNDAMENTALS_MEASURES as MEASURES } from '@/components/stocks/fundamentals/measures'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { formatInstrumentDate } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import type { BoardView, InstrumentBoards } from '@/lib/qa/instruments/board'
import { EURO_COMPANIES, EURO_IDENTITY, euroOverview, euroRates, PLURALS, READERS, readerOf } from '@/lib/qa/instruments/currency'
import styles from './FxCommodity.module.css'

const PERCENT: InstrumentUnit = { kind: 'percent' }
const YIELD: InstrumentUnit = { kind: 'percent', decimals: 2 }
const options = (...pairs: readonly (readonly [value: string, label: string])[]) => pairs.map(([value, label]) => ({ value, label }))
/** One view for each pair of two choices, joined as `SwitchPanel` reads them. */
const views = <T,>(keys: readonly string[], draw: (key: string) => T) => Object.fromEntries(keys.map((key) => [key, draw(key)]))

function Overview({ view }: { view: BoardView }) {
  const reader = readerOf(view.currency)
  const page = euroOverview(reader)
  const against: PanelChoice = { key: 'against', label: 'Against', options: options(['pair', reader], ['basket', 'Trade basket']) }
  const shading: PanelChoice = { key: 'shading', label: 'ECB moves', options: options(['moves', 'ECB moves'], ['none', 'Rate only']) }
  const periods: PanelChoice = { key: 'period', label: 'Period', defaultValue: '1Y', options: options(['1W', '1W'], ['1M', '1M'], ['3M', '3M'], ['1Y', '1Y'], ['5Y', '5Y']) }
  const rate = (key: string) => {
    const [side, moves] = key.split('/') as ['pair' | 'basket', string]
    return (
      <SeriesChart
        ariaLabel={side === 'pair' ? `Euro in ${PLURALS[reader]}` : 'Euro against its trade basket'}
        unit={side === 'pair' ? { kind: 'rate', currency: reader } : { kind: 'index' }}
        series={page.rate[side].series}
        ranges={page.rate[side].ranges}
        defaultRange="10Y"
        spans={moves === 'moves' ? page.policy : []}
      />
    )
  }
  const pair = `${PLURALS[reader]} for 1 euro, daily rate`, basket = '20 currencies by trade, Jan 1999 = 100'
  return (
    <InstrumentPage
      facts={page.facts}
      lead={(
        <SwitchPanel
          title="Rate"
          lead
          choices={[against, shading]}
          metas={{ 'pair/moves': pair, 'pair/none': pair, 'basket/moves': basket, 'basket/none': basket }}
          views={views(['pair/moves', 'pair/none', 'basket/moves', 'basket/none'], rate)}
        />
      )}
      rail={<ConnectedTo connections={page.connections} miniPeriod="12 months" />}
    >
      <ResearchChapter id="against-others" label="Against others" measure={MEASURES.revenue}>
        <div className={styles.sides}>
          <SwitchPanel
            title="20 currencies"
            meta="Change of the euro"
            choices={[periods]}
            views={views(Object.keys(page.others), (period) => (
              <RankedBars ariaLabel="Change of the euro against each currency" unit={PERCENT} signed="price" rows={page.others[period].rows} mark={{ value: page.others[period].basket, label: 'Trade basket' }} />
            ))}
          />
          <div className={styles.stack}>
            <InstrumentPanel title="Days at each rate" meta={`${reader} for 1 euro`}>
              <DensityStrips ariaLabel="How often each rate was seen" unit={{ kind: 'rate' }} value={page.levels.value} valueLabel={formatInstrumentDate(page.levels.date)} rows={page.levels.rows} />
            </InstrumentPanel>
            <SwitchPanel
              title="When shares fall"
              meta="One dot a month"
              measure={MEASURES.dividends}
              choices={[{ key: 'years', label: 'Years', defaultValue: '10', options: options(['5', '5Y'], ['10', '10Y'], ['all', 'All']) }]}
              views={views(Object.keys(page.withShares), (years) => (
                <ScatterPath
                  ariaLabel="World shares and the euro, month by month"
                  itemName="Month"
                  items={page.withShares[years]}
                  x={{ label: 'Qa World Equity ETF', unit: PERCENT, signed: true }}
                  y={{ label: `Euro in ${reader}`, unit: PERCENT, signed: true }}
                  filledLabel="Ten worst share months"
                  plainLabel="Other months"
                />
              ))}
            />
          </div>
        </div>
      </ResearchChapter>
      <ResearchChapter id="reached-you" label="What reached you" measure={MEASURES.cash}>
        <div className={styles.pair}>
          <SwitchPanel
            title="One euro fund"
            meta={`Return in ${reader}`}
            choices={[
              { key: 'fund', label: 'Fund', as: 'list', options: page.funds.map((fund) => ({ value: fund.key, label: fund.name })) },
              { key: 'period', label: 'Period', defaultValue: '5Y', options: options(['1Y', '1Y'], ['5Y', '5Y'], ['10Y', '10Y']) },
            ]}
            views={Object.fromEntries(page.funds.flatMap((fund) => Object.entries(fund.periods).map(([period, reached]) => [`${fund.key}/${period}`, (
              <Waterfall key={period} ariaLabel={`${fund.name}: what reached you`} unit={PERCENT} tone="price" parts={reached.parts} total={reached.total} />
            )])))}
          />
          <SwitchPanel
            title="Year by year"
            meta={`Return in ${reader}`}
            choices={[{ key: 'fund', label: 'Fund', as: 'list', options: page.funds.map((fund) => ({ value: fund.key, label: fund.name })) }]}
            views={Object.fromEntries(page.funds.map((fund) => [fund.key, (
              <PeriodBars key={fund.key} ariaLabel={`${fund.name}, year by year`} itemName="Year" unit={PERCENT} signed series={['Fund, in euros', 'Currency']} items={fund.years} totalLabel="What reached you" />
            )]))}
          />
        </div>
      </ResearchChapter>
    </InstrumentPage>
  )
}

function Rates({ view }: { view: BoardView }) {
  const reader = readerOf(view.currency)
  const page = euroRates(reader)
  return (
    <InstrumentPage
      lead={(
        <SwitchPanel
          title="Expected and actual"
          meta="Policy rate"
          lead
          choices={[{ key: 'bank', label: 'Central bank', as: 'list', options: page.banks.map((bank) => ({ value: bank.key, label: bank.name })) }]}
          views={Object.fromEntries(page.banks.map((bank) => [bank.key, (
            <ExpectedPath key={bank.key} ariaLabel={`${bank.name}: policy rate and what markets expected`} data={bank.path} unit={YIELD} stepped defaultEdition={bank.path.earlier?.at(-10)?.key} />
          )]))}
        />
      )}
    >
      <ResearchChapter id="pays" label={`EUR against ${reader}`} measure={MEASURES.revenue}>
        <SwitchPanel
          meta="Government yields, daily"
          choices={[{ key: 'length', label: 'Length', defaultValue: '2Y', options: options(['3M', '3 months'], ['2Y', '2 years'], ['10Y', '10 years']) }]}
          views={views(Object.keys(page.yields), (length) => (
            <SeriesChart ariaLabel="Yields" unit={YIELD} series={page.yields[length].series} ranges={page.yields[length].ranges} defaultRange="10Y" area={{ between: ['eur', 'other'], label: 'EUR pays more', crossed: `${reader} pays more` }} />
          ))}
        />
      </ResearchChapter>
      <ChapterPair>
        <ResearchChapter id="hedging" label="Hedging it" measure={MEASURES.dividends}>
          <SwitchPanel
            meta={`Held in ${reader}, estimate`}
            choices={[{ key: 'length', label: 'Hedge', defaultValue: '3M', options: options(['1M', '1 month'], ['3M', '3 months']) }]}
            views={views(Object.keys(page.hedge), (length) => (
              <PeriodBars ariaLabel="Hedge and currency, year by year" layout="grouped" itemName="Year" unit={PERCENT} signed series={['Hedge', 'Currency']} items={page.hedge[length]} />
            ))}
          />
        </ResearchChapter>
        <ResearchChapter id="extra-interest" label="Extra interest" measure={MEASURES.cash}>
          <InstrumentPanel meta={`EUR cash instead of ${reader}`}>
            <PeriodBars ariaLabel="Extra interest and currency, year by year" itemName="Year" unit={PERCENT} signed series={['Interest', 'Currency']} items={page.extra} totalLabel="Together" />
          </InstrumentPanel>
        </ResearchChapter>
      </ChapterPair>
      <ResearchChapter id="after-inflation" label="After inflation" measure={MEASURES.revenue}>
        <SwitchPanel
          meta="ECB rate and euro area prices"
          choices={[{ key: 'prices', label: 'Inflation', options: options(['past', 'Past'], ['expected', 'Survey']) }]}
          views={views(Object.keys(page.afterInflation), (key) => {
            const prices = page.afterInflation[key as 'past' | 'expected']
            return <SeriesChart ariaLabel="Policy rate and inflation" unit={PERCENT} series={prices.series} ranges={prices.ranges} defaultRange="10Y" area={{ between: ['policy', 'prices'], label: 'Rate is higher', crossed: 'Prices rise faster' }} />
          })}
        />
      </ResearchChapter>
    </InstrumentPage>
  )
}

function Companies() {
  const page = EURO_COMPANIES
  return (
    <InstrumentPage
      lead={(
        <InstrumentPanel title="Who earns, who pays" meta="Share in EUR, as filed">
          <ExposureLedger ariaLabel="Share of revenue, costs and debt in euros" rows={page.exposures} sorts={['revenue', 'debt', 'net']} withDebt />
        </InstrumentPanel>
      )}
      rail={(
        <SwitchPanel
          title="Funds that carry it"
          meta="Weight in EUR"
          choices={[{ key: 'listed', label: 'Listed in', options: options(['all', 'All'], ['us', 'US'], ['europe', 'Europe']) }]}
          views={views(Object.keys(page.funds), (listed) => <RankedBars ariaLabel="Share of each fund in euros" unit={{ kind: 'percent', decimals: 0 }} max={100} rows={page.funds[listed]} />)}
        />
      )}
    >
      <ResearchChapter id="stated-effect" label="Their stated effect" measure={MEASURES.dividends}>
        <SwitchPanel
          meta="Each company's own move and filing"
          choices={[
            { key: 'measure', label: 'Effect on', options: options(['profit', 'Profit'], ['equity', 'Equity']) },
            { key: 'year', label: 'Year', options: options(['2025', '2025'], ['2024', '2024']) },
          ]}
          views={views(Object.keys(page.stated), (key) => (
            <DotRows ariaLabel={`Stated effect on ${key.split('/')[0]}`} unit={PERCENT} signed zero rowName="Company" endName="Effect" domain={[-10, 5]} rows={page.stated[key]} legend={[{ look: 'own', label: `Effect on ${key.split('/')[0]}` }]} />
          ))}
        />
      </ResearchChapter>
      <ResearchChapter id="growth" label="Sales without currency" measure={MEASURES.revenue}>
        <SwitchPanel
          meta="Growth in a year, by quarter"
          choices={[{ key: 'company', label: 'Company', as: 'list', options: page.growth.map((company) => ({ value: company.key, label: company.name })) }]}
          views={Object.fromEntries(page.growth.map((company) => [company.key, (
            <PeriodBars key={company.key} ariaLabel={`${company.name}: sales growth`} layout="grouped" itemName="Quarter" unit={PERCENT} signed height="18rem" series={['As reported', 'Without currency']} items={company.quarters} />
          )]))}
        />
      </ResearchChapter>
      <ResearchChapter id="sells-where" label="Where they sell" measure={MEASURES.cash}>
        <InstrumentPanel meta="Sales of companies that report in EUR">
          <River ariaLabel="Sales by home, company and place" unit={{ kind: 'money-compact', currency: 'EUR' }} stages={page.sellsWhere.stages} nodes={page.sellsWhere.nodes} flows={page.sellsWhere.flows} />
        </InstrumentPanel>
      </ResearchChapter>
    </InstrumentPage>
  )
}

const boards: InstrumentBoards = {
  euro: {
    identity: EURO_IDENTITY,
    control: <ViewControls views={[{ param: 'currency', own: 'USD', note: 'Daily rate', codes: READERS }]} />,
    tabs: {
      overview: (view) => <Overview view={view} />,
      rates: (view) => <Rates view={view} />,
      companies: () => <Companies />,
    },
  },
}

export default boards
