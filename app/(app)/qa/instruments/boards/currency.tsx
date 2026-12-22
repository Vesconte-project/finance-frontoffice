import DensityStrips from '@/components/charts/DensityStrips'
import DotRows from '@/components/charts/DotRows'
import Columns from '@/components/charts/Columns'
import River from '@/components/charts/River'
import ScatterPath from '@/components/charts/ScatterPath'
import SeriesChart from '@/components/charts/SeriesChart'
import ChapterPair from '@/components/instruments/ChapterPair'
import ConnectedTo from '@/components/instruments/ConnectedTo'
import ExposureLedger from '@/components/instruments/ExposureLedger'
import InstrumentPage from '@/components/instruments/InstrumentPage'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import BankPaths from '@/components/instruments/market/BankPaths'
import ReturnInMoney from '@/components/instruments/market/ReturnInMoney'
import market from '@/components/instruments/market/Market.module.css'
import RankedBars from '@/components/instruments/RankedBars'
import SwitchPanel, { type PanelChoice } from '@/components/instruments/SwitchPanel'
import { FUNDAMENTALS_MEASURES as MEASURES } from '@/components/stocks/fundamentals/measures'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { formatInstrumentDate, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import { FUND_NAMES } from '@/lib/qa/instruments/companies'
import type { BoardView, InstrumentBoards } from '@/lib/qa/instruments/board'
import { EURO_COMPANIES, EURO_IDENTITY, EURO_MOVED, euroOverview, euroRates, otherOf, PLURALS, readerOf } from '@/lib/qa/instruments/currency'
import styles from './FxCommodity.module.css'

const PERCENT: InstrumentUnit = { kind: 'percent' }
const YIELD: InstrumentUnit = { kind: 'percent', decimals: 2 }
const options = (...pairs: readonly (readonly [key: string, label: string])[]) => pairs.map(([key, label]) => ({ key, label }))
/** One view for each pair of two choices, joined as `SwitchPanel` reads them. */
const views = <T,>(keys: readonly string[], draw: (key: string) => T) => Object.fromEntries(keys.map((key) => [key, draw(key)]))

function Overview({ view }: { view: BoardView }) {
  const reader = readerOf(view.currency)
  const page = euroOverview(reader)
  const against: PanelChoice = { key: 'against', label: 'Against', options: page.rate.pair ? options(['pair', reader], ['basket', 'Trade basket']) : options(['basket', 'Trade basket']) }
  const shading: PanelChoice = { key: 'shading', label: 'ECB moves', options: options(['moves', 'ECB moves'], ['none', 'Rate only']) }
  const periods: PanelChoice = { key: 'period', label: 'Period', defaultValue: '1Y', options: options(['1W', '1W'], ['1M', '1M'], ['3M', '3M'], ['1Y', '1Y'], ['5Y', '5Y']) }
  const rate = (key: string) => {
    const [side, moves] = key.split('/') as ['pair' | 'basket', string]
    return (
      <SeriesChart
        ariaLabel={side === 'pair' ? `Euro in ${PLURALS[reader]}` : 'Euro against trade basket'}
        headline="return"
        unit={side === 'pair' ? { kind: 'rate', currency: reader } : { kind: 'index' }}
        series={page.rate[side]!.series}
        ranges={page.rate[side]!.ranges}
        defaultRange="10Y"
        spans={moves === 'moves' ? page.policy : []}
      />
    )
  }
  const own = reader === 'EUR'
  const pair = `${PLURALS[reader]} for 1 euro, daily rate`, basket = '20 currencies by trade, Jan 1999 = 100'
  return (
    <InstrumentPage
      facts={page.facts}
      lead={(
        <SwitchPanel
          title="Exchange rate"
          lead
          choices={[against, shading]}
          metas={{ 'pair/moves': pair, 'pair/none': pair, 'basket/moves': basket, 'basket/none': basket }}
          views={views(own ? ['basket/moves', 'basket/none'] : ['pair/moves', 'pair/none', 'basket/moves', 'basket/none'], rate)}
        />
      )}
      rail={<ConnectedTo connections={page.connections} miniPeriod="12 months" />}
    >
      <ResearchChapter id="against-others" label="Currency comparison" measure={MEASURES.revenue}>
        <div className={styles.sides}>
          <SwitchPanel
            title="Change by currency"
            meta="20 currencies"
            choices={[periods]}
            views={views(Object.keys(page.others), (period) => (
              <RankedBars ariaLabel="Change of the euro against each currency" unit={PERCENT} signed="price" rows={page.others[period].rows} reference={{ value: page.others[period].basket, label: 'Trade basket' }} ends={['Euro fell', 'Euro rose']} />
            ))}
          />
          <div className={styles.stack}>
            <InstrumentPanel title="Days at each rate" meta={own ? 'Trade basket' : `${reader} for 1 euro`}>
              <DensityStrips ariaLabel="Days at each rate" unit={{ kind: own ? 'index' : 'rate' }} value={page.levels.value} valueLabel={formatInstrumentDate(page.levels.date)} rows={page.levels.rows} />
            </InstrumentPanel>
            <SwitchPanel
              title="Euro and shares"
              meta="One dot a month"
              measure={MEASURES.dividends}
              choices={[{ key: 'years', label: 'Years', defaultValue: '5', options: options(['5', '5Y'], ['10', '10Y'], ['all', 'All']) }]}
              views={views(Object.keys(page.withShares), (years) => (
                <ScatterPath
                  ariaLabel="World shares and the euro by month"
                  itemName="Month"
                  items={page.withShares[years]}
                  x={{ label: FUND_NAMES.QAWLD, unit: PERCENT, signed: true }}
                  y={{ label: own ? 'Euro, trade basket' : `Euro in ${reader}`, unit: PERCENT, signed: true }}
                  filledLabel="Ten worst share months"
                  plainLabel="Other months"
                />
              ))}
            />
          </div>
        </div>
      </ResearchChapter>
      <ResearchChapter id="your-return" label="Fund return by currency" measure={MEASURES.cash}>
        <SwitchPanel
          meta={own ? `${page.funds[0].name}, with payouts, counted in euros` : `A euro fund, with payouts, counted in ${PLURALS[reader]}`}
          choices={[
            { key: 'fund', label: 'Fund', listed: true, options: page.funds.map((fund) => ({ key: fund.key, label: fund.name })) },
            { key: 'period', label: 'Period', defaultValue: '5Y', options: options(['1Y', '1Y'], ['5Y', '5Y'], ['10Y', '10Y']) },
          ]}
          views={Object.fromEntries(page.funds.flatMap((fund) => Object.entries(fund.periods).map(([period, data]) => [`${fund.key}/${period}`, (
            <div className={styles.parts} key="parts">
              <ReturnInMoney ariaLabel={`${fund.name}: value of 10,000 invested`} data={data} home={own ? 'dollars' : 'euros'} own={PLURALS[reader]} rateName={own ? 'Dollar' : 'Euro'} />
              <h3 className={styles.part}>By year</h3>
              <Columns ariaLabel={`${fund.name}, by year`} itemName="Year" layout="grouped" unit={PERCENT} signed series={[`Fund, in ${own ? 'dollars' : 'euros'}`, own ? 'Dollar in euros' : `Euro in ${reader}`]} items={fund.years} totalLabel="Total return" height="15rem" fills history />
            </div>
          )])))}
        />
      </ResearchChapter>
    </InstrumentPage>
  )
}

function Rates({ view }: { view: BoardView }) {
  const reader = readerOf(view.currency)
  const page = euroRates(reader), other = otherOf(reader)
  const { held, counted, by } = page.protection
  return (
    <InstrumentPage
      lead={<BankPaths key={reader} banks={page.banks} />}
    >
      <ResearchChapter id="pays" label={`EUR and ${other} yields`} measure={MEASURES.revenue}>
        <SwitchPanel
          meta="Government yields, daily"
          choices={[{ key: 'length', label: 'Maturity', defaultValue: '2Y', options: options(['3M', '3 months'], ['2Y', '2 years'], ['10Y', '10 years']) }]}
          views={views(Object.keys(page.yields), (length) => (
            <SeriesChart ariaLabel="Yields" headline="level" unit={YIELD} series={page.yields[length].series} ranges={page.yields[length].ranges} defaultRange="10Y" area={{ between: ['eur', 'other'], label: 'EUR pays more', crossed: `${other} pays more` }} gap={page.yields[length].gap} />
          ))}
        />
      </ResearchChapter>
      <ResearchChapter id="protection" label="Cost of protection" measure={MEASURES.dividends}>
        <SwitchPanel
          meta={`Holding ${held}, counting in ${counted}, estimate`}
          choices={[{ key: 'length', label: 'Period', defaultValue: '3M', options: options(['1M', '1 month'], ['3M', '3 months']) }]}
          views={views(Object.keys(by), (length) => (
            <div className={styles.parts}>
              <p className={market.said}><strong>{formatSignedInstrumentValue(by[length].today, PERCENT)}</strong> <span>{by[length].today < 0 ? 'cost' : 'gain'} a year today</span></p>
              <Columns ariaLabel="Protection and the exchange rate by year" layout="grouped" itemName="Year" unit={PERCENT} signed series={['Protection', `${held} in ${counted}`]} items={by[length].years} height="15rem" fills history />
            </div>
          ))}
        />
      </ResearchChapter>
      <ResearchChapter id="after-inflation" label="Policy rate after inflation" measure={MEASURES.revenue}>
        <SwitchPanel
          meta="ECB rate and euro area prices"
          choices={[{ key: 'prices', label: 'Inflation', options: options(['past', 'Past'], ['expected', 'Survey']) }]}
          views={views(Object.keys(page.afterInflation), (key) => {
            const prices = page.afterInflation[key as 'past' | 'expected']
            return <SeriesChart ariaLabel="Policy rate and inflation" headline="level" unit={YIELD} series={prices.series} ranges={prices.ranges} defaultRange="10Y" gap={prices.gap} area={{ between: ['policy', 'prices'], label: 'Rate is higher', crossed: 'Prices rise faster' }} />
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
        <InstrumentPanel title="Revenue, costs and debt" meta="Share in EUR, as filed">
          <ExposureLedger ariaLabel="Share of revenue, costs and debt in euros" rows={page.exposures} withDebt />
        </InstrumentPanel>
      )}
      rail={(
        <SwitchPanel
          title="Funds by euro weight"
          meta="Weight in EUR"
          choices={[{ key: 'listed', label: 'Listing', options: options(['all', 'All'], ['us', 'US'], ['europe', 'Europe']) }]}
          views={views(Object.keys(page.funds), (listed) => <RankedBars ariaLabel="Share of each fund in euros" unit={{ kind: 'percent', decimals: 0 }} max={100} rows={page.funds[listed]} />)}
        />
      )}
    >
      <ChapterPair>
        <ResearchChapter id="stated-effect" label="Euro sensitivity" measure={MEASURES.dividends}>
          <SwitchPanel
            meta="Each company's own move and filing"
            choices={[
              { key: 'measure', label: 'Measure', options: options(['profit', 'Profit'], ['equity', 'Equity']) },
              { key: 'year', label: 'Year', options: options(['2025', '2025'], ['2024', '2024']) },
            ]}
            views={views(Object.keys(page.stated), (key) => (
              <DotRows ariaLabel={`Stated effect on ${key.split('/')[0]}`} unit={PERCENT} signed zero rowName="Company" endName="Effect" domain={[-10, 5]} rows={page.stated[key]} legend={[{ look: 'measureDot', label: `Effect on ${key.split('/')[0]}` }]} />
            ))}
          />
        </ResearchChapter>
        <ResearchChapter id="growth" label="Currency effect on sales" measure={MEASURES.revenue}>
          <SwitchPanel
            meta="Growth in a year, by quarter"
            choices={[{ key: 'company', label: 'Company', listed: true, options: page.growth.map((company) => ({ key: company.key, label: company.name })) }]}
            views={Object.fromEntries(page.growth.map((company) => [company.key, (
              <Columns key={company.key} ariaLabel={`${company.name}: sales growth`} layout="grouped" itemName="Quarter" unit={PERCENT} signed series={['As reported', 'Without currency']} items={company.quarters} height="15rem" fills history />
            )]))}
          />
        </ResearchChapter>
      </ChapterPair>
      <ResearchChapter id="shares-moved" label="Share price reaction" measure={MEASURES.revenue}>
        <InstrumentPanel meta="Average month in 10 years, less world shares; euro by trade basket">
          <DotRows ariaLabel="Shares in months the euro moved" unit={PERCENT} signed zero joined rowName="Company" rows={page.moved.rows} legend={[{ look: 'ring', label: `Euro fell ${EURO_MOVED}% or more, ${page.moved.down} months` }, { look: 'measureDot', label: `Euro rose ${EURO_MOVED}% or more, ${page.moved.up} months` }]} />
        </InstrumentPanel>
      </ResearchChapter>
      <ResearchChapter id="sells-where" label="Sales by region" measure={MEASURES.cash}>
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
    tabs: {
      overview: (view) => <Overview view={view} />,
      rates: (view) => <Rates view={view} />,
      companies: () => <Companies />,
    },
  },
}

export default boards
