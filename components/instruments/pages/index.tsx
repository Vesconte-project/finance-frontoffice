import { findBeingBuilt, tabsOfKind } from '@/components/instruments/BeingBuiltPage'
import IndexMembers from '@/components/instruments/pages/index-members'
import IndexOverview from '@/components/instruments/pages/index-overview'
import { TabCode } from '@/components/instruments/tabs/index'
import { mapAnswer } from '@/lib/instruments/answer'
import { BEING_BUILT, INDEX_IN_POINTS } from '@/lib/instruments/being-built'
import { fundMembers } from '@/lib/instruments/fund-source'
import { marketPage } from '@/lib/instruments/market-page'
import { findMarket, marketStudy, OWN_MONEY } from '@/lib/instruments/market-source'
import { dividendsChoice, levelSays } from '@/lib/instruments/markets'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'
import { viewDefault, viewValue, type TabChoices } from '@/lib/view-params'

/**
 * An index of shares, or one in points that is no price of shares: that one has its level, the falls of shares beside it and its own changes, and none of an index of shares.
 * When the figures come after the band, the page is laid out as that of an index of shares until its level or its falls and changes say which it is,
 * and the line of the address is asked for once the answer says that it has one.
 */
async function find(slug: string): Promise<InstrumentContent | null> {
  // Asked for beside the first figures, so that the block of an index without a list seldom comes after the page.
  const map = fundMembers(`index:${slug}`).then((came) => mapAnswer(came, (members) => members && members.map))
  const found = await findMarket('index', slug)
  if (!found) return findBeingBuilt('index', slug)
  const { id, name, study } = found, at = { id, kind: 'index', money: OWN_MONEY } as const, unread = !study, inPoints = study !== null && !study.shares, first = marketStudy(at)
  const lineAsked = (line: string | undefined) => first.then((came) => {
    const choice = came.state === 'ready' ? dividendsChoice(came.data.lines) : null, own = choice && viewValue(choice, line)
    return choice && own && own !== viewDefault(choice) ? marketStudy({ ...at, line: own }) : came
  })
  const choice = study && dividendsChoice(study.lines)
  const { band, tab, overview } = marketPage('index', slug, found, {
    choices: choice ? [choice] : [],
    open: unread ? ['figure'] : [],
    read: ({ figure }) => (unread ? lineAsked(figure) : marketStudy({ ...at, ...(figure ? { line: figure } : {}) })),
  })
  return {
    ...band,
    tabs: tabsOfKind(inPoints ? { overview: INDEX_IN_POINTS } : BEING_BUILT.index, name, {
      overview: (view) => IndexOverview({ ...overview(view), map, first: unread ? first : null, inPoints }),
      ...(inPoints ? {} : { members: (view) => IndexMembers(tab('members', view)) }),
    }),
    ...(unread ? {
      awaited: { overview: [{ param: 'figure', label: 'Dividends', options: [{ value: '', label: 'Without dividends' }] }] },
      // By its level alone: the holdings do not wait for its falls, which their tab has no use for.
      unsure: { members: first.then((came) => !levelSays(came)) },
      later: first.then((came): TabChoices => { const choice = came.state === 'ready' ? dividendsChoice(came.data.lines) : null; return choice ? { overview: [choice] } : {} }),
    } : {}),
  }
}

const source: InstrumentSource = { kind: 'index', find, code: <TabCode /> }
export default source
