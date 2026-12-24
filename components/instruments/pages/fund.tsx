import { isoCurrency } from '@/lib/display-currency'
import { mapAnswer, ready, type Answer } from '@/lib/instruments/answer'
import type { FundMembers } from '@/lib/instruments/fund-reader'
import { findFund, fundMembers, fundOverlap, fundRelated, fundStudy, fundThrough, moneyAsked } from '@/lib/instruments/fund-source'
import { instrumentHref } from '@/lib/instruments/href'
import type { InstrumentSource, TabView } from '@/lib/instruments/page'
import { Holdings, Overview } from './fund-lazy'

/** One fund, by its ticker and the currency it trades in. */
type Fund = { code: string; page: string; traded: string | null }

/** A list that was here when the page was found and is not any more did not load. */
const held = <Key extends keyof FundMembers>(answer: Answer<FundMembers | null>, key: Key): Answer<FundMembers[Key]> => (
  answer.state !== 'ready' ? answer : answer.data ? ready(answer.data[key]) : { state: 'failed' })

/** Each block is sent to the page as its answer comes: none waits for another. */
function FundOverviewTab({ code, page, traded, view }: Fund & { view: TabView }) {
  const money = moneyAsked(view.currency, traded), study = money.then((asked) => fundStudy(code, asked))
  return (
    <Overview
      code={code} page={page}
      study={study.then((answer) => mapAnswer(answer, ({ study, context }) => ({ study, context })))}
      inside={fundMembers(code).then((answer) => held(answer, 'map'))}
      // Prices that may not be shown are said once, by the first chapter.
      related={money.then((asked) => fundRelated(code, asked, traded)).then((answer) => (answer.state === 'refused' ? { state: 'ready', data: null } : answer))}
    />
  )
}

function FundHoldingsTab({ code, page }: Fund) {
  return (
    <Holdings
      code={code} page={page}
      holdings={fundMembers(code).then((answer) => held(answer, 'holdings'))}
      through={fundThrough(code)}
      overlap={fundOverlap(code)}
    />
  )
}

/** Funds, from the backend. The tabs a fund has are those whose figures are held: the other two of its kind wait for theirs. */
const source: InstrumentSource = {
  kind: 'fund',
  async find(slug) {
    const found = await findFund(slug)
    if (!found) return null
    const { fund, band } = found, code = fund.symbol, page = instrumentHref('fund', code)
    const traded = isoCurrency(fund.currency ?? (band.value && 'currency' in band.value.unit ? band.value.unit.currency : null))
    const own: Fund = { code, page, traded }
    return {
      identity: { kind: 'fund', name: fund.name, code, line: fund.line ?? 'Fund', ...band },
      ...(traded ? { choices: { overview: [{ param: 'currency' as const, own: traded, note: 'Traded price' }] } } : {}),
      tabs: {
        overview: (view) => <FundOverviewTab {...own} view={view} />,
        holdings: () => <FundHoldingsTab {...own} />,
      },
    }
  },
}

export default source
