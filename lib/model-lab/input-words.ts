import { isFeatureId } from './feature-lab'

/*
 * What a model input measures, in plain words. The backend serves an input's column name and its
 * technical definition; a reader meets these words wherever an input has to explain itself (the
 * composer's "Measures", a dossier's first line, a run's drivers, two runs compared). The column
 * name stays the input's address and the definition stays in its dossier.
 *
 * Every input a new run can take has words (a test reads them from the served export), and so has
 * every input an older run took: `slope_sma_200_20` and `adv_20`, which mean another thing for each
 * stock, left new runs with finance-backend ENG-623.
 */
const WORDS: ReadonlyMap<string, string> = new Map([
  ['daily_return', '1-day return'],
  ['log_return', '1-day return, as a logarithm'],
  ['ret_5d', '5-day return'],
  ['ret_10d', '10-day return'],
  ['ret_20d', '20-day return'],
  ['dist_sma_200', 'Distance from the 200-day average'],
  ['slope_sma_200_20', 'Slope of the 200-day average, in price units'],
  ['slope_sma_200_20_pct', 'Slope of the 200-day average, as a share of its level'],
  ['rsi_14', '14-day RSI'],
  ['rolling_vol_20', '20-day volatility'],
  ['rolling_vol_60', '60-day volatility'],
  ['atr_norm_14', '14-day average true range, as a share of the price'],
  ['bb_width_20_2', 'Bollinger band width, as a share of the price'],
  ['relative_volume_20', 'Volume against its 20-day average'],
  ['adv_20', 'Shares traded a day, 20-day average'],
  ['cs_rank_traded_value_20', 'Rank against other stocks by average money traded over 20 days'],
])

/** The input in plain words, or null when it has none here: the caller shows what is served. */
export const inputWords = (id: string): string | null => WORDS.get(id) ?? null

/** The input as a reader reads it: its words, or its column name. */
export const inputName = (id: string): string => inputWords(id) ?? id

/** The price columns the Feature Lab's map reads, as its "Prices read" names them. */
const PRICE_WORDS: ReadonlyMap<string, string> = new Map([
  ['close', 'Adjusted close'],
  ['volume', 'Share volume'],
  ['cs_rank_traded_value_20', 'Rank by money traded'],
])

/** A price column as a reader reads it: its words, or the column name as served. */
export const priceName = (column: string): string => PRICE_WORDS.get(column) ?? column

/** The setting key of the comparison's row for the model's inputs (finance-backend `config_diff`). */
const INPUTS_KEY = 'inputs'

/**
 * One side of that row as a list: the served text names, by comma, the columns only that run has.
 * Null for any other row, and for a text that is not column names ("No other inputs"): shown as served.
 */
export function changedInputs(key: string, value: string | null): readonly string[] | null {
  if (key !== INPUTS_KEY || value === null) return null
  const ids = value.split(', ')
  return ids.every(isFeatureId) ? ids : null
}
