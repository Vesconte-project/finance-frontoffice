import CompanyFilings from '@/components/arrival/CompanyFilings'
import HashArrival from '@/components/arrival/HashArrival'
import ListingFacts from '@/components/arrival/ListingFacts'
import AssistantForReader from '@/components/assistant/AssistantForReader'
import { getTickerDisclosures } from '@/lib/canonical-research'
import { currencyUnit } from '@/lib/currency'
import { hasFilings } from '@/lib/event-research'
import { mapAnswer } from '@/lib/instruments/answer'
import { findFund, fromList, fundAbout, fundIncome, fundMap, fundMembers, fundMoves, fundOverlap, fundRelated, fundStudy, fundThrough, moneyAsked, type FoundFund } from '@/lib/instruments/fund-source'
import { inHand } from '@/lib/instruments/events-source'
import { instrumentHref, tickerFromParam } from '@/lib/instruments/href'
import { hadPart, surelyFund } from '@/lib/instruments/listed-funds'
import type { InstrumentSource, TabView } from '@/lib/instruments/page'
import { companyTitle } from '@/lib/page-title'
import { Exposure, Holdings, Income, Overview, Returns, TabCode } from '@/components/instruments/tabs/fund'
import ListingActions, { ListingExportRow, ListingStar } from '@/components/instruments/ListingActions'
import { savedBy } from '@/lib/stock-ticker-chrome'
import { timesOf } from '@/lib/instruments/times-source'

/** One fund, by its ticker and the currency it trades in. */
type Fund = { code: string; page: string; traded: string | null; /** What it is: "ETF". */ line: string | null }

/** Each block is sent to the page as its answer comes: none waits for another. */
async function FundOverviewTab({ code, page, traded, line, view }: Fund & { view: TabView }) {
  const money = moneyAsked(view.currency, traded), study = money.then((asked) => fundStudy(code, asked)), times = timesOf('fund', code), timesHere = await inHand(times)
  return (
    <Overview
      code={code} page={page} currency={traded}
      study={study.then((answer) => mapAnswer(answer, ({ study, context }) => ({ study, context })))}
      times={times} timesHere={timesHere}
      inside={fundMap(code)}
      about={fundAbout(code, line)}
      // Prices that may not be shown are said once, by the first chapter.
      related={money.then((asked) => fundRelated(code, asked, traded)).then((answer) => (answer.state === 'refused' ? { state: 'ready', data: null } : answer))}
    />
  )
}

function FundHoldingsTab({ code, page }: Fund) {
  return (
    <Holdings
      code={code} page={page}
      // Each is null for a fund whose list is not held.
      holdings={fundMembers(code).then((answer) => mapAnswer(answer, (members) => members?.holdings ?? null))}
      through={fromList(code, fundThrough(code))}
      overlap={fromList(code, fundOverlap(code).then((answer) => mapAnswer(answer, (overlap) => ({ overlap }))))}
    />
  )
}

function FundExposureTab({ code, page, traded, line, view }: Fund & { view: TabView }) {
  return (
    <Exposure
      code={code} page={page}
      // What the fund is known not to have is neither asked for nor given a place.
      river={hadPart(code, 'spread') === false ? null : fundMembers(code).then((answer) => mapAnswer(answer, (members) => members?.river ?? null))}
      about={fundAbout(code, line)}
      hasList={hadPart(code, 'list') ? Promise.resolve(true) : fundMembers(code).then((answer) => answer.state !== 'ready' || answer.data !== null)}
      moves={hadPart(code, 'moves') === false ? null : moneyAsked(view.currency, traded).then((asked) => fundMoves(code, asked, traded))}
    />
  )
}

/** What a fund did with its risk. Its returns by year come with their figures. */
const FundReturnsTab = ({ code, page, line }: Fund) => <Returns code={code} page={page} about={fundAbout(code, line)} />

function FundIncomeTab({ code, page, traded, line, view }: Fund & { view: TabView }) {
  return <Income code={code} page={page} about={fundAbout(code, line)} income={moneyAsked(view.currency, traded).then((asked) => fundIncome(code, asked))} />
}

/** What the assistant is told: whose page it is, and that the fund has filings only when it has some. Read for a reader who has the assistant. */
function ForAssistant({ code, name }: { code: string; name: string }) {
  const filedBy = getTickerDisclosures(code, { latestOnly: true, limit: 100 }).then((disclosures) => (hasFilings(disclosures?.rows ?? []) ? code : null), () => null)
  return <><ListingFacts ticker={code} name={name} /><CompanyFilings ticker={filedBy} /></>
}

/** The money of its price, for a fund that the search list has without one. */
const moneyOf = (band: FoundFund['band']) => band.then(({ value }) => (value && 'currency' in value.unit ? value.unit.currency : null))

/** Funds, from the backend. A fund that never paid has no Income; the tabs of its kind that no fund has wait for their figures. */
const source: InstrumentSource = {
  kind: 'fund',
  code: <TabCode />,
  // Throws when the list cannot be read: nobody can then say that it is no fund.
  elsewhere: async (slug) => (await surelyFund(tickerFromParam(slug)) ? null : 'company'),
  async find(slug) {
    const found = await findFund(tickerFromParam(slug))
    if (!found) return null
    const { fund, band, has } = found, code = fund.symbol, page = instrumentHref('fund', code)
    const traded = currencyUnit(fund.currency ?? await moneyOf(band))?.currency ?? null
    const unsure = Object.fromEntries(Object.entries(has).flatMap(([key, answer]) => (typeof answer === 'boolean' ? [] : [[key, answer]])))
    const own: Fund = { code, page, traded, line: fund.line }, money = traded ? [{ param: 'currency' as const, own: traded, note: 'Traded price' }] : null
    const listing = { ticker: code, name: fund.name, page, saved: savedBy(code) }
    return {
      identity: { kind: 'fund', name: fund.name, code, line: fund.line ?? 'Fund', value: null, change: null, soon: band },
      actions: { wide: <ListingActions {...listing} />, phone: <ListingStar {...listing} />, row: <ListingExportRow {...listing} /> },
      // On Exposure the main chart is of weights: the block that a currency changes has the choice, and starts from this one.
      ...(money ? { choices: { overview: money, income: money } } : {}),
      tabs: {
        overview: (view) => <FundOverviewTab {...own} view={view} />,
        holdings: () => <FundHoldingsTab {...own} />,
        ...(has.exposure !== false ? { exposure: (view) => <FundExposureTab {...own} view={view} /> } : {}),
        returns: () => <FundReturnsTab {...own} />,
        ...(has.income !== false ? { income: (view) => <FundIncomeTab {...own} view={view} /> } : {}),
      },
      unsure,
      beside: <><HashArrival /><AssistantForReader><ForAssistant code={code} name={fund.name} /></AssistantForReader></>,
      // The overview leads with the ticker, as a company's does: "SPY · SPDR S&P 500 ETF Trust". So do the other tabs: "SPY Holdings".
      meta: ({ key, label }) => ({ title: key === 'overview' ? companyTitle({ ticker: code, name: fund.name }) : `${code} ${label}` }),
    }
  },
}

export default source
