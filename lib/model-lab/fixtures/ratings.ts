import { RATINGS, type RatingKey, type RatingsComparison, type RatingsRead, type RatingsWindow } from '../ratings'
import { hash, rng } from './random'

/*
 * Made-up ratings facts for design review and browser QA only (founder: "fixtures may use
 * made-up facts; production never invents data"). Nothing here is market data, and the real
 * source serves none of it (`RATINGS_NOT_SERVED`, `COMPARISON_NOT_SERVED`).
 */

const WEIGHTS: Readonly<Record<RatingKey, readonly (readonly [string, number])[]>> = {
  longTerm: [['Health', 40], ['Value', 35], ['Potential', 25]],
  shortTerm: [['Momentum', 80], ['Health', 20]],
  research: [['Health', 26], ['Value', 22], ['Potential', 22], ['Momentum', 18], ['Income', 12]],
  income: [['Income', 65], ['Health', 35]],
}

export function fixtureRatings(): RatingsRead {
  return { ratings: RATINGS.map((r) => ({ ...r, weights: WEIGHTS[r.key].map(([part, weight]) => ({ part, weight })) })), companies: 686 }
}

const FEATURES = ['ret_20d', 'dist_sma200', 'ret_10d', 'rsi_14', 'vol_20d']

/** Monthly from Jan 2022 to Nov 2026. */
const MONTHS: readonly string[] = Array.from({ length: 59 }, (_, i) => {
  const y = 2022 + Math.floor(i / 12)
  return `${y}-${String((i % 12) + 1).padStart(2, '0')}-01`
})

export function fixtureComparison(modelId: string, assets: readonly string[], rating: RatingKey, window: RatingsWindow): RatingsComparison {
  const r = rng(hash(`${modelId}:${rating}`))
  const ranked = assets.slice(0, 8).map((symbol) => ({ symbol, score: Math.round(55 + r() * 25), chance: Math.round((0.4 + r() * 0.27) * 100) / 100 }))
  const w = window === '10d' ? 1 : 2.4
  const q = (points: number, cases: number) => ({ points: Math.round(points * w * 10) / 10, cases })
  return {
    dataTo: '2026-11-11',
    ranked,
    features: { total: 14, top: FEATURES.map((feature, i) => ({ feature, weight: Math.round((0.21 - i * 0.03 - r() * 0.01) * 100) / 100 })) },
    afterwards: { from: '2022-01-03', to: '2026-11-11', both: q(0.6, 58), onlyRating: q(-0.4, 38), onlyModel: q(0.7, 38), neither: q(-0.5, 58) },
    luck: { cases: 76, modelRight: 45, ratingRight: 31, chanceLow: 0.39, chanceHigh: 0.61 },
    agreement: { months: MONTHS.map((month) => ({ month, value: Math.round(Math.max(-0.95, Math.min(0.95, 0.19 + (r() - 0.5) * 1.1)) * 100) / 100 })), average: 0.19, chanceBand: 0.75, storedFrom: '2026-07-01' },
    learned: WEIGHTS[rating].slice(0, 3).map(([part, ours], i) => ({ part, ours, learned: [22, 41, 37][i] ?? ours })),
  }
}
