import type { AvailabilityTag } from './availability'

/*
 * The Lab frame's vocabulary (FO-2, the round-3 page system after FV-35): the family
 * hues, the five availability shapes, the four block states and the page budget. Plain
 * data, so server components, client components and tests read the same words.
 */

/* ---------- family hues (design-system.md, "Scoped exception — Model Lab family hues") ---------- */

/** The six hue keys, one CSS custom property each (`--fam-<key>` in app/globals.css). */
export const FAMILY_HUES = ['momentum', 'value', 'growth', 'quality', 'calm', 'volume'] as const
export type FamilyHue = (typeof FAMILY_HUES)[number]

/**
 * A family's name, as the catalogue sends it, to its hue. Volatility is drawn in the
 * `calm` hue and Liquidity (shown as Volume) in the `volume` hue, as the round-3 boards do.
 */
const HUE_BY_FAMILY: Readonly<Record<string, FamilyHue>> = {
  momentum: 'momentum',
  value: 'value',
  growth: 'growth',
  quality: 'quality',
  volatility: 'calm',
  calm: 'calm',
  liquidity: 'volume',
  volume: 'volume',
}

/** The hue of a family, or null for a family this site has no hue for: it is then drawn in ink. */
export function familyHue(family: string | null | undefined): FamilyHue | null {
  if (!family) return null
  return HUE_BY_FAMILY[family.trim().toLowerCase()] ?? null
}

/** The CSS colour of a family's mark: its hue, or quiet ink for a family without one. */
export function familyColor(family: string | null | undefined): string {
  const hue = familyHue(family)
  return hue ? `var(--fam-${hue})` : 'var(--text-small)'
}

/** At most this many distinct family hues on one screen, chart marks excepted (FV-35). */
export const MAX_HUES_PER_SCREEN = 3

/**
 * The hues a screen may draw (FV-35: at most three). Rule (orchestrator call, 2026-12-05, open
 * to the founder): the first three distinct hues in render order keep their colour; every later
 * family on that screen is drawn in ink, its name unchanged. Families without a hue never count.
 * Give it the families in the order the page draws them, top to bottom, left column first.
 */
export function screenHues(families: Iterable<string | null | undefined>, max: number = MAX_HUES_PER_SCREEN): ReadonlySet<FamilyHue> {
  const held = new Set<FamilyHue>()
  for (const family of families) {
    if (held.size >= max) break
    const hue = familyHue(family)
    if (hue) held.add(hue)
  }
  return held
}

/** The hue a mark draws on a screen that holds `held`: its own if held (or no cap given), else null (ink). */
export function heldHue(family: string | null | undefined, held?: ReadonlySet<FamilyHue>): FamilyHue | null {
  const hue = familyHue(family)
  return hue && (!held || held.has(hue)) ? hue : null
}

/* ---------- availability tags (N-decisions §9; round-3 common.avail) ---------- */

export type AvailShape = 'dot' | 'half' | 'ring' | 'diamond' | 'square'

/** Each tag's ink shape. The words come from `availability()` (lib/model-lab/availability.ts). */
export const AVAIL_SHAPE: Readonly<Record<AvailabilityTag, AvailShape>> = {
  Available: 'dot',
  'Not yet': 'half',
  'Needs data': 'ring',
  'Needs a decision': 'diamond',
  'Locked · plan': 'square',
}

/* ---------- result blocks: four states (N-decisions §10.3 FO-4) ---------- */

/** The same four states the backend serves for a result block (`ResultBlockState`). */
export const BLOCK_STATES = ['ok', 'not_applicable', 'not_evaluated', 'locked'] as const
export type BlockState = (typeof BLOCK_STATES)[number]

/** The words a block shows in place of its content. `ok` draws the content. */
export const BLOCK_STATE_WORD: Readonly<Record<Exclude<BlockState, 'ok'>, string>> = {
  not_applicable: 'Does not apply',
  not_evaluated: 'Not evaluated',
  locked: 'Locked · plan',
}

/* ---------- the page budget (FV-35: one screen plus at most one fold) ---------- */

/** The tallest a Lab page may be, in CSS pixels: desktop at 1440 wide, phone at 390 wide. */
export const PAGE_MAX_HEIGHT = { desktop: 1800, phone: 1700 } as const

/* ---------- a locked block at full size (FV-37, round-3 RunReport-Checks) ---------- */

/**
 * The shape a locked block keeps, without its values: the labels of its rows, the height of
 * its chart, or the height of a plain slot. Labels are the block's own fixed words (the board's
 * row names), never data; a block whose rows change with the job keeps a plain slot instead.
 */
export type LockedStructure = Readonly<{ rows: readonly string[] }> | Readonly<{ columns: readonly string[] }> | Readonly<{ chartHeight: number }> | Readonly<{ slotHeight: number }>

/**
 * Each locked block's shape on the boards. The luck block's rows are fixed (finance-backend
 * `LUCK_CHECKS` plus the fluke chance and the placebo family); the checks' rows follow the job
 * and its rigor, so "Does it hold up?" keeps its board height (eight rows) as one slot.
 */
export const LOCKED_STRUCTURE: Readonly<Record<string, LockedStructure>> = {
  'honesty.chance_line': { rows: ['Sharpe above chance', 'Deflated Sharpe', 'Fluke chance', 'Other seeds', 'Placebo'] },
  'honesty.intervals': { chartHeight: 160 },
  'honesty.check_families': { slotHeight: 288 },
  // The leakage audit's tests (finance-backend AUDIT_TESTS) and the timing contract's facts: fixed words, never values.
  'honesty.leakage_audit': { rows: ['Scores shuffled across days', 'Outcomes shuffled', 'Outcome moved', 'Inputs late', 'A future input planted'] },
  'data.timing': { columns: ['Inputs lag', 'Trades at', 'Signal to return', 'Outcome horizon', 'Decision time', 'Time zone', 'Only inputs known in time', 'Refuses a row without a time'] },
  // Models unit, RatingsVsModels "More than luck?" (luck is internal-only on main, `MINIMUM_PLAN['luck']`).
  'ratings.luck': { rows: ['Where they disagreed, the model was right', 'Where they disagreed, the rating was right', 'Within or beyond chance'] },
}

/** Without a known shape, a locked block keeps one plain slot of this height (px). */
export const LOCKED_SLOT_HEIGHT = 160

const PLAN_NAME: Readonly<Record<string, string>> = { free: 'Free', pro: 'Pro', premium: 'Premium', internal: 'Internal' }

/** The plan a locked block needs, in the reader's words ("Pro plan"), from the catalogue's served `plan`; null when unknown. */
export function planName(plan: string | null | undefined): string | null {
  const name = plan ? PLAN_NAME[plan.trim().toLowerCase()] : undefined
  return name ? `${name} plan` : null
}
