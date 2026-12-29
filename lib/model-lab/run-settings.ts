import { camelizeKeys } from './case'
import { ModelLabError, type Draft } from './contract'
import { parseDraft } from './validate'

/*
 * "Test again" (BE-41, ENG-354): a run's settings, read back from finance-backend
 * `GET /v1/model-lab/tests/{id}/draft` (app/model_lab_resubmit.py). The backend serves the
 * stored draft in the keys `POST /runs` accepts, already checked by the submit's validator,
 * with `thesis_id` set to the run's thesis and `reuse_test_id` null (a test again retrains).
 *
 * This module only reads: it adds no draft key. The served draft goes through the same
 * `parseDraft` the composer's own submit goes through, so a draft this site could not send
 * back unchanged is never shown as if it could ("refused", like the backend's 409).
 */

export const RUN_SETTINGS_REFUSAL = 'draft_not_resubmittable' as const

export type RunSettings = Readonly<{
  outcome: 'ready'
  testId: string
  thesisId: string
  /** The backend's job word (`job_of`), or null when it is not recorded. */
  job: string | null
  draft: Draft
}>

export type RunSettingsRefused = Readonly<{ outcome: 'refused'; reason: typeof RUN_SETTINGS_REFUSAL }>

export type RunSettingsOutcome = RunSettings | RunSettingsRefused

const REFUSED: RunSettingsRefused = { outcome: 'refused', reason: RUN_SETTINGS_REFUSAL }

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

/**
 * The draft in this site's keys: snake_case to camelCase at the edge, except the `hyper`
 * block, whose keys are the settings catalogue's own (`gbm.max_depth`) and stay as served.
 */
export function draftOf(raw: Record<string, unknown>): unknown {
  const { hyper, search, ...rest } = raw
  return { ...camelizeKeys<Record<string, unknown>>(rest), ...(hyper !== undefined ? { hyper } : {}), ...(search !== undefined && search !== null ? { search } : {}) }
}

/**
 * The route's 200 body, raw (snake_case) as the backend serves it. A body without its ids is
 * an upstream failure; a draft this site cannot read back unchanged (a signal test's body, a
 * key or value it does not know) reads as refused, as the backend's own 409 does.
 */
export function parseRunSettings(body: unknown): RunSettingsOutcome {
  if (!isRecord(body) || typeof body.test_id !== 'string' || typeof body.thesis_id !== 'string' || !isRecord(body.draft)) {
    throw new ModelLabError('upstream')
  }
  let draft: Draft
  try {
    draft = parseDraft(draftOf(body.draft))
  } catch {
    return REFUSED
  }
  // The backend sets both for the new run; anything else would not be a test again.
  if (draft.reuseTestId !== null || draft.thesisId !== body.thesis_id) return REFUSED
  return { outcome: 'ready', testId: body.test_id, thesisId: body.thesis_id, job: typeof body.job === 'string' ? body.job : null, draft }
}

/** A refusal body from the route (409 `{"reason": "draft_not_resubmittable"}`), as `PlatformError.detail`. */
export function runSettingsRefusal(status: number, detail: unknown): RunSettingsRefused | null {
  if (status !== 409) return null
  const reason = isRecord(detail) ? detail.reason : null
  return reason === RUN_SETTINGS_REFUSAL ? REFUSED : null
}
