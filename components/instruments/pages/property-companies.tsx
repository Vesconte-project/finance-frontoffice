'use client'

import Link from 'next/link'
import Placed, { type PlacedAt } from '@/components/instruments/Placed'
import { None } from '@/components/instruments/pages/country-figures'
import { CompanyList } from '@/components/instruments/pages/country-companies'
import { SourceWords } from '@/components/instruments/SourceLines'
import { buttonClass } from '@/components/ui/Button'
import { ROOM_COMPANIES } from '@/lib/instruments/country-rooms'
import { propertyNote, UNKNOWN_HERE, whyNoProperty, type PropertyCompanies } from '@/lib/instruments/property-companies'

const TITLE = 'Property companies', COLUMNS = ['name', 'value', 'change', 'dividendYield']

/** The listed property companies of a country, the largest first: the list of the Companies tab with one sector and fewer columns. `full` is where that one opens on the sector. */
export function PropertyCompaniesBlock({ id, full, companies, ...at }: Omit<PlacedAt<PropertyCompanies>, 'answer' | 'waiting'> & { id: string; full: string; companies: PlacedAt<PropertyCompanies>['answer'] }) {
  const of = { id, full, name: at.name, page: at.page }
  return <Placed {...at} title={TITLE} answer={companies} waiting={<None subject={TITLE} {...UNKNOWN_HERE} />} room={<Listed {...of} came={ROOM_COMPANIES} />}>{(came) => <Listed {...of} came={came} />}</Placed>
}

const Listed = ({ id, name, page, full, came }: { id: string; name: string; page: string; full: string; came: PropertyCompanies }) => (!came.opened ? <None subject={TITLE} reason="None listed" why={whyNoProperty(came)} /> : (
  <CompanyList
    id={id} name={name} page={page} first={came.opened.list} opens={came.opened.ask}
    beside={{ label: `Property companies of ${name}`, none: 'None listed.', columns: COLUMNS, note: (_, returns) => propertyNote(came, returns), foot: <SourceWords sources={came.sources} />, link: <Link prefetch={false} href={full} className={buttonClass({ variant: 'secondary', size: 'sm' })} data-analytics-id="country_property_companies">Full company list</Link> }}
  />
))
