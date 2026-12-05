import type { Plan } from '../contract'
import { CAPABILITIES_RICH } from './capabilities-rich'
import { CAPABILITIES_V1 } from './capabilities-v1'

/*
 * The fixture capabilities: finance-backend's own exports (`capabilities-v1.ts`, the payload served
 * to an `internal` viewer; `capabilities-rich.ts`, the layout example), adjusted to the preview
 * state the way the platform builds the payload per viewer, and then read by the same parser.
 */

/** finance-backend `LOCKED_PLAN_REASON` (`app/model_lab_capabilities.py`). */
export const LOCKED_PLAN_REASON = 'Shown on the internal research plan only.'
/** The kinds BE-5 wires, in its order: watchlist, then sector and ETF-only, then country (N-decisions §2). */
export const WIRED_KINDS = ['watchlist', 'sector', 'etf', 'country'] as const

/** `fail` (FO-8): the read fails as an upstream error would, for the Feature Lab's error state. */
export type CapabilitiesFixture = 'v1' | 'rich' | 'absent' | 'fail'
/** `today`: as served now, no resolver; `wired`: as once BE-5 resolves the rule kinds. */
export type UniversesFixture = 'today' | 'wired'

type Json = Record<string, unknown>
const isRecord = (value: unknown): value is Json => !!value && typeof value === 'object' && !Array.isArray(value)

/**
 * The raw payload a viewer on `plan` receives. A block reserved to a plan reads `locked_plan` for
 * every other plan, as the platform's `_block_view` does; `wired` makes the rule kinds available.
 */
export function fixtureCapabilities(which: Exclude<CapabilitiesFixture, 'absent' | 'fail'>, plan: Plan, universes: UniversesFixture): Json {
  const body = structuredClone(which === 'rich' ? CAPABILITIES_RICH : CAPABILITIES_V1) as Json
  body.viewer = { plan }
  for (const block of Array.isArray(body.result_blocks) ? body.result_blocks : []) {
    if (!isRecord(block) || typeof block.plan !== 'string' || !isRecord(block.availability)) continue
    const state = block.availability.state
    if (block.plan !== plan && state === 'available') block.availability = { state: 'locked_plan', reason: LOCKED_PLAN_REASON }
    if (block.plan === plan && state === 'locked_plan') block.availability = { state: 'available', reason: null }
  }
  if (universes === 'wired') {
    for (const universe of Array.isArray(body.universes) ? body.universes : []) {
      if (isRecord(universe) && (WIRED_KINDS as readonly unknown[]).includes(universe.kind)) universe.availability = { state: 'available', reason: null }
    }
  }
  return body
}

/** The served availability of one universe kind, raw, or null when the payload does not list it. */
export function universeAvailability(body: Json, kind: string): Json | null {
  const found = (Array.isArray(body.universes) ? body.universes : []).find((u) => isRecord(u) && u.kind === kind)
  return isRecord(found) && isRecord(found.availability) ? found.availability : null
}
