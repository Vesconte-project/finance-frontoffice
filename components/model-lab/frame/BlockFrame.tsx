import type { AvailabilityTag } from '@/lib/model-lab/availability'
import { BLOCK_STATE_WORD, familyColor, type BlockState } from '@/lib/model-lab/frame'
import MissingValue from '@/components/ui/MissingValue'
import { cn } from '@/lib/utils'
import AvailTag from './AvailTag'

/**
 * One result block: a solid panel with its title, its availability tag and one of four
 * states (FO-4; the backend's `ResultBlockState`):
 * - `ok`: the block's content;
 * - `not_applicable`: one quiet line, "Does not apply: <reason>", never a failure or a pass;
 * - `not_evaluated`: the dashed missing-value mark with its reason (FV-19);
 * - `locked`: the "Locked · plan" tag and its reason. No upgrade action (decision 5), and
 *   the content is never rendered: the data is not sent to this reader.
 * A family hue may draw the 2px top rule; the title stays in ink.
 */
export default function BlockFrame({
  title,
  state = 'ok',
  reason,
  tag,
  aside,
  family,
  level = 2,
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
  /** A family whose hue draws the top rule. */
  family?: string
  level?: 2 | 3
  children?: React.ReactNode
  className?: string
}) {
  const Heading = level === 3 ? 'h3' : 'h2'
  const locked = state === 'locked'
  const shownTag = locked ? { tag: 'Locked · plan' as const, reason } : tag
  return (
    <section
      aria-label={title}
      data-block-state={state}
      className={cn('relative min-w-0 overflow-hidden rounded-md border border-[var(--line)] bg-[var(--surface)] p-5', className)}
    >
      {family ? <span aria-hidden="true" className="absolute left-0 top-0 h-0.5 w-3/5" style={{ background: `linear-gradient(90deg, ${familyColor(family)}, transparent)` }} /> : null}
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <Heading className="text-card-title text-content-primary">{title}</Heading>
        <div className="flex flex-wrap items-center gap-3">
          {aside}
          {shownTag ? <AvailTag tag={shownTag.tag} reason={shownTag.reason} /> : null}
        </div>
      </div>
      {state === 'ok' ? (
        children
      ) : state === 'not_evaluated' ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <MissingValue reason={BLOCK_STATE_WORD.not_evaluated} subject={title} variant="label" />
          {reason ? <span className="text-caption text-content-muted">{reason}</span> : null}
        </div>
      ) : (
        <p className="text-body-sm text-content-muted">{state === 'not_applicable' ? `${BLOCK_STATE_WORD.not_applicable}${reason ? `: ${reason}` : ''}` : reason ?? BLOCK_STATE_WORD.locked}</p>
      )}
    </section>
  )
}
