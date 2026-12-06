import type { GuardId } from './contract'
import { GUARD_WORDS } from './guards'
import { reasonText, reasonWord } from './results'

/*
 * The Checks tally (FV-41, FABLE-CHECKS §2.7): finance-backend serves `check_summary`
 * (`version: 1`) on the variant detail, beside `check_families`, behind
 * `CHECK_SUMMARY_ENABLED`. It is a count, not a criterion: one group per family, in the fixed
 * order claim, stress, guard and, once policy v3 serves it, placebo. No field adds two groups,
 * and neither does this page.
 *
 * The tally is drawn from this block only. When the block is absent (the flag off, an older
 * backend), null, or does not fit the contract, the page never counts check rows in its place
 * (production never derives values): absent and unreadable draw "Being built" at full size,
 * a plan reason draws "Locked". Reading never throws: a shape that does not fit fails closed
 * to `unavailable` with `detail_part_unreadable`.
 */

export const SUMMARY_FAMILIES = ['claim', 'stress', 'guard', 'placebo'] as const
export type SummaryFamily = (typeof SUMMARY_FAMILIES)[number]
export const SUMMARY_STATES = ['does_not_hold', 'unclear', 'not_evaluated', 'holds'] as const
/** The four states, worst first: the backend's `worst` order. */
export type SummaryState = (typeof SUMMARY_STATES)[number]
export const GUARDS_REASONS = ['guard_does_not_hold', 'guard_not_evaluated', 'guards_incomplete'] as const

export type SummaryCounts = Readonly<{ holds: number; doesNotHold: number; unclear: number; notEvaluated: number; checks: number }>
export type SummaryGroup = Readonly<{
  family: SummaryFamily
  counts: SummaryCounts
  worst: SummaryState | null
  doesNotApply: number
  notRequested: number
  /** Judged rows the plan withholds (luck rows below the internal plan). */
  withheld: number
}>
export type BlockingGuard = Readonly<{ id: GuardId; state: 'does_not_hold' | 'not_evaluated'; reason: string | null }>
export type CheckSummary = Readonly<{
  version: 1
  policy: Readonly<{ version: number; rigor: string; source: string; sha256: string }> | null
  judgedOn: 'test_periods'
  holdOutKept: boolean | null
  pickedAfterResults: boolean | null
  /** The served groups by family; the guard group is always there. */
  groups: Readonly<Partial<Record<SummaryFamily, SummaryGroup>> & { guard: SummaryGroup }>
  guardsHold: boolean
  guardsReason: (typeof GUARDS_REASONS)[number] | null
  guardsBlocking: readonly BlockingGuard[]
  /** Why a family's group is not served (`placebo: not_built`), keyed by family. */
  unavailable: Readonly<Record<string, string>>
}>

export type CheckSummaryRead =
  | Readonly<{ kind: 'served'; summary: CheckSummary }>
  | Readonly<{ kind: 'unavailable'; reason: string }>
  | Readonly<{ kind: 'absent' }>

/** The reason a summary that does not fit the contract is read with. */
export const SUMMARY_UNREADABLE = 'detail_part_unreadable'

class Misfit extends Error {}
const no = (): never => {
  throw new Misfit()
}
type Json = Record<string, unknown>
const isRecord = (x: unknown): x is Json => typeof x === 'object' && x !== null && !Array.isArray(x)
const count = (x: unknown): number => (typeof x === 'number' && Number.isInteger(x) && x >= 0 ? x : no())
const text = (x: unknown): string => (typeof x === 'string' && x.length > 0 ? x : no())
const oneOf = <T extends string>(set: readonly T[], x: unknown): T => (set.includes(x as T) ? (x as T) : no())
const bool = (x: unknown): boolean => (typeof x === 'boolean' ? x : no())
const boolOrNull = (x: unknown): boolean | null => (x === null ? null : bool(x))

function readCounts(x: unknown): SummaryCounts {
  if (!isRecord(x)) no()
  const c = x as Json
  const out = { holds: count(c.holds), doesNotHold: count(c.doesNotHold), unclear: count(c.unclear), notEvaluated: count(c.notEvaluated), checks: count(c.checks) }
  // `checks` is the family's rows, so the four states add up to it: anything else is not a count of rows.
  if (out.holds + out.doesNotHold + out.unclear + out.notEvaluated !== out.checks) no()
  return out
}

/** The worst state with a non-zero count, as the backend orders them; null when there are no checks. */
function worstOf(c: SummaryCounts): SummaryState | null {
  const by: Record<SummaryState, number> = { does_not_hold: c.doesNotHold, unclear: c.unclear, not_evaluated: c.notEvaluated, holds: c.holds }
  return SUMMARY_STATES.find((s) => by[s] > 0) ?? null
}

function readGroup(x: unknown): SummaryGroup {
  if (!isRecord(x)) no()
  const g = x as Json
  const family = oneOf(SUMMARY_FAMILIES, g.family)
  const counts = readCounts(g.counts)
  const worst = g.worst === null ? null : oneOf(SUMMARY_STATES, g.worst)
  // The served `worst` must be the one its own counts give: a group that contradicts itself is not drawn.
  if (worst !== worstOf(counts)) no()
  const group = { family, counts, worst, doesNotApply: count(g.doesNotApply), notRequested: count(g.notRequested), withheld: count(g.withheld) }
  if (family === 'guard' && (counts.unclear !== 0 || group.notRequested !== 0 || group.withheld !== 0)) no()
  return group
}

function readBlocking(x: unknown): BlockingGuard {
  if (!isRecord(x)) no()
  const b = x as Json
  const id = text(b.id)
  if (!(id in GUARD_WORDS)) no()
  return { id: id as GuardId, state: oneOf(['does_not_hold', 'not_evaluated'] as const, b.state), reason: b.reason === null ? null : text(b.reason) }
}

function readSummary(x: unknown): CheckSummary {
  if (!isRecord(x)) no()
  const s = x as Json
  if (s.version !== 1) no()
  let policy: CheckSummary['policy'] = null
  if (s.policy !== null) {
    if (!isRecord(s.policy)) no()
    const p = s.policy as Json
    policy = { version: count(p.version), rigor: text(p.rigor), source: text(p.source), sha256: text(p.sha256) }
  }
  if (s.judgedOn !== 'test_periods') no()
  if (!Array.isArray(s.groups)) no()
  const list = (s.groups as unknown[]).map(readGroup)
  // Fixed order, each family at most once, the guards always there: three or four groups, or the guards alone.
  const order = list.map((g) => SUMMARY_FAMILIES.indexOf(g.family))
  if (order.some((at, i) => i > 0 && at <= order[i - 1])) no()
  const groups: Partial<Record<SummaryFamily, SummaryGroup>> = Object.fromEntries(list.map((g) => [g.family, g]))
  if (!groups.guard) no()
  const unavailable: Record<string, string> = {}
  if (s.unavailable !== undefined && s.unavailable !== null) {
    if (!isRecord(s.unavailable)) no()
    for (const [k, v] of Object.entries(s.unavailable as Json)) unavailable[k] = text(v)
  }
  // A family left out is named with its reason (claim and stress; placebo until policy v3 serves it).
  for (const family of ['claim', 'stress'] as const) if (!groups[family] && !unavailable[family]) no()
  const guardsHold = bool(s.guardsHold)
  const guardsReason = s.guardsReason === null ? null : oneOf(GUARDS_REASONS, s.guardsReason)
  if (!Array.isArray(s.guardsBlocking)) no()
  const guardsBlocking = (s.guardsBlocking as unknown[]).map(readBlocking)
  // The keep rule, as served: holding means no reason and nothing blocking; not holding names its reason.
  if (guardsHold !== (guardsReason === null) || (guardsHold && guardsBlocking.length > 0)) no()
  return {
    version: 1,
    policy,
    judgedOn: 'test_periods',
    holdOutKept: boolOrNull(s.holdOutKept ?? null),
    pickedAfterResults: boolOrNull(s.pickedAfterResults ?? null),
    groups: groups as CheckSummary['groups'],
    guardsHold,
    guardsReason,
    guardsBlocking,
    unavailable,
  }
}

/**
 * `check_summary` as the detail serves it, camelized at the edge: `present` says whether the
 * key was sent at all (absent: the flag off or an older backend). Null carries the served
 * reason (`unavailable.check_summary`); a null without one, or a block that does not fit, is
 * unavailable with `detail_part_unreadable`. Never throws.
 */
export function readCheckSummary(value: unknown, reason: unknown, present: boolean): CheckSummaryRead {
  if (!present || value === undefined) return { kind: 'absent' }
  if (value === null) return { kind: 'unavailable', reason: typeof reason === 'string' && reason ? reason : SUMMARY_UNREADABLE }
  try {
    return { kind: 'served', summary: readSummary(value) }
  } catch {
    // Fail closed: a block that does not fit is never drawn, and never breaks the page.
    return { kind: 'unavailable', reason: SUMMARY_UNREADABLE }
  }
}

/* ---------- the tally, in the reader's words ---------- */

/** Plan reasons: the tally reads "Locked" (C2-checks-free), never a number. */
export const SUMMARY_PLAN_REASONS: ReadonlySet<string> = new Set(['internal_plan_required', 'pro_plan_required', 'premium_plan_required', 'locked_plan'])

export const FAMILY_WORD: Readonly<Record<'claim' | 'stress' | 'guard', string>> = { claim: 'Claims', stress: 'Stress tests', guard: 'Guards' }
const STATE_WORDS: Readonly<Record<Exclude<SummaryState, 'holds'>, readonly [string, string]>> = {
  does_not_hold: ['does not hold', 'do not hold'],
  unclear: ['unclear', 'unclear'],
  not_evaluated: ['not run', 'not run'],
}

/** A state that does not hold, with how many: the tally's second line, worst first. */
export type StateCount = Readonly<{ state: Exclude<SummaryState, 'holds'>; n: number }>

export function notHolding(c: SummaryCounts): readonly StateCount[] {
  const all: StateCount[] = [
    { state: 'does_not_hold', n: c.doesNotHold },
    { state: 'unclear', n: c.unclear },
    { state: 'not_evaluated', n: c.notEvaluated },
  ]
  return all.filter((s) => s.n > 0)
}

/** "3 do not hold, 1 unclear", for an accessible name. */
export function statesInWords(states: readonly StateCount[]): string {
  return states.map((s) => `${s.n} ${STATE_WORDS[s.state][s.n === 1 ? 0 : 1]}`).join(', ')
}

export type TallyStat = Readonly<{
  family: 'claim' | 'stress' | 'guard'
  /** "3 of 5", or a word ("None", "Not recorded", "Locked"). */
  figure: string
  /** True when the figure is a word, drawn in the sans face. */
  word: boolean
  label: string
  states: readonly StateCount[]
  /** Judged rows the plan withholds, said beside the states ("2 locked"). */
  locked: number
  /** The full accessible name. */
  name: string
}>

export type Tally =
  | Readonly<{ kind: 'served'; stats: readonly TallyStat[]; caption: string; picked: boolean }>
  | Readonly<{ kind: 'locked'; stats: readonly TallyStat[]; reason: string }>
  | Readonly<{ kind: 'being-built'; reason: string | null }>

export const PICKED_AFTER_LINE = 'Picked after results: can hold only on the hold-out.'

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function statOf(family: 'claim' | 'stress' | 'guard', group: SummaryGroup | undefined, missing: string | undefined, picked: boolean, unreported: string | null = null): TallyStat {
  const noun = FAMILY_WORD[family]
  // Guards that do not hold with none named (an old run without guard records, `guards_incomplete`): the served reason, never "None asked for".
  if (unreported) return { family, figure: reasonWord(unreported), word: true, label: noun, states: [], locked: 0, name: `${noun}: ${reasonText(unreported)}` }
  if (!group) {
    const word = reasonWord(missing)
    return { family, figure: word, word: true, label: noun, states: [], locked: 0, name: `${noun}: ${word.toLowerCase()} for this run.` }
  }
  const c = group.counts
  const states = notHolding(c)
  const lockedLine = group.withheld ? ` ${group.withheld} more ${group.withheld === 1 ? 'is' : 'are'} locked on your plan.` : ''
  const pickedLine = family === 'claim' && picked ? ` ${PICKED_AFTER_LINE}` : ''
  if (c.checks === 0) {
    if (group.withheld) return { family, figure: 'Locked', word: true, label: noun, states: [], locked: group.withheld, name: `${noun}:${lockedLine}${pickedLine}` }
    return { family, figure: 'None', word: true, label: `${noun} asked for`, states: [], locked: 0, name: `${noun}: none asked for at this rigor.` }
  }
  const tail = states.length ? `, ${statesInWords(states)}` : ''
  return { family, figure: `${c.holds} of ${c.checks}`, word: false, label: `${noun} hold`, states, locked: group.withheld, name: `${noun}: ${c.holds} of ${c.checks} hold${tail}.${lockedLine}${pickedLine}` }
}

/** The tally from the served summary only: three stats in page order, never a total. */
export function tallyOf(read: CheckSummaryRead | undefined): Tally {
  if (!read || read.kind === 'absent') return { kind: 'being-built', reason: null }
  if (read.kind === 'unavailable') {
    if (SUMMARY_PLAN_REASONS.has(read.reason)) {
      const locked = (family: 'claim' | 'stress' | 'guard'): TallyStat => ({ family, figure: 'Locked', word: true, label: FAMILY_WORD[family], states: [], locked: 0, name: `${FAMILY_WORD[family]}: locked on your plan.` })
      return { kind: 'locked', stats: [locked('claim'), locked('stress'), locked('guard')], reason: read.reason }
    }
    return { kind: 'being-built', reason: read.reason }
  }
  const s = read.summary
  const picked = s.pickedAfterResults === true
  const unreported = guardsUnreported(read)
  const stats = (['claim', 'stress', 'guard'] as const).map((f) => statOf(f, s.groups[f], s.unavailable[f], picked, f === 'guard' ? unreported : null))
  const caption = `${s.policy ? `${cap(s.policy.rigor)} rigor` : 'Rigor not recorded'} · each group counted on its own`
  return { kind: 'served', stats, caption, picked }
}

/**
 * The served reason when the guards do not hold yet no guard is named or counted (an old run
 * without guard records: `guards_hold: false`, `guards_reason: guards_incomplete`, no
 * `guards_blocking`, a guard group of 0 checks). Null otherwise.
 */
export function guardsUnreported(read: CheckSummaryRead | undefined): string | null {
  if (read?.kind !== 'served') return null
  const s = read.summary
  if (s.guardsHold || s.guardsBlocking.length > 0) return null
  if (s.groups.guard.counts.checks > 0 && s.guardsReason !== 'guards_incomplete') return null
  return s.guardsReason ?? 'guards_incomplete'
}

/**
 * The guards that block a keep, worst first (does not hold, then not run), in the served
 * order within each state: "{first} and {n} more". Null when the guards hold or nothing is named.
 */
export function blockingGuards(read: CheckSummaryRead | undefined): Readonly<{ first: BlockingGuard; more: number; all: readonly BlockingGuard[] }> | null {
  if (read?.kind !== 'served' || read.summary.guardsHold) return null
  const all = [...read.summary.guardsBlocking.filter((g) => g.state === 'does_not_hold'), ...read.summary.guardsBlocking.filter((g) => g.state === 'not_evaluated')]
  return all.length ? { first: all[0], more: all.length - 1, all } : null
}

/**
 * One served group's line on a phone ("3 of 6 hold", with its states that do not hold), read
 * from `check_summary` only (FV-36: a line never counts the rows it folds). Null when the
 * summary or that family's group is not served; the caller says "Being built" in its place.
 */
export function groupLine(read: CheckSummaryRead | undefined, family: 'claim' | 'stress' | 'guard'): Readonly<{ text: string; states: readonly StateCount[]; words: string; withheld: number }> | null {
  if (read?.kind !== 'served') return null
  const group = read.summary.groups[family]
  if (!group) return null
  const unreported = family === 'guard' ? guardsUnreported(read) : null
  if (unreported) return { text: reasonWord(unreported), states: [], words: reasonText(unreported).replace(/\.$/, '').toLowerCase(), withheld: 0 }
  const c = group.counts
  const states = notHolding(c)
  const locked = group.withheld ? `, ${group.withheld} locked` : ''
  if (c.checks === 0) return { text: group.withheld ? 'Locked' : 'None', states: [], words: group.withheld ? `${group.withheld} locked on your plan` : 'none asked for', withheld: group.withheld }
  return { text: `${c.holds} of ${c.checks} hold`, states, words: `${c.holds} of ${c.checks} hold${states.length ? `, ${statesInWords(states)}` : ''}${locked}`, withheld: group.withheld }
}

/** The guard group's line on a phone. */
export function guardLine(read: CheckSummaryRead | undefined): Readonly<{ text: string; states: readonly StateCount[]; words: string }> | null {
  return groupLine(read, 'guard')
}

/** True when guards block a keep but none of them does not hold: they were only not run. */
export function onlyNotRun(blocking: Readonly<{ all: readonly BlockingGuard[] }>): boolean {
  return blocking.all.every((g) => g.state === 'not_evaluated')
}

/** The placebo family's count when the summary serves it (policy v3): "3 of 5 hold", with its worst state. */
export function placeboGroup(read: CheckSummaryRead | undefined): SummaryGroup | null {
  return read?.kind === 'served' ? read.summary.groups.placebo ?? null : null
}
