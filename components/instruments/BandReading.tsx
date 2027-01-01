'use client'

import { Fragment, Suspense, use, type ReactNode } from 'react'
import identityStyles from '@/components/stocks/StockTickerIdentity.module.css'
import MissingValue from '@/components/ui/MissingValue'
import { useTabSaid } from '@/components/instruments/OfferedChoices'
import { useViewParams } from '@/hooks/useViewValue'
import { changeTone, formatInstrumentChange, formatInstrumentDate, formatInstrumentRange, formatInstrumentValue } from '@/lib/instruments/format'
import { identityView } from '@/lib/instruments/identity-view'
import { INSTRUMENT_KINDS } from '@/lib/instruments/kinds'
import type { InstrumentChange, InstrumentIdentity } from '@/lib/instruments/view'
import { viewOption, type PageViews } from '@/lib/view-params'
import { cn } from '@/lib/utils'
import styles from './InstrumentBand.module.css'

type Said = Pick<InstrumentIdentity, 'value' | 'change' | 'through'> & { /** Null while it is on its way. */ line?: string | null; /** Its figures are on their way: their place is kept. */ awaited?: boolean }

/** What the band says under the page-wide choices of the address (`identity.views`). */
function Viewed({ identity, draw }: { identity: InstrumentIdentity; draw: (said: Said) => ReactNode }) {
  return draw(identityView(identity, useViewParams()))
}

/** How long a figure, its change and its day usually read, in digits, and the line of a kind that is only known with its figures, in letters. A bank's rate is short, and its change says since when; a fund's is a share price, and its change says what it counts. */
type Usual = { value: number; change: number; dates: number; line?: number; /** What a change that comes after the page reads like: the same words break into the same lines, whatever the width of a letter. */ words?: string }
const USUAL: Usual = { value: 14, change: 25, dates: 20 }, USUAL_OF: Partial<Record<InstrumentIdentity['kind'], Usual>> = { 'central-bank': { ...USUAL, value: 5, change: 37 }, fund: { value: 7, change: 29, dates: 15, words: '+0.00% in 1 day, with payouts' }, macro: { ...USUAL, line: 64 } }

/** The room of a figure on its way, as wide as the default's, or as a usual one while that is not known either. It says nothing. */
const Room = ({ className, like, usual }: { className?: string; like: number | null; usual: number }) =>
  <span className={cn(className, styles.room)} style={{ inlineSize: `${like ?? usual}ch` }} aria-hidden="true" />

/** The room of a line on its way: one for each of its words, so that it takes as many lines as they would. A letter is narrower than a digit. */
const Words = ({ letters }: { letters: number }) => Array.from({ length: Math.ceil(letters / 6) }, (_, word) => <Fragment key={word}> <Room like={4.2} usual={0} /></Fragment>)

/** What the tab says of the option in the address. Until it does, only the default's figures are known, and nothing of them is written for another. An option whose figures did not come has no place for them, and says only what kind the page is. */
function Followed({ identity, follows, draw }: { identity: InstrumentIdentity; follows: NonNullable<InstrumentIdentity['follows']>; draw: (said: Said) => ReactNode }) {
  const params = useViewParams(), said = useTabSaid(), views = follows === 'tab' ? null : [follows].flat() as PageViews, option = views && viewOption(views, (param) => params?.get(param))
  const told = said?.option === option ? said : null, own = !views || option === viewOption(views, () => null)
  if (told) return draw(told.figures ?? (own ? identity : { value: null, change: null, line: INSTRUMENT_KINDS[identity.kind].label }))
  return draw(own ? known(identity) : { value: null, change: null, line: null, awaited: true })
}

/** The default's figures, or word that they are on their way. */
const known = (identity: InstrumentIdentity): Said => (identity.late && !identity.value ? { ...identity, awaited: true } : identity)

/** The figures that the page did not wait for. */
function Soon({ identity, soon, draw }: { identity: InstrumentIdentity; soon: NonNullable<InstrumentIdentity['soon']>; draw: (said: Said) => ReactNode }) {
  return draw({ ...identity, ...use(soon) })
}

/** Without views it stays plain markup; with them the default stands until the address is read. */
function reading(identity: InstrumentIdentity, draw: (said: Said) => ReactNode) {
  if (identity.soon) return <Suspense fallback={draw({ ...identity, awaited: true })}><Soon identity={identity} soon={identity.soon} draw={draw} /></Suspense>
  if (identity.follows) return <Suspense fallback={draw(known(identity))}><Followed identity={identity} follows={identity.follows} draw={draw} /></Suspense>
  return identity.views ? <Suspense fallback={draw(identity)}><Viewed identity={identity} draw={draw} /></Suspense> : draw(identity)
}

function Change({ change, basis = true }: { change: InstrumentChange; basis?: boolean }) {
  return (
    <span className={cn(identityStyles.delta, styles.change)} data-tone={changeTone(formatInstrumentChange(change), change.tone)}>
      {formatInstrumentChange(change)} <span className={styles.period}>{change.period}{basis && change.basis ? `, ${change.basis}` : ''}</span>
    </span>
  )
}

/** How long a value reads, in its own digits: the words before it are smaller. */
const lengthOf = ({ lead, value, unit }: NonNullable<Said['value']>) => (lead?.length ?? 0) * 0.6 + (value === null ? 0 : formatInstrumentValue(value, unit).length)

/** The code, the main value, `mark` beside it, and its change. Usage: through `InstrumentBand`. */
export function BandQuote({ identity, mark }: { identity: InstrumentIdentity; mark: ReactNode }) {
  const { name, code } = identity, usual = USUAL_OF[identity.kind] ?? USUAL
  return reading(identity, ({ value, change, through, awaited }) => (
    <>
      {code || value || awaited ? <span className={cn(identityStyles.quoteLead, styles.quoteLead)}>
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
        ) : awaited ? (
          <span className={styles.value}><Room className={identityStyles.price} usual={usual.value} like={identity.value && lengthOf(identity.value)} /></span>
        ) : null}
      </span> : null}
      {mark}
      {change ? <Change change={change} /> : awaited && identity.soon && usual.words ? <span className={cn(identityStyles.delta, styles.change, styles.unsaid)} data-words={usual.words} aria-hidden="true" /> : awaited ? <Room className={cn(identityStyles.delta, styles.change)} usual={usual.change} like={identity.change && `${formatInstrumentChange(identity.change)} ${identity.change.period}`.length} /> : null}
      {/* The basis is said once, after the last one. */}
      {through?.changes.map((item, index) => <Change key={item.period} change={item} basis={index === through.changes.length - 1} />)}
    </>
  ))
}

/** What the figures are. Usage: through `InstrumentBand`. */
export function BandLine({ identity }: { identity: InstrumentIdentity }) {
  const usual = identity.late ? USUAL_OF[identity.kind]?.line : undefined
  return reading(identity, ({ line, awaited }) => (line === null
    ? usual ? <Words letters={usual} /> : <Room like={identity.line.length} usual={0} />
    : <>{line ?? identity.line}{awaited && usual ? <Words letters={usual - identity.line.length} /> : null}</>))
}

/** What day the main value belongs to. Usage: through `InstrumentBand`. */
export function BandDates({ identity }: { identity: InstrumentIdentity }) {
  return reading(identity, ({ value, through, awaited }) => (value ? (
    <span className={styles.dates}>
      {/* "Nov 2026" already reads as a month; "Close", "Daily rate" and "Monthly average" say what the figure is. */}
      <span className={value.dateLabel === 'Month' ? styles.wide : undefined}>{value.dateLabel} </span><time dateTime={value.date}>{formatInstrumentDate(value.date)}</time>
      {value.releasedOn ? <span className={styles.wide}>, released <time dateTime={value.releasedOn}>{formatInstrumentDate(value.releasedOn)}</time></span> : null}
    </span>
  ) : through ? (
    <span className={styles.dates}><span className={styles.wide}>through </span>{through.name}, <span className={styles.wide}>{through.dateLabel} </span><time dateTime={through.date}>{formatInstrumentDate(through.date)}</time></span>
  ) : awaited ? <Room className={styles.dates} usual={(USUAL_OF[identity.kind] ?? USUAL).dates} like={null} /> : null))
}
