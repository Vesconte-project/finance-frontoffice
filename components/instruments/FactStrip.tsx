import type { CSSProperties } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import { changeTone, formatInstrumentChange, formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentFact, InstrumentRange, InstrumentUnit } from '@/lib/instruments/view'
import styles from './FactStrip.module.css'

/**
 * Where a value sits between its low and its high: a track, a mark and the two ends
 * written under it. `label` names the period ("10 years") for a reader who cannot see it.
 *
 * Usage: inside `FactStrip`, or one under the other for several periods:
 * `<RangeMark label="5 years" range={range} />`
 */
export function RangeMark({ label, range }: { label: string; range: InstrumentRange }) {
  const low = formatInstrumentValue(range.low, range.unit, true)
  const high = formatInstrumentValue(range.high, range.unit, true)
  const place = Math.round(Math.min(1, Math.max(0, range.position)) * 100)
  return (
    <span className={styles.range} role="img" aria-label={`${label}: ${place}% of the way from ${low} to ${high}`} data-range-mark="">
      <span className={styles.track} style={{ '--place': `${place}%` } as CSSProperties}><i className={styles.mark} /></span>
      <span className={styles.ends}><span>{low}</span><span>{high}</span></span>
    </span>
  )
}

/** A change reads here as it does in the band and above a chart, to the same decimals. */
function signedText(number: number, unit: InstrumentUnit): string {
  if (unit.kind === 'percent') return formatInstrumentChange({ value: number, unit: 'percent' })
  return formatSignedInstrumentValue(number, unit)
}

function FactValue({ fact }: { fact: InstrumentFact }) {
  const { value } = fact
  if ('missing' in value) return <MissingValue variant="label" reason={value.missing} />
  if ('text' in value) return <span className={styles.words}>{value.text}</span>
  if ('date' in value) return <time className={styles.words} dateTime={value.date}>{formatInstrumentDate(value.date)}</time>
  return (
    <span className={styles.number} data-tone={changeTone(value.number, value.signed)}>
      {value.signed ? signedText(value.number, value.unit) : formatInstrumentValue(value.number, value.unit)}
    </span>
  )
}

/**
 * Four to six facts under the band, each a label, a value and, where it has one, a mark
 * showing where the value sits between its low and its high.
 *
 * Usage: `<FactStrip facts={facts} />`, or `facts` on `InstrumentPage`.
 */
export default function FactStrip({ facts }: { facts: readonly InstrumentFact[] }) {
  return (
    <div className={styles.frame}>
      <dl className={styles.strip} style={{ '--facts': facts.length } as CSSProperties} data-fact-strip="">
        {facts.map((fact) => (
          <div key={fact.key} className={styles.fact}>
            <dt className={styles.label}>{fact.label}</dt>
            <dd className={styles.value}>
              <span className={styles.reading}>
                <FactValue fact={fact} />
                {fact.note ? <span className={styles.note}>{fact.note}</span> : null}
              </span>
              {fact.range ? <RangeMark label={fact.label} range={fact.range} /> : null}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
