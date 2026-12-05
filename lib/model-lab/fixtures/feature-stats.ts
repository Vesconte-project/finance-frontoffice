import type { FeatureLens, FeatureStat, FeatureStatistics, LensAsk, SetStat, Verdict } from '../feature-stats'
import { gauss, hash, rng } from './random'

/*
 * Made-up Feature Lab statistics, for the fixture source only (FV-37: the charts are built and
 * tested with invented facts; production never shows them). Seeded by the feature id and the
 * lens, so the same page always draws the same picture. Nothing here is market data.
 */

const HORIZONS = [5, 10, 21, 63] as const
const AGAINST = ['SPY', 'Nothing'] as const

export function madeUpLens(ask: LensAsk): FeatureLens {
  const horizon = ask.over !== null && (HORIZONS as readonly number[]).includes(ask.over) ? ask.over : 10
  const benchmark = ask.against !== null && (AGAINST as readonly string[]).includes(ask.against) ? ask.against : 'SPY'
  return { job: 'Beat a benchmark', stocks: 'My list · 8 stocks', horizons: HORIZONS, horizon, against: AGAINST, benchmark, fromThesis: 'Recent winners', dataTo: '2026-11-11' }
}

function stat(id: string, lens: FeatureLens, leaders: readonly string[]): FeatureStat {
  const r = rng(hash(`${id}:${lens.horizon}:${lens.benchmark}`))
  const vol = /vol|atr|bb_width/.test(id)
  const strength = 0.01 + r() * 0.035
  const link = Number(((vol ? -1 : 1) * strength).toFixed(3))
  const t = Number((Math.abs(link) * 75 + r() * 0.4).toFixed(1))
  const adjustedP = Number(Math.max(0.001, 0.2 - Math.abs(link) * 4.5).toFixed(2))
  const of = 128
  const held = Math.min(of, Math.round(of * (0.5 + Math.abs(link) * 9)))
  const verdict: Verdict = Math.abs(link) >= 0.025 && adjustedP <= 0.05 ? 'candidate' : Math.abs(link) >= 0.018 ? 'watch' : 'weak'
  const baseRate = 50.2
  const span = Math.abs(link) * 190
  const staircase = Array.from({ length: 10 }, (_, i) => Number((baseRate - span / 2 + (span * i) / 9 + gauss(r) * 0.25).toFixed(1)))
  const overTime = Array.from({ length: 128 }, (_, i) => {
    const end = new Date(Date.UTC(2016, 0, 4) + i * 30 * 86400000).toISOString().slice(0, 10)
    return { end, link: Number((link * 1.1 + gauss(r) * 0.07).toFixed(3)) }
  })
  const half = (rows: typeof overTime) => Number((rows.reduce((n, w) => n + w.link, 0) / rows.length).toFixed(3))
  const leader = leaders.find((l) => l !== id && l.slice(0, 3) === id.slice(0, 3)) ?? null
  const group = (hash(id.slice(0, 3)) % 33) + 1
  return {
    link,
    t,
    adjustedP,
    signHeld: { held, of },
    holdsUp: r() > 0.12,
    lookAlike: leader === null || leaders.includes(id) ? { kind: 'leads', size: 3 + Math.floor(r() * 11), group } : { kind: 'with', leader, group },
    verdict,
    admissible: { passed: 5, of: 5 },
    staircase,
    baseRate,
    perTenth: 2140,
    overTime,
    halves: [half(overTime.slice(0, 64)), half(overTime.slice(64))],
  }
}

function setStat(id: string, members: readonly string[]): SetStat {
  const r = rng(hash(`set:${id}`))
  const first = members.slice(0, Math.max(1, members.length - 2))
  return {
    alike: Number((0.2 + r() * 0.5).toFixed(2)),
    lookAlikeGroups: 1 + Math.floor(r() * 4),
    medianLink: Number((0.02 + r() * 0.015).toFixed(3)),
    updated: '2026-11-21',
    runs: Math.floor(r() * 4),
    catalogueVersion: '2026-05-14.2',
    versions: [
      { version: 1, at: '2026-10-02', size: first.length, runs: 1, added: [], removed: [] },
      { version: 2, at: '2026-11-03', size: members.length, runs: 0, added: members.slice(first.length), removed: [] },
      { version: 3, at: '2026-11-21', size: members.length, runs: 2, added: [], removed: [] },
    ],
  }
}

/** Made-up statistics for every listed feature and every family set, on the asked lens. */
export function madeUpFeatureStatistics(features: readonly string[], sets: Readonly<Record<string, readonly string[]>>, ask: LensAsk): FeatureStatistics {
  const lens = madeUpLens(ask)
  const leaders = features.filter((id) => hash(id) % 4 === 0)
  return {
    lens,
    features: Object.fromEntries(features.map((id) => [id, stat(id, lens, leaders)])),
    scored: features.length,
    windowDays: 63,
    lookAlike: { groups: 33, cut: 0.7 },
    sets: Object.fromEntries(Object.entries(sets).map(([id, members]) => [id, setStat(id, members)])),
    health: { labelledDays: 21384, notStationary: 9, lookAheadFlags: 0 },
    rule: { link: 0.025, p: 0.05, sign: 55 },
  }
}
