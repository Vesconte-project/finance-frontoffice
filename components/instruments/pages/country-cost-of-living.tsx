import { Suspense } from 'react'
import { BeingBuiltTab, Late, type RealBlocks } from '@/components/instruments/BeingBuiltPage'
import { CostInCountriesChapter, CostOfLivingBlock, CountryLineRoom } from '@/components/instruments/tabs/country'
import { BEING_BUILT, COST_OF_LIVING_ELSEWHERE } from '@/lib/instruments/being-built'
import type { CountryTab } from '@/lib/instruments/countries'
import { COST_MEASURES, hasAny } from '@/lib/instruments/country-figures'
import { comparedCountries, countryLine, electricityOf } from '@/lib/instruments/country-figures-source'
import { inHand } from '@/lib/instruments/events-source'

const TAB = BEING_BUILT.country['cost-of-living']
/** The first block of the tab, as it waits and as it is drawn. */
const LEVEL = { figure: 'price_level', height: 'clamp(16rem, 12rem + 14vw, 24rem)' } as const

/** Where no source covers the country, the tab says it once and lists the others. Until that is known only the first block has its place, so what stands never moves. */
export default async function CountryCostOfLiving({ id, name, page, known }: CountryTab) {
  const level = countryLine('price_level', id, known), { homes, companies: firms } = electricityOf(id, known), gas = countryLine('gas_homes', id, known), countries = comparedCountries(COST_MEASURES, known)
  const at = { name, page }, after = { ...at, first: level }, has = hasAny([level, homes, firms, gas])
  const others = async (unplaced?: true): Promise<RealBlocks> => { const here = await inHand(countries); return { others: { whole: (_, waiting) => <CostInCountriesChapter {...after} id={id} tab="cost-of-living" measures={COST_MEASURES} compared={here ?? countries} waiting={waiting} unplaced={unplaced} /> } } }
  const drawn = async () => {
    if (!(await has)) return <BeingBuiltTab tab={COST_OF_LIVING_ELSEWHERE} name={name} real={await others(true)} />
    const [levelHere, homesHere, firmsHere, gasHere] = await Promise.all([inHand(level), inHand(homes), inHand(firms), inHand(gas)])
    return (
      <BeingBuiltTab tab={TAB} name={name} real={{
        level: { blocks: { 'Price level': (waiting) => <CostOfLivingBlock {...at} {...LEVEL} line={levelHere ?? level} waiting={waiting} /> } },
        electricity: { blocks: {
          Homes: (waiting) => <CostOfLivingBlock {...after} title="Homes" figure="electricity_homes" line={homesHere ?? homes} waiting={waiting} />,
          Companies: (waiting) => <CostOfLivingBlock {...after} title="Companies" figure="electricity_companies" line={firmsHere ?? firms} waiting={waiting} />,
        } },
        gas: { blocks: { 'Gas for homes': (waiting) => <CostOfLivingBlock {...after} figure="gas_homes" line={gasHere ?? gas} waiting={waiting} /> } },
        ...(await others()),
      }} />
    )
  }
  if ((await inHand(has)) !== null) return drawn()
  return <Suspense fallback={<BeingBuiltTab tab={{ lead: TAB.lead, chapters: [] }} name={name} real={{ level: { blocks: { 'Price level': () => <CountryLineRoom {...LEVEL} /> } } }} />}><Late drawn={drawn()} /></Suspense>
}
