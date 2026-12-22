import ViewControls from '@/components/charts/ViewControls'
import type { InstrumentBoard, InstrumentBoards } from '@/lib/qa/instruments/board'
import { countryIdentity, type CountrySlug } from '@/lib/qa/instruments/country'
import { countryViews } from './country-choices'
import { CountryCalendarTab, CountryCompaniesTab, CountryOverviewTab } from './country-tabs'

function board(slug: CountrySlug): InstrumentBoard {
  const { currency, beside, known } = countryViews(slug)
  return {
    identity: countryIdentity(slug),
    control: <ViewControls views={[currency, beside, known]} />,
    tabs: {
      overview: () => <CountryOverviewTab slug={slug} />,
      companies: () => <CountryCompaniesTab slug={slug} />,
      calendar: () => <CountryCalendarTab slug={slug} />,
    },
  }
}

/** A small country inside the euro, and a large one with its own money and central bank. */
const boards: InstrumentBoards = { portugal: board('portugal'), japan: board('japan') }

export default boards
