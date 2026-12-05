import type { BarrierOutcomes, DailyCall, ModelDaily, PanelPreview } from '../daily'
import type { ModelSummary } from '../models'
import { hash, rng } from './random'

/*
 * Made-up daily facts for design review and browser QA only (founder FV-37: "Podes testar com
 * fatos inventados"). Nothing here is market data, and the real source serves none of it
 * (`DAILY_NOT_SERVED`, `PREVIEW_NOT_SERVED` in `lib/model-lab/daily.ts`).
 */

const DATA_TO = '2026-11-11'
const NEXT_DAY = '2026-11-12'

/** A model's calls on its stocks: a stable made-up probability per stock, in above 0.55. */
export function fixtureCalls(modelId: string, assets: readonly string[]): readonly DailyCall[] {
  return assets.map((symbol) => {
    const confidence = Math.round((0.38 + rng(hash(`${modelId}:${symbol}:call`))() * 0.32) * 100) / 100
    return { symbol, in: confidence >= 0.55, confidence }
  })
}

function outcomes(modelId: string): BarrierOutcomes {
  const r = rng(hash(`${modelId}:barrier`))
  const gainFirst = Math.round(46 + r() * 14)
  const neither = Math.round(10 + r() * 8)
  return { gainFirst, neither, lossFirst: 100 - gainFirst - neither }
}

export function fixtureDaily(models: readonly Readonly<{ summary: ModelSummary; assets: readonly string[] }>[], plan: string): ModelDaily {
  const total = plan === 'free' ? 1 : plan === 'internal' ? 5 : 3
  return {
    dataTo: DATA_TO,
    slots: { plan, slots: Array.from({ length: total }, () => null) },
    today: Object.fromEntries(models.map((m) => [m.summary.id, fixtureCalls(m.summary.id, m.assets)])),
    outcomes: Object.fromEntries(models.filter((m) => m.summary.job === 'barrier').map((m) => [m.summary.id, outcomes(m.summary.id)])),
  }
}

export function fixturePreview(modelId: string, assets: readonly string[]): PanelPreview {
  return {
    asOf: NEXT_DAY,
    calls: fixtureCalls(modelId, assets),
    pastDays: {
      from: '2022-01-03',
      to: DATA_TO,
      shares: assets.map((symbol) => ({ symbol, share: Math.round(30 + rng(hash(`${modelId}:${symbol}:share`))() * 34) })),
    },
  }
}
