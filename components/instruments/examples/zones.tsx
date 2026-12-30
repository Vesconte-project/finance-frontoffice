import { cache } from 'react'
import SeriesChart from '@/components/charts/SeriesChart'
import { BeingBuiltTab } from '@/components/instruments/BeingBuiltPage'
import { OtherCountries, Regions } from '@/components/instruments/country/Regions'
import styles from '@/components/instruments/country/Regions.module.css'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { HomePricesChapter, HomesAndIncomesBlock, LoanRatesBlock, LoansAgreedBlock } from '@/components/instruments/pages/country-property'
import { SourceWords } from '@/components/instruments/SourceLines'
import type { Answer } from '@/lib/instruments/answer'
import { BEING_BUILT, blocksOf, isChapter, type BuiltChapter, type BuiltTab } from '@/lib/instruments/being-built'
import { COMMERCIAL, COSTS_ELSEWHERE, ELECTRICITY, INCOMES, INVESTMENT, LENT, PRICE_LEVEL, PRICES, PROPERTY_ELSEWHERE, RATES, REGIONS, TAXES, type Line } from '@/lib/instruments/examples/zones'
import type { InstrumentContent } from '@/lib/instruments/page'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'

const chapter = (id: string, title: string, says: string, titles: readonly string[] = [title]): BuiltChapter => ({ id, title, panels: titles.map((one) => ({ title: one, says, height: { phone: 180, wide: 240 } })) })
const today = BEING_BUILT.country.property
/** A block as the tab has it now. */
function kept(id: string): BuiltChapter {
  const found = [...(isChapter(today.lead) ? [today.lead] : []), ...today.chapters.flat()].find((one) => one.id === id)
  if (!found) throw new Error(`No chapter «${id}» in ${blocksOf(today).map(({ title }) => title).join(', ')}`)
  return found
}
/** The Property tab in its new order: homes, then places, what homes cost and the loans on them, what is sold and built, other property, the state, other countries. */
const PROPERTY: BuiltTab = {
  lead: kept('prices'),
  chapters: [
    chapter('regions', 'Regions', 'Homes, people, income and short lets in each region, on a map and in a list.'),
    [kept('incomes'), kept('rates')],
    [kept('average'), kept('payment')],
    [kept('types'), kept('share')],
    kept('loans'),
    [kept('sold'), kept('licensed')],
    chapter('commercial', 'Offices, shops and industry', 'What commercial property was sold for, year by year, beside homes.'),
    [chapter('investment', 'Public investment', 'What the state spends on lasting things, year by year.'), chapter('taxes', 'Property taxes', 'What yearly taxes on land and buildings bring in.')],
    chapter('others', 'Other countries', 'House prices, public investment and property taxes of each country.'),
    kept('companies'),
  ],
}
const COSTS: BuiltTab = {
  lead: chapter('level', 'Price level', 'What the same things cost here and across the EU, year by year.'),
  chapters: [
    chapter('electricity', 'Electricity', 'What homes and companies pay for electricity.', ['Homes', 'Companies']),
    chapter('others', 'Other countries', 'Prices, housing and electricity of each country.'),
  ],
}

const Drawn = ({ line, title, label, height }: { line: Line; title?: string; label: string; height?: string }) => (
  <InstrumentPanel title={title} meta={line.meta} note={<>{line.note ? <span className={styles.foot}>{line.note}</span> : null}<SourceWords sources={line.sources} /></>}>
    <SeriesChart ariaLabel={label} series={line.series} unit={line.unit} headline={line.ranges ? 'return' : 'level'} fill="none" ranges={line.ranges} defaultRange="All" domain={line.domain} height={height} reference={line === PRICE_LEVEL ? { value: 100, label: 'EU average' } : undefined} />
  </InstrumentPanel>
)

const ready = <T,>(data: T): Answer<T | null> => ({ state: 'ready', data })
const zonesPath = (slug: string) => `/qa/instruments/zones/${slug}`
export { zonesPath }

/** Portugal with the blocks of what a place costs and how it changed, on published figures; its other tabs only keep their place. Null wherever the gallery is closed. */
export const findZones = cache((slug: string): InstrumentContent | null => {
  if (!stateGalleryEnabled() || slug !== 'portugal') return null
  const name = 'Portugal', at = { name, page: zonesPath(slug) }
  return {
    identity: { kind: 'country', name, code: null, line: 'Country', value: null, change: null },
    tabs: {
      ...Object.fromEntries(Object.entries(BEING_BUILT.country).map(([key, tab]) => [key, () => <BeingBuiltTab tab={tab} name={name} />])),
      property: () => (
        <BeingBuiltTab tab={PROPERTY} name={name} real={{
          prices: { whole: () => <HomePricesChapter {...at} prices={ready(PRICES)} /> },
          regions: { whole: () => <Regions view={REGIONS} /> },
          incomes: { blocks: { 'Prices and incomes': () => <HomesAndIncomesBlock {...at} incomes={ready(INCOMES)} /> } },
          rates: { blocks: { 'Loan rates': () => <LoanRatesBlock {...at} rates={ready(RATES)} /> } },
          loans: { blocks: { 'New home loans': () => <LoansAgreedBlock {...at} loans={ready(LENT)} /> } },
          commercial: { blocks: { 'Offices, shops and industry': () => <Drawn line={COMMERCIAL} label="Prices of commercial property and of homes" /> } },
          investment: { blocks: { 'Public investment': () => <Drawn line={INVESTMENT} label="Public investment" /> } },
          taxes: { blocks: { 'Property taxes': () => <Drawn line={TAXES} label="Property taxes" /> } },
          others: { whole: () => <OtherCountries name={name} measures={PROPERTY_ELSEWHERE} /> },
        }} />
      ),
      'cost-of-living': () => (
        <BeingBuiltTab tab={COSTS} name={name} real={{
          level: { blocks: { 'Price level': () => <Drawn line={PRICE_LEVEL} label="Prices against the EU average" height="clamp(16rem, 12rem + 14vw, 24rem)" /> } },
          electricity: { blocks: { Homes: () => <Drawn title="Homes" line={ELECTRICITY.homes} label="Electricity prices for homes" />, Companies: () => <Drawn title="Companies" line={ELECTRICITY.companies} label="Electricity prices for companies" /> } },
          others: { whole: () => <OtherCountries name={name} measures={COSTS_ELSEWHERE} /> },
        }} />
      ),
    },
  }
})
