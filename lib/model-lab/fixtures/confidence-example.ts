import { parsePredictionSeries, type PredictionSeries } from '../confidence'

/*
 * Made-up daily calls for one stock (Composer6 "Rules on confidence"). Fixtures only (FV-37):
 * production reads the reader's own last run (ENG-365). Deterministic: a slow wave plus a fixed
 * jitter, between about 40% and 75%, on the weekdays up to `end`. Built as the route's body and
 * read by the same parser, so the fixture cannot drift from the contract.
 */
export function fixturePredictionSeries(testId: string, variantId: string, symbol: string, end: number): PredictionSeries {
  const days: string[] = []
  for (let t = end; days.length < 160; t -= 86_400_000) {
    const day = new Date(t)
    if (day.getUTCDay() !== 0 && day.getUTCDay() !== 6) days.unshift(day.toISOString().slice(0, 10))
  }
  const rows = days.map((date, i) => {
    const wave = 56 + 12 * Math.sin(i / 14) + 5 * Math.sin(i / 5.3)
    const jitter = ((i * 37) % 11) - 5
    return { date, probability: Math.round((wave + jitter) * 10) / 1000, fold: Math.floor(i / 40), kind: 'tested' }
  })
  return parsePredictionSeries({
    version: 1, id: testId, variant_id: variantId, status: 'completed', symbol, symbols: [symbol], rows,
    rows_without_probability: 0, unavailable: {},
  })
}
