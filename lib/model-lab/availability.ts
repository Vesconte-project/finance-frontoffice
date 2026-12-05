import type { Plan } from './contract'

/*
 * Availability tags (N-decisions §9). Five words, one mapping from the backend's states,
 * in this one function, so collapsing a tag for a public launch is a one-line change.
 *
 * | Backend state                                         | Tag              |
 * | `available`                                           | Available        |
 * | `not_yet` (capabilities v1), `needs_engine`, `not_available` | Not yet   |
 * | `needs_data`                                          | Needs data       |
 * | `needs_decision`                                      | Needs a decision |
 * | the plan withholds it (`locked_plan` in capabilities v1, `internal_plan_required`, `locked`) | Locked · plan |
 * | `retired`                                             | not shown        |
 * | `preview`, or a state this site does not know         | not shown (decided when the first one appears) |
 *
 * Two rules. "Locked · plan" never carries an upgrade action until counsel answers
 * (decision 5): `upgrade` is always false. Every tag carries its one line of reason from
 * the catalogue; a tag never appears alone.
 */

export const AVAILABILITY_TAGS = ['Available', 'Not yet', 'Needs data', 'Needs a decision', 'Locked · plan'] as const
export type AvailabilityTag = (typeof AVAILABILITY_TAGS)[number]

export type AvailabilityEntry = Readonly<{
  /** The backend's state word for the entry. */
  state: string
  /** The catalogue's one line of reason; null when the catalogue has none. */
  reason?: string | null
  /** Plans that may use the entry; absent means every plan. */
  plans?: readonly Plan[] | null
}>

export type Availability = Readonly<{
  tag: AvailabilityTag
  reason: string | null
  /** Only an available entry is chosen; every other tag is shown and not selectable. */
  selectable: boolean
  /** Decision 5: no upgrade button on "Locked · plan". */
  upgrade: false
}>

const BY_STATE: Readonly<Record<string, AvailabilityTag>> = {
  available: 'Available',
  not_yet: 'Not yet',
  needs_engine: 'Not yet',
  not_available: 'Not yet',
  needs_data: 'Needs data',
  needs_decision: 'Needs a decision',
  locked_plan: 'Locked · plan',
  internal_plan_required: 'Locked · plan',
  // finance-backend `model_lab_plan_gate.reason()` once `PLAN_REASONS_ENABLED` is on.
  pro_plan_required: 'Locked · plan',
  premium_plan_required: 'Locked · plan',
  locked: 'Locked · plan',
}

/**
 * The tag for one entry and one viewer, or null when it is not shown. The lock rule: an
 * entry the backend withholds from the plan is "Locked · plan"; an available entry whose
 * plans leave out the viewer's plan is "Locked · plan" too. An entry that is not available
 * for another reason keeps that reason's tag: the plan is not what stops it.
 */
export function availability(entry: AvailabilityEntry, viewer: Readonly<{ plan: Plan }>): Availability | null {
  const mapped = BY_STATE[entry.state]
  if (!mapped) return null
  const planLocked = mapped === 'Available' && !!entry.plans && !entry.plans.includes(viewer.plan)
  const tag: AvailabilityTag = planLocked ? 'Locked · plan' : mapped
  return { tag, reason: entry.reason ?? null, selectable: tag === 'Available', upgrade: false }
}
