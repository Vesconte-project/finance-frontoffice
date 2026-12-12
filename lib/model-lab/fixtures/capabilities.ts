import type { Plan } from '../contract'
import { CAPABILITIES_RICH } from './capabilities-rich'
import { CAPABILITIES_V1 } from './capabilities-v1'

/*
 * The fixture capabilities: finance-backend's own exports (`capabilities-v1.ts`, the payload served
 * to an `internal` viewer; `capabilities-rich.ts`, the layout example), adjusted to the preview
 * state the way the platform builds the payload per viewer, and then read by the same parser.
 */

/** finance-backend `PLAN_ORDER` (`app/model_lab_plan_gate.py`): a block is served to its plan and every plan above. */
export const PLAN_ORDER: readonly Plan[] = ['free', 'pro', 'premium', 'internal']
/** finance-backend `at_least`: whether `plan` is `minimum` or a plan above it; an unknown plan is neither. */
export function atLeast(plan: Plan | null, minimum: Plan): boolean {
  const at = plan ? PLAN_ORDER.indexOf(plan) : -1
  return at >= 0 && at >= PLAN_ORDER.indexOf(minimum)
}
/** finance-backend `LOCKED_PLAN_REASONS` (`app/model_lab_capabilities.py`), per block plan. */
export const LOCKED_PLAN_REASONS: Readonly<Record<Exclude<Plan, 'free'>, string>> = {
  pro: 'Shown on the Pro plan and above.',
  premium: 'Shown on the Premium plan and above.',
  internal: 'Shown on the internal research plan only.',
}
/** The reason of a block kept to the internal plan. */
export const LOCKED_PLAN_REASON = LOCKED_PLAN_REASONS.internal
/** `fail` (FO-8): the read fails as an upstream error would, for the Feature Lab's error state. */
export type CapabilitiesFixture = 'v1' | 'rich' | 'absent' | 'fail'
/**
 * The universe resolver (BE-5, finance-backend 159301e): `served`, it answers from the research
 * data; `needs-data`, the backing data is missing or empty, so a rule kind the payload tags as
 * available answers `needs_data` with its reason; `not-open`, an older platform without it (404).
 * With finance-backend #207 a resolution also serves the research dataset and each stock's price
 * span: `dataset-gaps` resolves as served, but with no cutoff recorded and some days null (each with
 * its reason); `pre-dataset` resolves without the #207 members, as an older platform would.
 * `dataset-not-published` and `dataset-unreadable`: the capabilities serve `dataset: null` with
 * that top-level `unavailable.dataset` reason, and a resolution carries no dataset members.
 */
export type UniversesFixture = 'served' | 'thin-history' | 'dataset-gaps' | 'pre-dataset' | 'dataset-not-published' | 'dataset-unreadable' | 'needs-data' | 'not-open'

/** finance-backend `SOURCE_REASONS` (read, but nothing recorded for the research data), per rule kind. */
export const NEEDS_DATA_REASON: Readonly<Record<string, string>> = {
  sector: 'No stock in the research data has a sector recorded yet.',
  country: 'No stock in the research data has a country recorded yet.',
  etf: 'No fund in the research data is recorded as one yet.',
}

type Json = Record<string, unknown>
const isRecord = (value: unknown): value is Json => !!value && typeof value === 'object' && !Array.isArray(value)

/**
 * The raw payload a viewer on `plan` receives. A block served from a plan up reads `locked_plan`,
 * with that plan's reason, for every plan below it, as the platform's `_block_view` does. The universe kinds are as served in every
 * resolver state: the tag alone does not say the data is there (only the resolve answer does).
 */
export function fixtureCapabilities(which: Exclude<CapabilitiesFixture, 'absent' | 'fail'>, plan: Plan): Json {
  const body = structuredClone(which === 'rich' ? CAPABILITIES_RICH : CAPABILITIES_V1) as Json
  body.viewer = { plan }
  for (const block of Array.isArray(body.result_blocks) ? body.result_blocks : []) {
    if (!isRecord(block) || typeof block.plan !== 'string' || !isRecord(block.availability)) continue
    const state = block.availability.state
    const minimum = block.plan as Plan
    const seen = atLeast(plan, minimum)
    const reason = minimum === 'free' ? null : LOCKED_PLAN_REASONS[minimum] ?? null
    if (!seen && state === 'available') block.availability = { state: 'locked_plan', reason }
    if (seen && state === 'locked_plan') block.availability = { state: 'available', reason: null }
  }
  return body
}

/** The served availability of one universe kind, raw, or null when the payload does not list it. */
export function universeAvailability(body: Json, kind: string): Json | null {
  const found = (Array.isArray(body.universes) ? body.universes : []).find((u) => isRecord(u) && u.kind === kind)
  return isRecord(found) && isRecord(found.availability) ? found.availability : null
}
