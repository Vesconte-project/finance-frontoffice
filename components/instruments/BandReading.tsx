'use client'

import { Suspense, type ReactNode } from 'react'
import { useSearchParams } from 'next/navigation'
import identityStyles from '@/components/stocks/StockTickerIdentity.module.css'
import MissingValue from '@/components/ui/MissingValue'
import { changeTone, formatInstrumentChange, formatInstrumentDate, formatInstrumentRange, formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentIdentity } from '@/lib/instruments/view'
import { cn } from '@/lib/utils'
import type { ViewParam } from '@/lib/view-params'
import styles from './InstrumentBand.module.css'

type Said = Pick<InstrumentIdentity, 'value' | 'change'>

/** What the band says under the page-wide choices of the address (`identity.views`). */
function Viewed({ identity, draw }: { identity: InstrumentIdentity; draw: (said: Said) => ReactNode }) {
  const params = useSearchParams()
  const [param, by] = Object.entries(identity.views ?? {}).find(([name, values]) => {
    const asked = params?.get(name)
    return asked ? Object.hasOwn(values, asked) : false
  }) ?? []
  return draw(param && by ? by[params!.get(param as ViewParam)!] : identity)
}

/** Without views it stays plain markup; with them the default stands until the address is read. */
function reading(identity: InstrumentIdentity, draw: (said: Said) => ReactNode) {
  return identity.views ? <Suspense fallback={draw(identity)}><Viewed identity={identity} draw={draw} /></Suspense> : draw(identity)
}

/** The code, the main value and its change. Usage: through `InstrumentBand`. */
export function BandQuote({ identity }: { identity: InstrumentIdentity }) {
  const { name, code } = identity
  return reading(identity, ({ value, change }) => (
    <>
      <span className={cn(identityStyles.quoteLead, styles.quoteLead)}>
        {code ? <span className={identityStyles.tickerBadge}>{code}</span> : null}
        {value ? (
          <span className={styles.value}>
            {value.lead ? <span className={styles.lead}>{value.lead}</span> : null}
            {value.value === null
              ? <MissingValue variant="label" subject={name} reason={value.missing ?? 'Not known'} />
              : (
                <strong className={identityStyles.price} data-instrument-value="">
                  {value.to === undefined ? formatInstrumentValue(value.value, value.unit) : formatInstrumentRange(value.value, value.to, value.unit)}
                </strong>
              )}
          </span>
        ) : null}
      </span>
      {change ? (
        <span className={cn(identityStyles.delta, styles.change)} data-tone={changeTone(change.value, change.tone)}>
          {formatInstrumentChange(change)} <span className={styles.period}>{change.period}</span>
        </span>
      ) : null}
    </>
  ))
}

/** What day the main value belongs to. Usage: through `InstrumentBand`. */
export function BandDates({ identity }: { identity: InstrumentIdentity }) {
  return reading(identity, ({ value }) => (value ? (
    <span className={styles.dates}>
      {/* "Nov 2026" already reads as a month; "Close" and "Daily rate" say what the day is. */}
      <span className={/^\d{4}-\d{2}$/.test(value.date) ? styles.wide : undefined}>{value.dateLabel} </span><time dateTime={value.date}>{formatInstrumentDate(value.date)}</time>
      {value.releasedOn ? <span className={styles.wide}>, released <time dateTime={value.releasedOn}>{formatInstrumentDate(value.releasedOn)}</time></span> : null}
    </span>
  ) : null))
}
