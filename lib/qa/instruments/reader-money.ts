import type { InstrumentChange, InstrumentUnit, InstrumentValue, SeriesPoint } from '../../instruments/view'
import { changeOver, latest, type ChangeStyle, type PeriodKey } from './derive'

/**
 * The one place that decides what the reader's currency does to a figure:
 *
 * - `price`: an amount of money (a fund's share, a coin, a market's value). It is converted, and so is its change.
 * - `level`: a published index. No such level exists in another currency, so it stays as published;
 *   its return is the reader's and says in what: "in 1 year, in euros".
 *
 * Whether a tab offers the choice at all is `lib/qa/instruments/choices.ts`: only where the main
 * chart follows it. A block of that tab that cannot follow names its own currency.
 */
export type CountsAs = 'price' | 'level'

export const MONEY_NAMES: Readonly<Record<string, string>> = { EUR: 'euros', USD: 'dollars', JPY: 'yen', GBP: 'pounds', CHF: 'francs' }

type Asked = {
  counts: CountsAs
  /** In the currency it is published in. */
  points: readonly SeriesPoint[]
  own: string
  reader: string
  convert: (points: readonly SeriesPoint[], currency: string) => readonly SeriesPoint[]
}

/** The line a page draws, in what unit, and the line its returns are measured on. */
export function readerMoney({ counts, points, own, reader, convert }: Asked): { shown: readonly SeriesPoint[]; unit: InstrumentUnit; returns: readonly SeriesPoint[]; named: string | null } {
  const returns = reader === own ? points : convert(points, reader)
  return counts === 'price'
    ? { shown: returns, unit: { kind: 'money', currency: reader }, returns, named: null }
    : { shown: points, unit: { kind: 'index' }, returns, named: reader === own ? null : MONEY_NAMES[reader] ?? reader }
}

/** What a band says in the reader's currency. */
export function readerQuote({ period, style, lead, dateLabel = 'Close', ...asked }: Asked & { period: PeriodKey; style: ChangeStyle; lead?: string; dateLabel?: string }): { value: InstrumentValue; change: InstrumentChange | null } {
  const { shown, unit, returns, named } = readerMoney(asked), now = latest(shown), change = changeOver(returns, period, style)
  return {
    value: { value: now.value, unit, ...(lead ? { lead } : {}), dateLabel, date: now.date },
    change: change && named ? { ...change, period: `${change.period}, in ${named}` } : change,
  }
}
