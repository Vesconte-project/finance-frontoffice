import { offerFor } from '../../../lib/assistant-suggestions'
import { shortCompanyName } from '../../../lib/calendar-board'
import { destinationById, destinationHref, findDestinations, namedDestination } from '../../../lib/destinations'
import { DESTINATIONS, placeOn, type CompanyKind, type Destination } from '../../../lib/page-map'
import { readInstrumentPath } from '../../../lib/instruments/href'
import { companyTabs, INSTRUMENT_KINDS } from '../../../lib/instruments/kinds'
import type { AssistantPage, PagePlace } from '.'

/** The page of a company or of a fund: the places are those of `lib/page-map.ts`. */
function listingPage(kind: CompanyKind): AssistantPage {
  const fund = kind === 'fund', { basePath, tabs } = INSTRUMENT_KINDS[fund ? 'fund' : 'company'], noun = fund ? 'fund' : 'company'
  const names = new Map<string, string>((fund ? tabs : companyTabs(false)).map(({ key, label }) => [key, label])), here = DESTINATIONS.filter(({ kinds }) => kinds.includes(kind))
  return {
    address: new RegExp(`^${basePath}/[^/]+`),
    read(pathname, { company, filedBy }) {
      const { slug: symbol, tab: at } = readInstrumentPath(pathname)!
      const tab = at !== null && names.has(at) ? at : 'overview'
      const known = company?.known ?? false, name = company?.name ?? symbol
      const places = here.map((destination): PagePlace => ({
        id: destination.id, label: destination.label, part: names.get(placeOn(destination, kind).tab)!, href: destinationHref(symbol, destination, kind), absent: !company,
      }))
      const placeOf = ({ id }: Destination) => places.find((place) => place.id === id)!
      return {
        context: {
          subject: `${noun}:${symbol}`, noun, name, short: symbol,
          about: [{ label: fund ? 'Fund' : 'Company', value: name }, { label: 'Ticker', value: symbol }, { label: 'Tab', value: tab }],
        },
        where: `${symbol} · ${names.get(tab)}`,
        ask: { long: shortCompanyName(name), short: symbol },
        places,
        find: (text) => findDestinations(text, kind).map(placeOf),
        named: (text) => {
          const destination = namedDestination(text, kind, { ticker: symbol, name })
          return destination && placeOf(destination)
        },
        offer: (at) => {
          const { places: offered, questions } = offerFor(tab, kind, at && destinationById(at.id), { known, filed: filedBy === symbol })
          return { places: offered.map(({ name, destination }) => ({ name, destination: placeOf(destination) })), questions }
        },
      }
    },
  }
}

export const companyPage = listingPage('equity')
export const fundPage = listingPage('fund')
