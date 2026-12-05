import { JOIN_RULE, type JoinFact } from '../panel-join'
import { hash, hex } from './random'
import type { ModelSummary } from '../models'

/*
 * `GET /v1/model-lab/panels/who-can-join` as finance-backend serves it (BE-42,
 * `app/model_lab_panels.py`), built from the fixture's own models, on the wire (snake_case):
 * the fixture source passes it through the same reader as the real one (`parsePanelJoin`).
 * Same job, same stocks (the sorted set), same horizon; an unknown fact never matches; the
 * groups largest first. `today` and `history` are null with their reasons, as on main.
 */

type Facts = Readonly<{ job: string | null; assets: readonly string[] | null; horizon: number | null }>

const sorted = (assets: readonly string[]): string[] => [...new Set(assets)].sort()
const known = (f: Facts): boolean => f.job !== null && f.assets !== null && f.horizon !== null
const groupId = (f: Facts): string => `g-${hex(hash(JSON.stringify([f.job, f.assets, f.horizon])))}${hex(hash(`${f.job}|${f.assets?.join()}|${f.horizon}`))}`

export const JOIN_OFF_WIRE = {
  version: 1,
  availability: { state: 'not_yet', reason: 'Which kept models can join a panel together is not served yet.' },
  rule: ['job', 'stocks', 'horizon'],
  models: null, groups: null, anchor: null, complete: null, counts: null,
} as const

type OwnFacts = readonly Readonly<{ summary: ModelSummary; assets: readonly string[]; horizonDays: number | null }>[]

/** The served body over the viewer's models (`ownModelFacts`), with `anchor` when `modelId` is one of them (else null: the route would 404 first). */
export function whoCanJoinWire(own: OwnFacts, modelId: string | null): unknown {
  const facts = new Map(own.map((m) => [m.summary.id, { job: m.summary.job ?? null, assets: m.assets.length ? sorted(m.assets) : null, horizon: m.horizonDays } satisfies Facts]))
  const keyOf = (f: Facts) => JSON.stringify([f.job, f.assets, f.horizon])
  const groups = new Map<string, { facts: Facts; ids: string[] }>()
  for (const m of own) {
    const f = facts.get(m.summary.id)!
    if (!known(f)) continue
    const g = groups.get(keyOf(f)) ?? { facts: f, ids: [] }
    g.ids.push(m.summary.id)
    groups.set(keyOf(f), g)
  }
  const models = own.map((m) => {
    const f = facts.get(m.summary.id)!
    const unavailable: Record<string, string> = { today: 'daily_inference_not_available', history: 'test_calls_not_served' }
    if (f.job === null) unavailable.job = 'not_recorded'
    if (f.assets === null) unavailable.stocks = 'not_recorded'
    if (f.horizon === null) unavailable.horizon = 'not_recorded'
    return {
      id: m.summary.id, thesis_id: m.summary.thesisId, test_id: m.summary.testId, variant_id: m.summary.variantId,
      statement: m.summary.statement, job: f.job, mine: m.summary.mine,
      kept: { keep_index: m.summary.kept.keepIndex, kept_by: m.summary.kept.keptBy, kept_at: m.summary.kept.keptAt },
      standing: m.summary.standing,
      stocks: f.assets ? { universe: 'picks', assets: f.assets } : null,
      horizon_days: f.horizon,
      group: known(f) ? groupId(f) : null,
      today: null, history: null, unavailable,
    }
  })
  const anchorFacts = modelId ? facts.get(modelId) : undefined
  const match = (a: unknown, b: unknown): 'same' | 'differs' | 'unknown' => (a === null || b === null ? 'unknown' : JSON.stringify(a) === JSON.stringify(b) ? 'same' : 'differs')
  const anchor = anchorFacts && modelId
    ? {
        model_id: modelId,
        rows: own.map((m) => {
          const f = facts.get(m.summary.id)!
          const row = { job: match(f.job, anchorFacts.job), stocks: match(f.assets, anchorFacts.assets), horizon: match(f.horizon, anchorFacts.horizon) }
          const refused = JOIN_RULE.filter((k: JoinFact) => row[k] !== 'same')
          return { model_id: m.summary.id, anchor: m.summary.id === modelId, ...row, joins: refused.length === 0, refused_by: refused }
        }),
      }
    : null
  const list = [...groups.values()].sort((a, b) => b.ids.length - a.ids.length)
  return {
    version: 1,
    availability: { state: 'available', reason: null },
    rule: ['job', 'stocks', 'horizon'],
    models,
    groups: list.map((g) => ({ id: groupId(g.facts), job: g.facts.job, stocks: { universe: 'picks', assets: g.facts.assets }, horizon_days: g.facts.horizon, model_ids: g.ids, size: g.ids.length })),
    anchor,
    complete: true,
    counts: { models: models.length, grouped: list.reduce((n, g) => n + g.ids.length, 0), ungrouped: models.filter((m) => m.group === null).length, horizon_reads: 0 },
  }
}
