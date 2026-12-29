import { offerFor } from '../../../lib/assistant-suggestions'
import { shortCompanyName } from '../../../lib/calendar-board'
import { destinationById, destinationHref, findDestinations, namedDestination } from '../../../lib/destinations'
import { DESTINATIONS, type Destination } from '../../../lib/page-map'
import { stockResearchTabs } from '../../stocks/stock-nav-config'
import type { AssistantPage, PagePlace } from '.'

const TABS = new Map<string, string>(stockResearchTabs(false).map(({ key, label }) => [key, label]))

/** A company, or a fund that has no page of its own (`OwnTabs`), with a company's tabs: the places are those of `lib/page-map.ts`. */
export const companyPage: AssistantPage = {
  address: /^\/stocks\/[^/]+/,
  read(pathname, { company, filedBy, ownTabs }) {
    if (ownTabs) return null
    const [, , ticker, page = ''] = pathname.split('/')
    const symbol = decodeURIComponent(ticker!).toUpperCase()
    const tab = TABS.has(page) ? page : 'overview'
    const kind = company?.kind ?? null
    const name = company?.name ?? symbol
    const places = DESTINATIONS.filter(({ kinds }) => !kind || kinds.includes(kind)).map((destination): PagePlace => ({
      id: destination.id, label: destination.label, part: TABS.get(destination.tab)!, href: destinationHref(symbol, destination), absent: !company,
    }))
    const placeOf = ({ id }: Destination) => places.find((place) => place.id === id)!
    return {
      context: {
        subject: `company:${symbol}`, noun: 'company', name, short: symbol,
        about: [{ label: 'Company', value: name }, { label: 'Ticker', value: symbol }, { label: 'Tab', value: tab }],
      },
      where: `${symbol} · ${TABS.get(tab)}`,
      ask: { long: shortCompanyName(name), short: symbol },
      places,
      find: (text) => findDestinations(text, kind).map(placeOf),
      named: (text) => {
        const destination = namedDestination(text, kind, { ticker: symbol, name })
        return destination && placeOf(destination)
      },
      offer: (at) => {
        const { places: offered, questions } = offerFor(tab, kind, at && destinationById(at.id), filedBy === symbol)
        return { places: offered.map(({ name, destination }) => ({ name, destination: placeOf(destination) })), questions }
      },
    }
  },
}
