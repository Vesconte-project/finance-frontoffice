import { namedDestination } from './destinations'
import type { CompanyKind, Destination, DestinationTab } from './page-map'

type Offer = {
  /** Places by the name a reader would type; the one they are on gives way to the next. */
  places: readonly string[]
  /** Questions the assistant's tools can answer: reported figures and filings. */
  questions: readonly string[]
}

const MOST_PLACES = 5
const FILINGS = 'events.documents'

/** For a fund, only the places that hold something; the chapters still being built stay out, and its filings when it has none. */
const FUND: Offer = {
  places: ['Price', 'Technicals', 'Rankings', 'Filings'],
  questions: ['What did it file last?', 'What did it file this year?'],
}

/** What the assistant offers on each tab before anything is asked. */
export const OFFERS: Record<CompanyKind, Record<DestinationTab, Offer>> = {
  equity: {
    overview: {
      places: ['Revenue', 'Margins', 'Debt', 'Valuation', 'Dividends', 'Filings'],
      questions: ['How fast is revenue growing?', 'How much cash does it bring in?', 'How was the last quarter?'],
    },
    fundamentals: {
      places: ['Margins', 'Debt', 'Dividends', 'Valuation', 'Filings', 'Buybacks'],
      questions: ['How did the margin change?', 'Does cash cover the debt?', 'Is growth slowing down?'],
    },
    financials: {
      places: ['Revenue', 'Margins', 'Cash flow', 'Debt', 'Filings', 'Earnings'],
      questions: ['What are its largest costs?', 'How did net income change?', 'How much tax does it pay?'],
    },
    valuation: {
      places: ['Revenue', 'Margins', 'Cash flow', 'Earnings', 'Filings', 'Rankings'],
      questions: ['How fast is net income growing?', 'How much free cash flow is there?', 'Did the share count change?'],
    },
    rankings: {
      places: ['Revenue', 'Margins', 'Valuation', 'Debt', 'Technicals', 'Dividends'],
      questions: ['How fast is revenue growing?', 'How did the margin change?', 'Does cash cover the debt?'],
    },
    events: {
      places: ['Next earnings', 'Earnings', 'Filings', 'Dividends', 'Price', 'Revenue'],
      questions: ['What did it file last?', 'How was the last quarter?', 'When was its last annual report filed?'],
    },
    relationships: {
      places: ['Business', 'Price', 'Revenue', 'Valuation', 'Rankings', 'Events'],
      questions: ['How large is its revenue?', 'What is its operating margin?', 'How much debt does it have?'],
    },
    business: {
      places: ['Revenue', 'Costs', 'Margins', 'Owners', 'Peers', 'Filings'],
      questions: ['How much revenue does it make?', 'What are its largest costs?', 'How did net income change?'],
    },
    ownership: {
      places: ['Buybacks', 'Share count', 'Dividends', 'Debt', 'Cash flow', 'Price'],
      questions: ['How much went to buybacks?', 'Did the share count change?', 'How much did it pay in dividends?'],
    },
    methodology: {
      places: ['Price', 'Revenue', 'Valuation', 'Rankings', 'Filings', 'Sources'],
      questions: ['How recent are its figures?', 'What did it file last?', 'How was the last quarter?'],
    },
  },
  fund: {
    overview: FUND,
    fundamentals: FUND,
    financials: FUND,
    valuation: FUND,
    rankings: FUND,
    events: FUND,
    relationships: FUND,
    business: FUND,
    ownership: FUND,
    methodology: FUND,
  },
}

export type OfferedPlace = { name: string; destination: Destination }

/**
 * What to offer on a tab, without the place the reader is at. Until the kind of company is known,
 * only the places every company has. `filed` says that a fund has filings to show.
 */
export function offerFor(tab: string, kind: CompanyKind | null, at: Destination | null, filed = false): { places: OfferedPlace[]; questions: readonly string[] } {
  const offers = OFFERS[kind ?? 'equity']
  const { places, questions } = offers[tab as DestinationTab] ?? offers.overview
  // All that can be asked of a fund is in its filings.
  const without = kind === 'fund' && !filed
  return {
    places: places
      .map((name) => ({ name, destination: namedDestination(name, kind ?? 'equity')! }))
      .filter(({ destination }) => destination !== at && !(without && destination.id === FILINGS) && (kind !== null || destination.kinds.length === 2))
      .slice(0, MOST_PLACES),
    questions: kind && !without ? questions : [],
  }
}
