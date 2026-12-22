'use client'

import { Suspense, type ReactNode } from 'react'
import { useSearchParams } from 'next/navigation'
import identityStyles from '@/components/stocks/StockTickerIdentity.module.css'
import MissingValue from '@/components/ui/MissingValue'
import { changeTone, formatInstrumentChange, formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentIdentity } from '@/lib/instruments/view'
import { cn } from '@/lib/utils'
import styles from './InstrumentBand.module.css'

/**
 * The band's value, change and date. An identity with `views` shows the ones of the reader's
 * page-wide choices, read from the address; every other one shows its own.
 */
type Shown = Pick<InstrumentIdentity, 'name' | 'code' | 'value' | 'change'>

function Viewed({ identity, children }: { identity: InstrumentIdentity; children: (shown: Shown) => ReactNode }) {
  const asked = useSearchParams()
  const views = identity.views!
  const quote = views.quotes.find((item) => views.params.every((param, index) => (asked?.get(param) ?? null) === item.for[index]))
  return <>{children(quote ? { ...identity, value: quote.value, change: quote.change } : identity)}</>
}

function withViews(identity: InstrumentIdentity, draw: (shown: Shown) => ReactNode): ReactNode {
  return identity.views ? <Suspense fallback={draw(identity)}><Viewed identity={identity}>{draw}</Viewed></Suspense> : draw(identity)
}

function quote({ name, code, value, change }: Shown): ReactNode {
  if (!code && !value) return null
  return (
    <span className={identityStyles.quote} data-ticker-quote="">
      <span className={cn(identityStyles.quoteLead, styles.quoteLead)}>
        {code ? <span className={identityStyles.tickerBadge}>{code}</span> : null}
        {value ? (
          <span className={styles.value}>
            {value.lead ? <span className={styles.lead}>{value.lead}</span> : null}
            {value.value === null
              ? <MissingValue variant="label" subject={name} reason={value.missing ?? 'Not known'} />
              : <strong className={identityStyles.price} data-instrument-value="">{formatInstrumentValue(value.value, value.unit)}</strong>}
          </span>
        ) : null}
      </span>
      {change ? (
        <span className={cn(identityStyles.delta, styles.change)} data-tone={changeTone(change.value, change.tone)}>
          {formatInstrumentChange(change)} <span className={styles.period}>{change.period}</span>
        </span>
      ) : null}
    </span>
  )
}

function date({ value }: Shown): ReactNode {
  if (!value) return null
  // "Nov 2026" already reads as a month; "Close" and "Daily rate" say what the day is.
  const monthly = /^\d{4}-\d{2}$/.test(value.date)
  return (
    <span className={styles.dates}>
      <span className={monthly ? styles.wide : undefined}>{value.dateLabel} </span><time dateTime={value.date}>{formatInstrumentDate(value.date)}</time>
      {value.releasedOn ? <span className={styles.wide}>, released <time dateTime={value.releasedOn}>{formatInstrumentDate(value.releasedOn)}</time></span> : null}
    </span>
  )
}

export function BandQuote({ identity }: { identity: InstrumentIdentity }) {
  return withViews(identity, quote)
}

export function BandDate({ identity }: { identity: InstrumentIdentity }) {
  return withViews(identity, date)
}
