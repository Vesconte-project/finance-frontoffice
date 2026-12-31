'use client'

import Link from 'next/link'
import { None } from '@/components/instruments/pages/country-figures'
import { Block, CompanyList } from '@/components/instruments/pages/country-companies'
import { SourceWords } from '@/components/instruments/SourceLines'
import { buttonClass } from '@/components/ui/Button'
import type { Answer } from '@/lib/instruments/answer'
import { propertyNote, UNKNOWN_HERE, whyNoProperty, type PropertyCompanies } from '@/lib/instruments/property-companies'

const TITLE = 'Property companies', COLUMNS = ['name', 'value', 'change', 'dividendYield']

/** The listed property companies of a country, the largest first: the list of the Companies tab with one sector and fewer columns. `full` is where that one opens on the sector. */
export function PropertyCompaniesBlock({ id, full, ...at }: {
  id: string
  name: string
  /** The address the reader is at. */
  page: string
  full: string
  /** The tab's first answer, which says for all of them that a limit is reached. */
  first: Promise<Answer<unknown>>
  companies: Promise<Answer<PropertyCompanies | null>>
  /** The same, when it was here as the page was laid out. */
  here: Answer<PropertyCompanies | null> | null
}) {
  return (
    <Block {...at} title={TITLE} room="property" waiting={<None subject={TITLE} {...UNKNOWN_HERE} />}>
      {(came) => (!came.opened ? <None subject={TITLE} reason="None listed" why={whyNoProperty(came)} /> : (
        <CompanyList
          id={id} name={at.name} page={at.page} first={came.opened.list} opens={came.opened.ask}
          beside={{ label: `Property companies of ${at.name}`, none: 'None listed.', columns: COLUMNS, note: (_, returns) => propertyNote(came, returns), foot: <SourceWords sources={came.sources} />, link: <Link prefetch={false} href={full} className={buttonClass({ variant: 'secondary', size: 'sm' })} data-analytics-id="country_property_companies">Full company list</Link> }}
        />
      ))}
    </Block>
  )
}
