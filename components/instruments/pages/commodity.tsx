import { findBeingBuilt, tabsOfKind } from '@/components/instruments/BeingBuiltPage'
import CommodityCompanies from '@/components/instruments/pages/commodity-companies'
import CommodityEconomy from '@/components/instruments/pages/commodity-economy'
import CommodityOverview from '@/components/instruments/pages/commodity-overview'
import CommoditySupplyDemand from '@/components/instruments/pages/commodity-supply-demand'
import { TabCode } from '@/components/instruments/tabs/commodity'
import type { Answer } from '@/lib/instruments/answer'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { marketPage } from '@/lib/instruments/market-page'
import { coinMoney, findMarket, marketStudy, OWN_MONEY } from '@/lib/instruments/market-source'
import { isFront, monthlyOf, pricesChoice, type MarketLine } from '@/lib/instruments/markets'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'
import type { PageViews } from '@/lib/view-params'

/** The average of a month stays in its own money, so one that has nothing else takes no other. */
function choicesOf(lines: readonly MarketLine[], money: PageViews[number]): PageViews {
  const prices = pricesChoice(lines)
  return [...(lines.some(isFront) ? [money] : []), ...(prices ? [prices] : [])]
}

/** A commodity, by its front contract in the reader's money or by the average of each month. Neither is ever a return. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findMarket('commodity', slug)
  if (!found) return findBeingBuilt('commodity', slug)
  const codes = await coinMoney(), currency = { param: 'currency', own: OWN_MONEY, note: 'Daily price', ...(codes ? { codes } : {}) } as const
  const { id, name, study } = found, unread = !study, first = marketStudy({ id, kind: 'commodity', money: OWN_MONEY })
  // What it moved beside is measured from the average of each month.
  const byMonth = !study || study.lines.some((line) => !isFront(line))
  /** The line by month of the grade that is read, or null without one. Undefined while the lines are not known. */
  const monthOf = (grade?: string) => { if (!study) return undefined; const key = monthlyOf(study.lines, grade); return study.lines.find((line) => line.key === key) ?? null }
  /** Asks for a grade once it is known that there is one of that name. */
  const under = <T,>(grade: string | undefined, ask: (grade?: string) => Promise<Answer<T>>): Promise<Answer<T>> => (unread && grade
    ? first.then((came) => (came.state === 'ready' ? ask(pricesChoice(came.data.lines)?.options.find(({ value }) => value === grade)?.value) : came))
    : ask(grade))
  const { band, tab, overview } = marketPage('commodity', slug, found, {
    choices: study ? choicesOf(study.lines, currency) : [currency], open: unread ? ['grade'] : [],
    read: ({ currency = OWN_MONEY, grade }) => under(grade, (line) => marketStudy({ id, kind: 'commodity', money: currency, line })),
  })
  return {
    ...band,
    tabs: tabsOfKind(BEING_BUILT.commodity, name, {
      overview: (view) => CommodityOverview({ ...overview(view), lines: study?.lines ?? null, byMonth, monthOf, under }),
      'supply-demand': (view) => CommoditySupplyDemand(tab('supply-demand', view)),
      companies: (view) => CommodityCompanies(tab('companies', view)),
      economy: (view) => CommodityEconomy({ ...tab('economy', view), byMonth, monthOf }),
    }),
    ...(unread ? {
      awaited: { overview: [{ param: 'grade', label: 'Price', options: [{ value: '', label: 'Front contract' }] }] },
      later: first.then((came) => ({ overview: came.state === 'ready' ? choicesOf(came.data.lines, currency) : [] })),
    } : {}),
  }
}

const source: InstrumentSource = { kind: 'commodity', find, code: <TabCode /> }
export default source
