import type { InstrumentContent, InstrumentContents } from '@/lib/instruments/page'
import { exampleSource } from '@/components/instruments/examples/source'
import { countryIdentity, countryTabChoices, type CountrySlug } from '@/lib/instruments/examples/country'
import { CountryCalendarTab, CountryCompaniesTab, CountryOverviewTab } from './country-tabs'

function page(slug: CountrySlug): InstrumentContent {
  return {
    identity: countryIdentity(slug), choices: countryTabChoices(slug),
    tabs: {
      overview: () => <CountryOverviewTab slug={slug} />,
      companies: () => <CountryCompaniesTab slug={slug} />,
      calendar: () => <CountryCalendarTab slug={slug} />,
    },
  }
}

/** A small country inside the euro, and a large one with its own money and central bank. */
const pages: InstrumentContents = { portugal: page('portugal'), japan: page('japan') }

export default exampleSource('country', pages)
