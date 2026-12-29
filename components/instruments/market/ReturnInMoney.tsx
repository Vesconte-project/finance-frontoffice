import type { CSSProperties } from 'react'
import { changeTone, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import type { YourReturn } from '@/lib/instruments/currency'
import styles from './Market.module.css'

const PERCENT: InstrumentUnit = { kind: 'percent' }
const WHOLE: InstrumentUnit = { kind: 'count' }

/**
 * What something priced in another currency made of the reader's money: what was put in, what
 * the fund made of it at home, and what the exchange rate made of that. Each step prints its
 * own change, so the rate's is the one its page shows; the two multiply, and the amounts say so.
 *
 * Usage: `<ReturnInMoney ariaLabel="Qa Euro Stocks ETF" data={five} home="euros" own="US dollars" rateName="Euro" />`
 */
export default function ReturnInMoney({ data, home, own, rateName, ariaLabel }: {
  data: YourReturn
  /** The fund's currency, then the reader's, as words: "euros". */
  home: string
  own: string
  /** What the exchange rate is the price of: "Euro". */
  rateName: string
  ariaLabel: string
}) {
  const most = Math.max(data.putIn, data.atHome.amount, data.yours.amount)
  const rows = [
    { key: 'in', name: 'Invested', by: null, change: 0, amount: data.putIn },
    { key: 'home', name: `In ${home}`, by: 'Fund', change: data.atHome.change, amount: data.atHome.amount },
    { key: 'own', name: `In ${own}`, by: rateName, change: data.currency, amount: data.yours.amount },
  ]
  return (
    <div className={styles.money}>
      <p className={styles.said}>
        <strong data-tone={changeTone(formatSignedInstrumentValue(data.yours.change, PERCENT), 'price')}>{formatSignedInstrumentValue(data.yours.change, PERCENT)}</strong> <span>total return</span>
      </p>
      <ol className={styles.steps} aria-label={ariaLabel}>
        {rows.map((row) => (
          <li key={row.key} data-step={row.key}>
            <span className={styles.stepName}>{row.name}</span>
            <span className={styles.stepBy}>{row.by ? <>{row.by} <b data-tone={changeTone(formatSignedInstrumentValue(row.change, PERCENT), 'price')}>{formatSignedInstrumentValue(row.change, PERCENT)}</b></> : null}</span>
            <span className={styles.stepTrack} aria-hidden="true"><i style={{ '--size': `${(row.amount / most) * 100}%` } as CSSProperties} /></span>
            <span className={styles.stepAmount}>{formatInstrumentValue(row.amount, WHOLE)}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
