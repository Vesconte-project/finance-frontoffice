'use client'

import { Suspense, type ReactNode } from 'react'
import identityStyles from '@/components/stocks/StockTickerIdentity.module.css'
import MissingValue from '@/components/ui/MissingValue'
import { useTabSaid } from '@/components/instruments/OfferedChoices'
import { useViewParams } from '@/hooks/useViewValue'
import { changeTone, formatInstrumentChange, formatInstrumentDate, formatInstrumentRange, formatInstrumentValue } from '@/lib/instruments/format'
import { identityView } from '@/lib/instruments/identity-view'
import type { InstrumentChange, InstrumentIdentity } from '@/lib/instruments/view'
import { viewDefault, viewValue } from '@/lib/view-params'
import { cn } from '@/lib/utils'
import styles from './InstrumentBand.module.css'

type Said = Pick<InstrumentIdentity, 'value' | 'change' | 'through'> & { line?: string; held?: boolean }

/** What the band says under the page-wide choices of the address (`identity.views`). */
function Viewed({ identity, draw }: { identity: InstrumentIdentity; draw: (said: Said) => ReactNode }) {
  return draw(identityView(identity, useViewParams()))
}

/** A figure of the usual length, never seen: it holds the place of one whose length is not known yet. */
const PLACE: Said = {
  value: { value: 1, unit: { kind: 'rate', currency: 'USD' }, dateLabel: 'Daily rate', date: '2026-01-01' },
  change: { value: 1, unit: 'percent', period: 'since Jan 1, 2026', tone: 'neutral' },
}
/** Until the tab says its figures, the default's keep their place, unseen. */
const onTheirWay = (identity: InstrumentIdentity): Said => ({ ...identity, value: identity.value ?? PLACE.value, change: identity.change ?? PLACE.change, held: true })

/** What the tab says of the option in the address. Until it does, only the default's figures are known. */
function Followed({ identity, follows, draw }: { identity: InstrumentIdentity; follows: NonNullable<InstrumentIdentity['follows']>; draw: (said: Said) => ReactNode }) {
  const params = useViewParams(), option = follows === 'tab' ? null : viewValue(follows, params?.get(follows.param)), said = useTabSaid()
  return draw(said && said.option === option ? said : follows === 'tab' || (identity.value && option === viewDefault(follows)) ? identity : onTheirWay(identity))
}

/** Without views it stays plain markup; with them the default stands until the address is read. */
function reading(identity: InstrumentIdentity, draw: (said: Said) => ReactNode) {
  if (identity.follows) return <Suspense fallback={draw(identity.follows === 'tab' || identity.value ? identity : onTheirWay(identity))}><Followed identity={identity} follows={identity.follows} draw={draw} /></Suspense>
  return identity.views ? <Suspense fallback={draw(identity)}><Viewed identity={identity} draw={draw} /></Suspense> : draw(identity)
}

function Change({ change, basis = true, held }: { change: InstrumentChange; basis?: boolean; held?: boolean }) {
  return (
    <span className={cn(identityStyles.delta, styles.change, held && styles.held)} data-tone={changeTone(change.value, change.tone)}>
      {formatInstrumentChange(change)} <span className={styles.period}>{change.period}{basis && change.basis ? `, ${change.basis}` : ''}</span>
    </span>
  )
}

/** The code, the main value, `mark` beside it, and its change. Usage: through `InstrumentBand`. */
export function BandQuote({ identity, mark }: { identity: InstrumentIdentity; mark: ReactNode }) {
  const { name, code } = identity
  return reading(identity, ({ value, change, through, held }) => (
    <>
      {code || value ? <span className={cn(identityStyles.quoteLead, styles.quoteLead)}>
        {code ? <span className={identityStyles.tickerBadge}>{code}</span> : null}
        {value ? (
          <span className={cn(styles.value, held && styles.held)}>
            {value.lead ? <span className={styles.lead}>{value.lead}</span> : null}
            {value.value === null
              ? <MissingValue variant="label" subject={name} reason={value.missing ?? 'Not known'} />
              : (
                <strong className={identityStyles.price} data-instrument-value={held ? undefined : ''}>
                  {value.to === undefined ? formatInstrumentValue(value.value, value.unit) : formatInstrumentRange(value.value, value.to, value.unit)}
                </strong>
              )}
          </span>
        ) : null}
      </span> : null}
      {mark}
      {change ? <Change change={change} held={held} /> : null}
      {/* The basis is said once, after the last one. */}
      {through?.changes.map((item, index) => <Change key={item.period} change={item} basis={index === through.changes.length - 1} />)}
    </>
  ))
}

/** What the figures are. Usage: through `InstrumentBand`. */
export const BandLine = ({ identity }: { identity: InstrumentIdentity }) => reading(identity, ({ line }) => line ?? identity.line)

/** What day the main value belongs to. Usage: through `InstrumentBand`. */
export function BandDates({ identity }: { identity: InstrumentIdentity }) {
  return reading(identity, ({ value, through, held }) => (value ? (
    <span className={cn(styles.dates, held && styles.held)}>
      {/* "Nov 2026" already reads as a month; "Close", "Daily rate" and "Monthly average" say what the figure is. */}
      <span className={value.dateLabel === 'Month' ? styles.wide : undefined}>{value.dateLabel} </span><time dateTime={value.date}>{formatInstrumentDate(value.date)}</time>
      {value.releasedOn ? <span className={styles.wide}>, released <time dateTime={value.releasedOn}>{formatInstrumentDate(value.releasedOn)}</time></span> : null}
    </span>
  ) : through ? (
    <span className={styles.dates}><span className={styles.wide}>through </span>{through.name}, <span className={styles.wide}>{through.dateLabel} </span><time dateTime={through.date}>{formatInstrumentDate(through.date)}</time></span>
  ) : null))
}
