import { currencyUnit } from '@/lib/currency'
import { mapAnswer, ready, type Answer } from '@/lib/instruments/answer'
import { findFund, fundIncome, fundMap, fundMembers, fundMoves, fundOverlap, fundRelated, fundStudy, fundThrough, moneyAsked, type FoundFund } from '@/lib/instruments/fund-source'
import { inHand } from '@/lib/instruments/events-source'
import { instrumentHref } from '@/lib/instruments/href'
import { hadPart } from '@/lib/instruments/listed-funds'
import type { InstrumentSource, TabView } from '@/lib/instruments/page'
import { companyTitle } from '@/lib/page-title'
import { Exposure, Holdings, Income, Overview, TabCode } from '@/components/instruments/tabs/fund'
import { timesOf } from '@/lib/instruments/times-source'

/** One fund, by its ticker and the currency it trades in. */
type Fund = { code: string; page: string; traded: string | null }

/** Each block is sent to the page as its answer comes: none waits for another. */
async function FundOverviewTab({ code, page, traded, view }: Fund & { view: TabView }) {
  const money = moneyAsked(view.currency, traded), study = money.then((asked) => fundStudy(code, asked)), times = timesOf('fund', code), timesHere = await inHand(times)
  return (
    <Overview
      code={code} page={page}
      study={study.then((answer) => mapAnswer(answer, ({ study, context }) => ({ study, context })))}
      times={times} timesHere={timesHere}
      inside={fundMap(code)}
      // Prices that may not be shown are said once, by the first chapter.
      related={money.then((asked) => fundRelated(code, asked, traded)).then((answer) => (answer.state === 'refused' ? { state: 'ready', data: null } : answer))}
    />
  )
}

/** What a page of a fund always has: an answer without it did not load. */
const there = <T,>(answer: Answer<T | null>): Answer<T> => (answer.state !== 'ready' ? answer : answer.data ? ready(answer.data) : { state: 'failed' })

function FundHoldingsTab({ code, page }: Fund) {
  return (
    <Holdings
      code={code} page={page}
      // A list that was here when the page was found and is not any more did not load.
      holdings={fundMembers(code).then((answer) => mapAnswer(there(answer), ({ holdings }) => holdings))}
      through={fundThrough(code).then(there)}
      overlap={fundOverlap(code)}
    />
  )
}

function FundExposureTab({ code, page, traded, view }: Fund & { view: TabView }) {
  return (
    <Exposure
      code={code} page={page}
      // What the fund is known not to have is neither asked for nor given a place.
      river={hadPart(code, 'spread') === false ? null : fundMembers(code).then((answer) => mapAnswer(there(answer), ({ river }) => river))}
      moves={hadPart(code, 'moves') === false ? null : moneyAsked(view.currency, traded).then((asked) => fundMoves(code, asked, traded))}
    />
  )
}

function FundIncomeTab({ code, page, traded, view }: Fund & { view: TabView }) {
  return <Income code={code} page={page} income={moneyAsked(view.currency, traded).then((asked) => fundIncome(code, asked))} />
}

/** The money of its price, for a fund that the search list has without one. */
const moneyOf = (band: FoundFund['band']) => band.then(({ value }) => (value && 'currency' in value.unit ? value.unit.currency : null))

/** Funds, from the backend. A fund that never paid has no Income; the tabs of its kind that no fund has wait for their figures. */
const source: InstrumentSource = {
  kind: 'fund',
  code: <TabCode />,
  async find(slug) {
    const found = await findFund(slug)
    if (!found) return null
    const { fund, band, has } = found, code = fund.symbol, page = instrumentHref('fund', code)
    const traded = currencyUnit(fund.currency ?? await moneyOf(band))?.currency ?? null
    const unsure = Object.fromEntries(Object.entries(has).flatMap(([key, answer]) => (typeof answer === 'boolean' ? [] : [[key, answer]])))
    const own: Fund = { code, page, traded }, money = traded ? [{ param: 'currency' as const, own: traded, note: 'Traded price' }] : null
    return {
      identity: { kind: 'fund', name: fund.name, code, line: fund.line ?? 'Fund', value: null, change: null, soon: band },
      // On Exposure the main chart is of weights: the block that a currency changes has the choice, and starts from this one.
      ...(money ? { choices: { overview: money, income: money } } : {}),
      tabs: {
        overview: (view) => <FundOverviewTab {...own} view={view} />,
        holdings: () => <FundHoldingsTab {...own} />,
        ...(has.exposure !== false ? { exposure: (view) => <FundExposureTab {...own} view={view} /> } : {}),
        ...(has.income !== false ? { income: (view) => <FundIncomeTab {...own} view={view} /> } : {}),
      },
      unsure,
      // The overview leads with the ticker, as a company's does: "SPY · SPDR S&P 500 ETF Trust". The layout puts it before the other tabs.
      meta: ({ key, label }) => ({ title: key === 'overview' ? companyTitle({ ticker: code, name: fund.name }) : label }),
    }
  },
}

export default source
