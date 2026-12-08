import { ModelLabError, type Quota, type QuotaStatus, type Viewer } from './contract'

/*
 * The viewer's balance as finance-backend serves it (`app/model_lab_api.py` `_quota`,
 * `docs/model-lab-api.md` "GET /viewer"), after `camelizeKeys`. The backend says which of
 * three states the balance is in; the site reads that word and never works it out from the
 * numbers, so a balance it cannot read (null) is never taken for an empty one.
 */

const STATUSES: readonly QuotaStatus[] = ['available', 'exhausted', 'unavailable']

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const amount = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null)

/**
 * The quota with its `status` and `reason`. A status this site does not know, or none, reads
 * as `unavailable`: the balance is then not shown as a number, whatever else was served.
 * A reason is kept as served (a code, e.g. `internal_budget_not_configured`), or null.
 */
export function parseQuota(raw: unknown): Quota {
  if (!isRecord(raw) || !isRecord(raw.unit) || typeof raw.unit.one !== 'string' || typeof raw.unit.many !== 'string') throw new ModelLabError('upstream')
  const status = STATUSES.find((s) => s === raw.status) ?? 'unavailable'
  return {
    kind: raw.kind === 'budget' ? 'budget' : 'credits',
    unit: { one: raw.unit.one, many: raw.unit.many },
    remaining: amount(raw.remaining),
    limit: amount(raw.limit),
    periodEndsAt: typeof raw.periodEndsAt === 'string' ? raw.periodEndsAt : null,
    status,
    reason: typeof raw.reason === 'string' && raw.reason ? raw.reason : null,
  }
}

/** The viewer with its quota parsed; the rest is passed through as served. */
export function parseViewer(raw: unknown): Viewer {
  if (!isRecord(raw)) throw new ModelLabError('upstream')
  return { ...(raw as Viewer), quota: parseQuota(raw.quota) }
}
