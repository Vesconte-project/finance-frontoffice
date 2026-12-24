import type { FundOverview, RelatedFunds } from '@/lib/instruments/fund'
import type { InstrumentContents, TabView } from '@/lib/instruments/page'
import { exampleSource } from '@/lib/instruments/examples/source'
import { QAWLD, QAWLD_CHOICES, QAWLD_EXPOSURE, QAWLD_HOLDINGS_IN, QAWLD_INCOME } from '@/lib/instruments/examples/fund'
import { QABND, QABND_CHOICES, QABND_HOLDINGS_IN } from '@/lib/instruments/examples/fund-bond'
import { AROUND_QABND, AROUND_QAWLD } from '@/lib/instruments/examples/related-funds'
import { Exposure, Holdings, Income, Overview } from './fund-lazy'

/** The reader's currency, when the tab offers it and the figures hold it. */
const moneyOf = (view: TabView, known: Readonly<Record<string, unknown>>) => (view.currency && Object.hasOwn(known, view.currency) ? view.currency : 'USD')

/** Only the figures in one currency go to the page. */
function overviewIn(currency: string, fund: FundOverview, around: RelatedFunds, itemName: string) {
  return <Overview code={fund.identity.code!} study={fund.study[currency]} moves={fund.moves} periods={fund.periods} inside={fund.inside[currency]} similar={fund.similar[currency]} related={around[currency]} itemName={itemName} />
}

const pages: InstrumentContents = {
  qawld: {
    identity: QAWLD.identity, choices: QAWLD_CHOICES,
    tabs: {
      overview: (view) => overviewIn(moneyOf(view, QAWLD.study), QAWLD, AROUND_QAWLD, 'Company'),
      holdings: (view) => <Holdings holdings={QAWLD_HOLDINGS_IN[moneyOf(view, QAWLD_HOLDINGS_IN)]} itemName="Company" />,
      exposure: () => <Exposure exposure={QAWLD_EXPOSURE} />,
      income: (view) => <Income income={QAWLD_INCOME[moneyOf(view, QAWLD_INCOME)]} />,
    },
  },
  qabnd: {
    identity: QABND.identity, choices: QABND_CHOICES,
    tabs: {
      overview: (view) => overviewIn(moneyOf(view, QABND.study), QABND, AROUND_QABND, 'Borrower'),
      holdings: (view) => <Holdings holdings={QABND_HOLDINGS_IN[moneyOf(view, QABND_HOLDINGS_IN)]} itemName="Bond" />,
    },
  },
}

export default exampleSource('fund', pages)
