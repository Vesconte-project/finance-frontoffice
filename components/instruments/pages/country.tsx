import { findBeingBuilt, tabsOfKind } from '@/components/instruments/BeingBuiltPage'
import CountryCalendar from '@/components/instruments/pages/country-calendar'
import CountryCompanies from '@/components/instruments/pages/country-companies'
import CountryCostOfLiving from '@/components/instruments/pages/country-cost-of-living'
import CountryOverview from '@/components/instruments/pages/country-overview'
import CountryProperty from '@/components/instruments/pages/country-property'
import { TabCode } from '@/components/instruments/tabs/country'
import { BeingBuiltBadge } from '@/components/ui/BeingBuilt'
import type { Answer } from '@/lib/instruments/answer'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import { figureChoice, isFigure, WITHOUT_MARKET } from '@/lib/instruments/countries'
import { countryMarket, countryStudy, findCountry } from '@/lib/instruments/country-source'
import { inHand } from '@/lib/instruments/events-source'
import { instrumentHref } from '@/lib/instruments/href'
import { INSTRUMENT_KINDS } from '@/lib/instruments/kinds'
import { coinMoney } from '@/lib/instruments/market-source'
import type { InstrumentContent, InstrumentSource, TabView } from '@/lib/instruments/page'
import type { BandFigures } from '@/lib/instruments/view'
import { viewDefault, viewValue, type TabChoices } from '@/lib/view-params'

/** Every figure is the backend's. The tabs are the ones `being-built.ts` describes, in the order of `kinds.ts`. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findCountry(slug)
  if (!found) return findBeingBuilt('country', slug)
  const { id, name, study, late } = found, choice = figureChoice(study?.lines), without = study !== null && !study.lines.length, bare = without && !study.opens
  /** The market in its own money, which says what that is. The money is a choice only where there is one. */
  const own = countryMarket(id, null), [market, codes] = await Promise.all([inHand(own), inHand(coinMoney())])
  const moneyOf = (first: string, codes: readonly string[] | null) => ({ param: 'currency' as const, own: first, note: 'Stock market', ...(codes ? { codes } : {}) })
  const counted = study?.opens?.money ? moneyOf(study.opens.money, await coinMoney()) : null
  const choicesOf = (came: Awaited<typeof own>, offered: readonly string[] | null): TabChoices => ({ overview: [choice, ...(came.state === 'ready' && came.data?.money ? [moneyOf(came.data.money, offered)] : [])] })
  /** What the band of a page that opens on the market says in the money of the address. */
  const marketIn = async (asked: string): Promise<Answer<BandFigures>> => {
    const came = await (asked === counted?.own ? own : countryMarket(id, asked))
    if (came.state !== 'ready') return came
    // Without a figure it says why, on the day of the one in its own money.
    const missing = came.data?.missing, none = missing && study!.value ? { ...study!.value, value: null, missing: WITHOUT_MARKET[missing] } : null
    return { state: 'ready', data: { value: came.data?.value ?? none, change: came.data?.change ? { ...came.data.change, basis: came.data.context ?? undefined } : null, line: study!.line } }
  }
  /** The figure of the address, the same on every tab. `other`: null for the one the page opens on. */
  const figureIn = (view: TabView) => {
    const asked = viewValue(choice, view.figure), figure = isFigure(asked) ? asked : 'output', other = asked === viewDefault(choice) ? null : figure
    return { asked, figure, other }
  }
  /** What every tab is given: the day and the money of the address are the same on all of them. */
  const tab = (key: string, view: TabView) => ({ id, name, page: instrumentHref('country', slug, key), known: view.known ?? null, money: /^[A-Z]{3}$/.test(view.currency ?? '') ? view.currency! : null })
  return {
    identity: { kind: 'country', name, code: null, line: study?.line || INSTRUMENT_KINDS.country.label, value: study?.value ?? null, change: study?.change ?? null, follows: counted ?? choice, late },
    says: (view) => { if (counted) { const option = viewValue(counted, view.currency); return { option, study: marketIn(option) } } const { asked, other } = figureIn(view); return { option: asked, study: countryStudy(id, other) } },
    // Here as the page is laid out, the money is in the band from the start. One that comes after finds its place kept.
    ...(market?.state === 'ready' && codes ? { choices: choicesOf(market, codes) } : {
      choices: { overview: [choice] },
      later: Promise.all([own, coinMoney()]).then(([came, offered]) => choicesOf(came, offered)),
      awaited: { overview: [moneyOf('USD', null)] },
    }),
    tabs: tabsOfKind(BEING_BUILT.country, name, {
      overview: (view) => CountryOverview({ ...tab('overview', view), ...figureIn(view), own, lines: study?.lines ?? null, opens: Boolean(study?.opens) }),
      companies: (view) => CountryCompanies({ ...tab('companies', view), sector: view.sector, set: view.set }),
      property: (view) => CountryProperty({ ...tab('property', view), companies: instrumentHref('country', slug, 'companies'), view }),
      'cost-of-living': (view) => CountryCostOfLiving(tab('cost-of-living', view)),
      calendar: (view) => CountryCalendar({ ...tab('calendar', view), own }),
    }),
    ...(bare ? { mark: <BeingBuiltBadge />, description: `${name}: none of the sources has a figure of its economy.` } : {}),
  }
}

const source: InstrumentSource = { kind: 'country', find, code: <TabCode /> }
export default source
