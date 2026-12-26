import type { ColumnItem, ColumnSeries } from './charts-rows'
import type { FundMoves } from './fund'
import { moneyWords } from './money-words'
import type { InstrumentDate } from './view'

/**
 * What one fund returned to a reader in each of two currencies, year by year, and how much of the second came from
 * the exchange rate alone. The returns are the backend's; where the fund trades in neither, the rate's part is the
 * difference between the two, which is what the backend says it is.
 */
export type FundInMoneys = {
  series: readonly ColumnSeries[]
  totalLabel: string
  columns: readonly ColumnItem[]
  /** The year still running, and the last day it counts. */
  open: { year: number; to: InstrumentDate } | null
  /** What the first return is in: "US dollars". */
  from: string
}

type Year = { item: ColumnItem; total: number }
/** The fund's return by year in one currency, or null when the answer has not that one. */
function yearsIn(moves: NonNullable<FundMoves['currency']>, traded: string, code: string): Year[] | null {
  const own = code === traded, view = own ? moves.views[0] : moves.views.find(({ key }) => key === code)
  return view?.columns.flatMap((item) => { const total = own ? item.values[0] : item.total; return typeof total === 'number' ? [{ item, total }] : [] }) ?? null
}
const round = (value: number) => { const read = Number(value.toFixed(1)); return read === 0 ? 0 : read }

/** Read from the currency the fund trades in when it is one of the two, else from the second. Null when an answer lacks one of them. */
export function fundInMoneys(answers: readonly FundMoves[], traded: string, [own, other]: readonly [string, string]): FundInMoneys | null {
  const [from, to] = own === traded ? [own, other] : [other, own], held = answers.flatMap(({ currency }) => currency ?? [])
  const find = (code: string) => held.map((one) => yearsIn(one, traded, code)).find((years) => years?.length) ?? null
  const first = find(from), second = find(to)
  if (!first || !second) return null
  const columns = second.flatMap(({ item, total }): ColumnItem[] => {
    const before = first.find((year) => year.item.key === item.key && year.item.open === item.open)?.total
    return before === undefined ? [] : [{ ...item, values: [before, round(total - before)], total }]
  })
  if (!columns.length) return null
  return {
    series: [{ key: 'from', name: `In ${moneyWords(from)}` }, { key: 'rate', name: 'Exchange rate' }], totalLabel: `Return in ${moneyWords(to)}, with payouts`, from: moneyWords(from), columns,
    open: columns.some(({ open }) => open) ? held.find(({ open }) => open)?.open ?? null : null,
  }
}
