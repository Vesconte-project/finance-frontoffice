import type { ModelSummary } from '../models'
import { snakeizeKeys } from '../case'
import { BE40_CATALOGUE, BE40_CATALOGUE_SOURCES } from './feature-catalogue'
import { hash, rng } from './random'

/*
 * Feature Lab unit: the BE-40 payloads the fixture source serves, raw (snake_case) as
 * finance-backend sends them, so the same readers parse them.
 */

type Json = Record<string, unknown>
const isRecord = (v: unknown): v is Json => !!v && typeof v === 'object' && !Array.isArray(v)

/** Swaps in the catalogue and its sources as `build()` serves them with `FEATURE_CATALOGUE_ENABLED` on. */
export function withBe40Catalogue(body: Json): void {
  if (!isRecord(body.features)) return
  body.features.catalogue = structuredClone(BE40_CATALOGUE) as unknown as Json[]
  body.features.catalogue_sources = structuredClone(BE40_CATALOGUE_SOURCES) as unknown as Json[]
}

/** The backend's shape with `FEATURE_CATALOGUE_ENABLED` off: `catalogue: null` and no `catalogue_sources`. */
export function withoutCatalogue(body: Json): void {
  if (!isRecord(body.features)) return
  body.features.catalogue = null
  delete body.features.catalogue_sources
}

/** The columns a fixture model reports importance for: the runnable ones, as today's runs take them. */
const REPORTED = ['ret_20d', 'ret_10d', 'dist_sma_200', 'ret_5d', 'rolling_vol_60', 'slope_sma_200_20', 'rolling_vol_20', 'rsi_14', 'atr_norm_14', 'relative_volume_20', 'bb_width_20_2', 'adv_20', 'daily_return', 'log_return'] as const
const KINDS = ['gbm', 'logit', 'forest', 'ridge'] as const

/**
 * `GET /features/used-by` for the fixture account's models, in `app/model_lab_feature_use.py`'s
 * shape: per model its `/models` row plus `model`, `importance` and `unavailable`; per feature its
 * users ordered by share. Made-up importances, shares in percent adding to 100 per model.
 * `partial`: the oldest model's results expired, so it is listed unread.
 */
export function fixtureFeatureUse(models: readonly ModelSummary[], feature: string | null, state: 'served' | 'partial' | 'off'): Json {
  if (state === 'off') {
    return { version: 1, availability: { state: 'not_yet', reason: 'Which kept models use each feature is not served yet.' }, feature, models: null, features: null, counts: null }
  }
  const users = new Map<string, Json[]>()
  const rows = models.map((m, i) => {
    const summary = snakeizeKeys(m) as Json
    const unread = state === 'partial' && i === models.length - 1 && models.length > 1
    if (unread) return { ...summary, model: null, importance: null, unavailable: { importance: 'results_expired', model: 'not_recorded' } }
    const r = rng(hash(`use:${m.id}`))
    const kind = KINDS[i % KINDS.length]
    // Each model leans on a different column first, then the rest with falling weight.
    const order = [...REPORTED.slice(i % 4), ...REPORTED.slice(0, i % 4)]
    const medians = order.map((_, k) => Number(((1 / (k + 1.4)) * (0.8 + r() * 0.4)).toFixed(4)))
    const total = medians.reduce((a, b) => a + b, 0)
    order.forEach((name, k) => {
      const list = users.get(name) ?? []
      list.push({ model_id: m.id, rank: k + 1, of: order.length, share_percent: (medians[k] / total) * 100, median: medians[k], folds_reported: 8 })
      users.set(name, list)
    })
    return { ...summary, model: kind, importance: { source: kind === 'logit' || kind === 'ridge' ? 'coef_abs' : 'feature_importances_', features: order.length, folds: 8 }, unavailable: {} }
  })
  const names = feature ? [feature] : [...users.keys()].sort()
  const features = names.map((name) => ({
    feature: name,
    used_by: [...(users.get(name) ?? [])].sort((a, b) => (b.share_percent as number) - (a.share_percent as number) || (a.rank as number) - (b.rank as number)),
  }))
  const read = rows.filter((r) => r.importance !== null).length
  return { version: 1, availability: { state: 'available', reason: null }, feature, models: rows, features, counts: { models: rows.length, read, unread: rows.length - read } }
}
