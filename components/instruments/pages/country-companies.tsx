import type { ReactNode } from 'react'
import { BeingBuiltTab } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { AllCompaniesBlock, ConcentrationBlock, ForeignCompaniesBlock, MarketTilesBlock, OwnersBlock } from '@/components/instruments/tabs/country'
import { hasNothing, mapAnswer, type Answer } from '@/lib/instruments/answer'
import { BEING_BUILT } from '@/lib/instruments/being-built'
import type { CountryTab } from '@/lib/instruments/countries'
import { sectorOf, type ListIn } from '@/lib/instruments/country-companies'
import { countryCompanies, countryCompaniesIn } from '@/lib/instruments/country-source'
import { companiesOf } from '@/lib/instruments/dependence-source'
import { inHand } from '@/lib/instruments/events-source'
import { ownersOf } from '@/lib/instruments/study-lines-source'

export default async function CountryCompanies({ id, name, page, known, money, ...asked }: CountryTab & { /** What the list of the address opens on. */ sector?: string; set?: string }) {
  const answer = companiesOf(id, known), firms = countryCompanies(id, known, money), owners = ownersOf(id, known), sector = sectorOf(asked.sector), set = asked.set === 'listed' ? 'listed' : 'based'
  // The list opens on what the address names, and on every company, saying so, where that is empty or did not come.
  const listed: Promise<Answer<ListIn | null>> = sector === null && set === 'based' ? firms : countryCompaniesIn(id, known, money, sector, set).then((came): Answer<ListIn | null> | Promise<Answer<ListIn | null>> => (came.state === 'ready' && came.data?.list.count ? came : firms.then((all) => mapAnswer(all, (whole) => whole && { list: whole.list, missed: true }))))
  const [here, firmsHere, ownersHere, listedHere] = await Promise.all([inHand(answer), inHand(firms), inHand(owners), inHand(listed)])
  const at = { name, page, companies: firms, here: firmsHere }, after = { ...at, first: firms }
  return (
    <BeingBuiltTab
      tab={BEING_BUILT.country.companies} name={name}
      real={{
        lead: { blocks: { 'Market by company': (waiting) => <MarketTilesBlock {...at} waiting={waiting} /> } },
        ...(hasNothing(ownersHere) ? {} : { owners: { blocks: { Ownership: (waiting: ReactNode) => <OwnersBlock name={name} owners={ownersHere ?? owners} waiting={waiting} /> } } }),
        concentration: { blocks: { Concentration: (waiting) => <ConcentrationBlock {...after} waiting={waiting} /> } },
        list: { blocks: { 'All companies': (waiting) => <AllCompaniesBlock {...after} companies={listed} here={listedHere} id={id} waiting={waiting} /> } },
        outside: { blocks: { 'Foreign companies': (waiting) => <ForeignCompaniesBlock name={name} page={page} first={firms} answer={answer} here={here} waiting={waiting} /> } },
      }}
      foot={<SourceLines answers={[firms, owners]} />}
    />
  )
}
