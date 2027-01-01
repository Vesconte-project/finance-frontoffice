'use client'

import Treemap from '@/components/charts/Treemap'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import { askWords, countedWords, countryMap, daysWords, leftWords, whyFew, type ListIn } from '@/lib/instruments/country-companies'
import { SHARES_IN_A_YEAR } from '@/lib/instruments/parts'
import styles from './CountryCompanies.module.css'
import { type Place, PART, TooFew, Block, isIn } from '@/components/instruments/blocks/company-block'
import { CompanyList } from '@/components/instruments/blocks/company-list'

/** The same map as tiles, at the width of the page. */
export function MarketTilesBlock(at: Place) {
  const title = 'Market by company'
  return (
    <Block {...at} title={title} room="tiles">
      {(came) => {
        const map = countryMap(came), period = isIn(came.list, 'change') ? 'in 1 year, with dividends' : undefined
        return map
          ? <InstrumentPanel title={title} meta={came.on ? daysWords(came.on) : undefined} note={['Area: share of market value.', countedWords(came.value), leftWords(came.list, ['change'])].filter(Boolean).join(' ')}><div className={styles.plain}><Treemap ariaLabel="Market by sector and company" groups={map.groups} smaller={map.smaller} period={period} strong={SHARES_IN_A_YEAR} /></div></InstrumentPanel>
          : <InstrumentPanel title={title}><TooFew of={title} came={came} /></InstrumentPanel>
      }}
    </Block>
  )
}

/** The part of the largest one, five and ten, each bar on the whole market. */
export function ConcentrationBlock(at: Place) {
  const title = 'Concentration'
  return (
    <Block {...at} title={title} room="largest">
      {(came) => (came.value.value === null ? <InstrumentPanel><TooFew of={title} came={came} /></InstrumentPanel> : (
        <InstrumentPanel meta={`Share of market value${came.on ? `, ${daysWords(came.on)}` : ''}`}>
          <RankedBars ariaLabel="Share of the largest companies" unit={PART} max={100} even rows={came.largest.map(({ companies, share }) => ({ key: String(companies), name: companies === 1 ? 'Largest company' : `Largest ${companies}`, value: share, ...(share === null ? { missing: whyFew(came.value, came.companies, companies) } : {}) }))} />
        </InstrumentPanel>
      ))}
    </Block>
  )
}

export function AllCompaniesBlock({ id, ...at }: Place<ListIn> & { id: string }) {
  return <Block {...at} title="All companies" room="list">{({ list, opens, missed }) => <CompanyList key={opens ? askWords(opens) : 'every'} missed={missed} id={id} name={at.name} page={at.page} first={list} opens={opens} />}</Block>
}
