import type { AvailabilityTag } from '@/lib/model-lab/availability'
import { BLOCK_STATE_WORD, LOCKED_SLOT_HEIGHT, familyColor, planName, type BlockState, type LockedStructure } from '@/lib/model-lab/frame'
import MissingValue from '@/components/ui/MissingValue'
import { cn } from '@/lib/utils'
import AvailTag from './AvailTag'

/**
 * One result block: a solid panel with its title, its availability tag and one of four
 * states (FO-4; the backend's `ResultBlockState`):
 * - `ok`: the block's content;
 * - `not_applicable`: one quiet line, "Does not apply: <reason>", never a failure or a pass;
 * - `not_evaluated`: the dashed missing-value mark with its reason (FV-19);
 * - `locked`: the block at its full size (FV-37, round-3 RunReport-Checks): its title, the
 *   one "Locked · plan" tag, as on the board, its structure with no values (`LockedBody`: the
 *   rows' names and an empty slot for each value, a chart's empty plot, or one plain slot at
 *   the block's height) and its reason, which names the plan it needs.
 *   No upgrade action (decision 5), and the content is never rendered: `children` is ignored,
 *   and the data is not sent to this reader.
 * A family hue may draw the 2px top rule; the title stays in ink.
 */
export default function BlockFrame({
  title,
  state = 'ok',
  reason,
  tag,
  aside,
  note,
  family,
  level = 2,
  plan,
  structure,
  children,
  className,
}: {
  title: string
  state?: BlockState
  /** The catalogue's one line on why the block is not drawn; required in practice for every state but `ok`. */
  reason?: string | null
  /** The block's availability, when it is not plainly available. */
  tag?: Readonly<{ tag: AvailabilityTag; reason?: string | null }>
  /** Right of the title: a control that changes this block, or a fact such as a count. */
  aside?: React.ReactNode
  /** One line under the title on what its figures are, where the page shows others beside them. */
  note?: string | null
  /** A family whose hue draws the top rule. */
  family?: string
  level?: 2 | 3
  /** `locked`: the plan the block needs, as the catalogue serves it (`internal`, `pro`). */
  plan?: string | null
  /** `locked`: the block's shape without values (`LOCKED_STRUCTURE`); one plain slot when absent. */
  structure?: LockedStructure | null
  children?: React.ReactNode
  className?: string
}) {
  const Heading = level === 3 ? 'h3' : 'h2'
  const locked = state === 'locked'
  // Locked: the reason closes the body (`LockedBody`), so the tag does not say it a second time.
  const shownTag = locked ? { tag: 'Locked · plan' as const, reason: null } : tag
  return (
    <section
      aria-label={title}
      data-block-state={state}
      data-locked-plan={locked && plan ? plan : undefined}
      className={cn('relative min-w-0 overflow-hidden rounded-md border border-[var(--line)] bg-[var(--surface)] p-5', className)}
    >
      {family ? <span aria-hidden="true" className="absolute left-0 top-0 h-0.5 w-3/5" style={{ background: `linear-gradient(90deg, ${familyColor(family)}, transparent)` }} /> : null}
      <div className={cn('flex flex-wrap items-start justify-between gap-3', note && !locked ? 'mb-1' : 'mb-3')}>
        <Heading className="text-card-title text-content-primary">{title}</Heading>
        <div className="flex flex-wrap items-center gap-3">
          {locked ? null : aside}
          {shownTag ? <AvailTag tag={shownTag.tag} reason={shownTag.reason} /> : null}
        </div>
      </div>
      {note && !locked ? <p className="mb-3 text-caption text-content-secondary" data-block-note="">{note}</p> : null}
      {state === 'ok' ? (
        children
      ) : state === 'not_evaluated' ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <MissingValue reason={BLOCK_STATE_WORD.not_evaluated} subject={title} variant="label" />
          {reason ? <span className="text-caption text-content-muted">{reason}</span> : null}
        </div>
      ) : locked ? (
        <LockedBody structure={structure ?? null} reason={reason ?? null} plan={plan ?? null} />
      ) : (
        <p className="text-body-sm text-content-muted">{`${BLOCK_STATE_WORD.not_applicable}${reason ? `: ${reason}` : ''}`}</p>
      )}
    </section>
  )
}

/**
 * A locked block's body at full size: the structure the board draws, with no values. Rows
 * keep their names and a neutral slot where each value would be; a chart keeps its plot's
 * height with its frame only; any other block keeps one plain slot at its height, never rows
 * it does not have. Slots are solid and quiet, never dashed (dashed means a missing value or
 * "Being built") and never a made-up figure. The reason, which names the plan, closes the block;
 * without one, the plan's name stands in its place.
 */
export function LockedBody({ structure, reason, plan, dense = false }: { structure: LockedStructure | null; reason: string | null; plan?: string | null; /** Rows at the check rows' height (the Checks cards, about 30 px), not the block rows'. */ dense?: boolean }) {
  const needs = planName(plan)
  const note = reason ?? (needs ? `Values shown on the ${needs}.` : 'Values not shown on your plan.')
  const shape = structure ?? { slotHeight: LOCKED_SLOT_HEIGHT }
  return (
    <div className="space-y-3" data-locked-body="">
      {'rows' in shape ? (
        <ul aria-hidden="true" className="divide-y divide-[var(--line)]" data-locked-rows={shape.rows.length}>
          {shape.rows.map((name) => (
            <li key={name} className={cn('flex items-center gap-3', dense ? 'min-h-[30px] py-1 max-md:min-h-11' : 'min-h-9 py-2')} data-locked-row="">
              <span className="h-2.5 w-2.5 shrink-0 rounded-[2px] bg-[var(--line)]" />
              <span className="min-w-0 flex-1 truncate text-body-sm text-content-secondary">{name}</span>
              <span className="ml-auto h-2.5 w-14 shrink-0 rounded-sm bg-[var(--line)]" data-locked-slot="" />
            </li>
          ))}
        </ul>
      ) : 'columns' in shape ? (
        <dl aria-hidden="true" className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 sm:gap-4" data-locked-columns={shape.columns.length}>
          {shape.columns.map((name) => (
            <div key={name} className="flex min-w-0 flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:gap-3" data-locked-row="">
              <dt className="w-full min-w-0 truncate text-caption text-content-secondary sm:w-auto" title={name}>{name}</dt>
              <dd className="h-2.5 w-14 shrink-0 rounded-sm bg-[var(--line)]" data-locked-slot="" />
            </div>
          ))}
        </dl>
      ) : 'chartHeight' in shape ? (
        <div aria-hidden="true" className="grid grid-rows-4 rounded-sm border border-[var(--line)]" style={{ height: shape.chartHeight }} data-locked-chart="">
          {[0, 1, 2, 3].map((i) => <span key={i} className={i < 3 ? 'border-b border-[var(--line-soft,var(--line))]' : undefined} />)}
        </div>
      ) : (
        <div aria-hidden="true" className="rounded-sm border border-[var(--line)]" style={{ height: shape.slotHeight }} data-locked-slot-block="" />
      )}
      <p className="text-caption text-content-muted">{note}</p>
    </div>
  )
}
