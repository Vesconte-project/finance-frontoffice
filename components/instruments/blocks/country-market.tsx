'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import ChoiceLink from '@/components/ui/ChoiceLink'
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
import rooms from './CountryCompanies.module.css'
import styles from './Market.module.css'

/**
 * The stock market of a country over the years, with the index or the fund whose line it is. One that comes late keeps the
 * room it was given, as the blocks of its companies do. `waiting` is the whole place, for a backend that has no market yet.
 */
export function StockMarketChapter({ name, page, first, market, here, readings, more, waiting }: {
  name: string
  /** The address the reader is at. */
  page: string
  first: Promise<Answer<unknown>>
  market: Promise<Answer<CountryMarket | null>>
  /** The same, when it was here as the page was laid out. */
  here: Answer<CountryMarket | null> | null
  /** The card of the readings that are not the chart's, beside a chart that has none and where there is no chart. */
  readings: ReactNode
  /** The same readings, under those of the chart. */
  more: ReactNode
  waiting: ReactNode
}) {
  const label = 'Stock market', around = (inside: ReactNode, aside?: ReactNode) => <ResearchChapter id="stock-market" label={label} aside={aside}><div className={cn(styles.study, styles.told)}>{inside}</div></ResearchChapter>
  const inRoom = (inside: ReactNode) => <div className={cn(rooms.room, rooms.marketRoom)} data-kept={!here || undefined}>{inside}</div>
  return (
    <Answered answer={here ?? market} name={label} ticker={name} page={page} first={first} limit="instrument" minHeight="var(--notice)" around={(inside) => inRoom(around(inside))}>
      {(came) => {
        if (!came) return inRoom(waiting)
        const { view, value, follows, context, counted, apart, missing, money } = came
        if (view && value) {
          return inRoom(
            <InstrumentHero
              id="stock-market" label={label} view={view} context={context ?? undefined} counted={counted ?? undefined} readings={readings} more={more}
              about={<>
                {follows ? <span>{follows.fund ? 'Fund ' : ''}{follows.href ? <Link prefetch={false} href={follows.href} data-analytics-id="country_market_index">{follows.name}</Link> : follows.name} {formatInstrumentValue(value.value!, value.unit)}, {formatInstrumentDate(value.date)}</span> : null}
                {apart ? <span>{apart}</span> : null}
              </>}
            />,
          )
        }
        // What another money or another day may have keeps the chart's room, and what a country has none of is a line.
        return inRoom(around(
          <InstrumentPanel {...(missing === 'no_index' ? {} : { state: 'notice', minHeight: 'calc(var(--study-height) - var(--under))' })}>
            {missing === 'no_rate' && money
              ? <StatePrompt id="country.market.rate" params={{ name: moneyWords(money) }} actions={(copy) => <ChoiceLink chooses="currency" prefetch={false} href={withViewParam(page, 'currency', null)} className={buttonClass({ variant: 'primary', size: 'sm' })} data-analytics-id="country_market_own_money">{copy.primary}</ChoiceLink>} />
              : <MissingValue variant="label" subject={label} reason={WITHOUT_MARKET[missing ?? 'no_figures']} />}
          </InstrumentPanel>,
          readings,
        ))
      }}
    </Answered>
  )
}
