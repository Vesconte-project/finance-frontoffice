/** The eight stocks of the page's example, the same that get an answer every day further down. None of them exists. */
export const STOCKS = ['Eastvane', 'Abernale', 'Harrowdene', 'Inverlock', 'Kestrelholm', 'Lindqvale', 'Brindlow', 'Corvanda'] as const
export type Stock = (typeof STOCKS)[number]

/** What can be chosen, in the words of the lab (/lab/new/money): the name in the list and the phrase in the sentence. */
export const MODELS = [
  { key: 'logistic', name: 'Logistic regression', says: 'logistic-regression' },
  { key: 'neighbours', name: 'Nearest neighbours', says: 'nearest-neighbours' },
  { key: 'forest', name: 'Random forest', says: 'random-forest' },
  { key: 'boosting', name: 'Gradient boosting', says: 'gradient-boosting' },
] as const
export const DAYS = ['5', '10', '20'] as const
export const SURES = ['50', '55', '60'] as const

/** `stocks` is never empty and keeps the order of the list. */
export type Thesis = { stocks: readonly Stock[]; model: (typeof MODELS)[number]['key']; days: (typeof DAYS)[number]; sure: (typeof SURES)[number] }
export const FIRST: Thesis = { stocks: STOCKS.slice(0, 6), model: 'logistic', days: '5', sure: '50' }
export const LAST: Thesis = { stocks: STOCKS, model: 'boosting', days: '10', sure: '55' }

export type Run = {
  /** The ten years, one after the other, in points ahead of SPY. */
  years: number[]
  /** Points a year ahead of SPY, after costs; below nothing is behind. */
  mean: number
  ahead: number
  worst: number
  /** Points ahead since the beginning, month by month. */
  path: number[]
}

/** The ten invented years of the thesis the page is sent with, in points ahead of SPY. */
const YEARS = [2.4, -3.1, 1.6, 6.8, -2.2, 4.9, -5.3, 1.2, -0.9, 3.6]
/** How far prices fell from their top in each of these years. A run that was behind fell further. */
const FELL = [9, 14, 8, 17, 12, 6, 23, 11, 19, 10]

const tenth = (value: number) => Math.round(value * 10) / 10
const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length

/** The same numbers on the server and in the browser. */
function dice(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

/** Ten years up to so many points from their middle, which itself is a little more often behind than ahead. */
function years(seed: number, wide: number) {
  const next = dice(seed * 408844)
  for (let skip = 0; skip < 5; skip++) next()
  const middle = (next() - 0.6) * 3
  return YEARS.map(() => middle + (next() + next() - 1) * wide)
}

/** What each stock adds to a year when it is chosen, or takes from it. */
const OWN = STOCKS.map((_, order) => years(order + 37, 16))

/**
 * An invented run for each thesis, which says nothing about the models. The three choices give the ten years and the stocks
 * left out change them; the three facts and the curve all come from these ten numbers.
 */
export function runOf({ stocks, model, days, sure }: Thesis): Run {
  const at = (of: Omit<Thesis, 'stocks'>) => MODELS.findIndex(({ key }) => key === of.model) + 4 * DAYS.indexOf(of.days) + 12 * SURES.indexOf(of.sure)
  const order = (at({ model, days, sure }) - at(LAST) + 36) % 36
  const base = order ? years(order, 7) : YEARS
  const each = base.map((year, y) => tenth(year + mean(stocks.map((stock) => OWN[STOCKS.indexOf(stock)][y])) - mean(OWN.map((own) => own[y]))))

  // The months wander between the years' own numbers.
  const next = dice(7 + order * 101)
  const path = [0]
  for (const year of each) {
    const from = path[path.length - 1]
    const steps = Array.from({ length: 12 }, () => (next() + next() - 1) * 2.4)
    const off = (year - steps.reduce((sum, step) => sum + step, 0)) / 12
    let value = from
    for (const step of steps) path.push((value += step + off))
    path[path.length - 1] = tenth(from + year)
  }
  return { years: each, mean: tenth(mean(each)), ahead: each.filter((year) => year > 0).length, worst: Math.round(Math.max(...each.map((year, y) => FELL[y] - 0.8 * year))), path }
}
