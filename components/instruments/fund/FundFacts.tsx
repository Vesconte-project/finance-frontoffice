import OwnFigure from '@/components/companies/OwnFigure'
import MissingValue from '@/components/ui/MissingValue'
import { formatInstrumentValue } from '@/lib/instruments/format'
import type { FundFact, FundFigure } from '@/lib/instruments/fund-about'
import { MISSING_REASON } from '@/lib/missing-value'
import styles from './FundFacts.module.css'

const PERCENT = { kind: 'percent', part: true } as const

/** The address of a fact that is one, or null. */
function addressOf({ label, value }: FundFact): string | null {
  if (!/website|homepage|url/i.test(label)) return null
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`)
    return /^https?:$/.test(url.protocol) ? url.toString() : null
  } catch { return null }
}

/** What a fund is, a line each. Usage: in a card. */
export const FactRows = ({ facts }: { facts: FundFact[] }) => (
  <dl className={styles.facts}>
    {facts.map((fact) => {
      const address = addressOf(fact)
      return <div key={`${fact.label} ${fact.value}`}><dt>{fact.label}</dt><dd>{address ? <a href={address} target="_blank" rel="noreferrer">{fact.value}</a> : fact.value}</dd></div>
    })}
  </dl>
)

/** Figures of a fund by name, as many beside each other as there is room for. One that is missing says why. */
export const FigureRows = ({ figures }: { figures: FundFigure[] }) => (
  <dl className={styles.figures}>
    {figures.map(({ key, label, value, reason }) => (
      <div key={key}>
        <dt>{label}</dt>
        <dd>
          {value === null ? <MissingValue variant="label" subject={label} reason={MISSING_REASON.notAvailableNow} /> : <OwnFigure written={value} />}
          {reason ? <small>{reason}</small> : null}
        </dd>
      </div>
    ))}
  </dl>
)

/** Parts of a fund by weight, each with its bar. */
export const WeightRows = ({ label, rows }: { /** Says what they are to a screen reader. */ label: string; rows: { key?: string; name: string; weight: number | null }[] }) => (
  <ul className={styles.weights} aria-label={label}>
    {rows.map(({ key, name, weight }) => (
      <li key={key ?? name}>
        <strong>{name}</strong>
        {weight === null ? null : <span>{formatInstrumentValue(weight, PERCENT)}</span>}
        <div aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, weight ?? 0))}%` }} /></div>
      </li>
    ))}
  </ul>
)
