import { offerFor } from '../../../lib/assistant-suggestions'
import { shortCompanyName } from '../../../lib/calendar-board'
import { destinationById, destinationHref, findDestinations, namedDestination } from '../../../lib/destinations'
import { DESTINATIONS, type Destination } from '../../../lib/page-map'
import { readInstrumentPath } from '../../../lib/instruments/href'
import { companyTabs, INSTRUMENT_KINDS } from '../../../lib/instruments/kinds'
import type { AssistantPage, PagePlace } from '.'

const TABS = new Map<string, string>(companyTabs(false).map(({ key, label }) => [key, label]))

/** A company, or a fund that has no page of its own (`OwnTabs`), with a company's tabs: the places are those of `lib/page-map.ts`. */
export const companyPage: AssistantPage = {
  address: new RegExp(`^${INSTRUMENT_KINDS.company.basePath}/[^/]+`),
  read(pathname, { company, filedBy, ownTabs }) {
    if (ownTabs) return null
    const { slug: symbol, tab: at } = readInstrumentPath(pathname)!
    const tab = at !== null && TABS.has(at) ? at : 'overview'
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
