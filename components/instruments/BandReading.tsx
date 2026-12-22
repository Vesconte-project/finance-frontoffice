'use client'

import { Suspense, type ReactNode } from 'react'
import identityStyles from '@/components/stocks/StockTickerIdentity.module.css'
import MissingValue from '@/components/ui/MissingValue'
import { useViewParams } from '@/hooks/useViewValue'
import { changeTone, formatInstrumentChange, formatInstrumentDate, formatInstrumentRange, formatInstrumentValue } from '@/lib/instruments/format'
import { identityView } from '@/lib/instruments/identity-view'
import type { InstrumentIdentity } from '@/lib/instruments/view'
import { cn } from '@/lib/utils'
import styles from './InstrumentBand.module.css'

type Said = Pick<InstrumentIdentity, 'value' | 'change'>

/** What the band says under the page-wide choices of the address (`identity.views`). */
function Viewed({ identity, draw }: { identity: InstrumentIdentity; draw: (said: Said) => ReactNode }) {
  return draw(identityView(identity, useViewParams()))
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
          {formatInstrumentChange(change)} <span className={styles.period}>{change.period}{change.basis ? `, ${change.basis}` : ''}</span>
        </span>
      ) : null}
    </>
  ))
}

/** What day the main value belongs to. Usage: through `InstrumentBand`. */
export function BandDates({ identity }: { identity: InstrumentIdentity }) {
  return reading(identity, ({ value }) => (value ? (
    <span className={styles.dates}>
      {/* "Nov 2026" already reads as a month; "Close", "Daily rate" and "Monthly average" say what the figure is. */}
      <span className={value.dateLabel === 'Month' ? styles.wide : undefined}>{value.dateLabel} </span><time dateTime={value.date}>{formatInstrumentDate(value.date)}</time>
      {value.releasedOn ? <span className={styles.wide}>, released <time dateTime={value.releasedOn}>{formatInstrumentDate(value.releasedOn)}</time></span> : null}
    </span>
  ) : null))
}
