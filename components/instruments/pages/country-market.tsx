'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import Answered from '@/components/instruments/Answered'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import StatePrompt from '@/components/ui/StatePrompt'
import type { Answer } from '@/lib/instruments/answer'
import { WITHOUT_MARKET, type CountryMarket } from '@/lib/instruments/countries'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { moneyWords } from '@/lib/instruments/money-words'
import { withViewParam } from '@/lib/view-params'
import { cn } from '@/lib/utils'
import styles from './Market.module.css'

/** The stock market of a country over the years, with the index or the fund whose line it is. `waiting` is the whole place, for a backend that has no market yet. */
export function StockMarketChapter({ name, page, first, market, readings, more, waiting }: {
  name: string
  /** The address the reader is at. */
  page: string
  first: Promise<Answer<unknown>>
  market: Promise<Answer<CountryMarket | null>>
  /** The card of the readings that are not the chart's, beside a chart that has none and where there is no chart. */
  readings: ReactNode
  /** The same readings, under those of the chart. */
  more: ReactNode
  waiting: ReactNode
}) {
  const label = 'Stock market', around = (inside: ReactNode, aside?: ReactNode) => <ResearchChapter id="stock-market" label={label} aside={aside}><div className={cn(styles.study, styles.told)}>{inside}</div></ResearchChapter>
  return (
    <Answered answer={market} name={label} ticker={name} page={page} first={first} limit="instrument" minHeight="var(--study-height)" around={around}>
      {(came) => {
        if (!came) return waiting
        const { view, value, follows, context, counted, apart, missing, money } = came
        if (view && value) {
          return (
            <InstrumentHero
              id="stock-market" label={label} view={view} context={context ?? undefined} counted={counted ?? undefined} defaultRange="10Y" readings={readings} more={more}
              about={<>
                {follows ? <span>{follows.fund ? 'Fund ' : ''}{follows.href ? <Link prefetch={false} href={follows.href} data-analytics-id="country_market_index">{follows.name}</Link> : follows.name} {formatInstrumentValue(value.value!, value.unit)}, {formatInstrumentDate(value.date)}</span> : null}
                {apart ? <span>{apart}</span> : null}
              </>}
            />
          )
        }
        // What another money or another day may have keeps the chart's room, and what a country has none of is a line.
        return around(
          <InstrumentPanel {...(missing === 'no_index' ? {} : { state: 'notice', minHeight: 'calc(var(--study-height) - var(--under))' })}>
            {missing === 'no_rate' && money
              ? <StatePrompt id="country.market.rate" params={{ name: moneyWords(money) }} actions={(copy) => <Link prefetch={false} href={withViewParam(page, 'currency', null)} className={buttonClass({ variant: 'primary', size: 'sm' })} data-analytics-id="country_market_own_money">{copy.primary}</Link>} />
              : <MissingValue variant="label" subject={label} reason={WITHOUT_MARKET[missing ?? 'no_figures']} />}
          </InstrumentPanel>,
          readings,
        )
      }}
    </Answered>
  )
}
