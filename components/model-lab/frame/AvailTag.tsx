import type { AvailabilityTag } from '@/lib/model-lab/availability'
import { AVAIL_SHAPE, type AvailShape } from '@/lib/model-lab/frame'
import { cn } from '@/lib/utils'
import { Tag } from '../ui'

/*
 * The five availability shapes of the round-3 boards (common.avail), drawn in quiet ink:
 * never the up, down or accent hue, so a tag never reads as a verdict or a selection.
 */
const SHAPE_CLASS: Readonly<Record<AvailShape, string>> = {
  dot: 'h-[7px] w-[7px] rounded-full bg-[var(--text-small)]',
  half: 'h-[7px] w-[7px] rounded-full border border-[var(--text-small)] bg-[linear-gradient(90deg,var(--text-small)_50%,transparent_50%)]',
  ring: 'h-[7px] w-[7px] rounded-full border border-[var(--text-small)]',
  diamond: 'h-[6px] w-[6px] rotate-45 border border-[var(--text-small)]',
  square: 'h-[7px] w-[7px] border border-[var(--text-small)]',
}

/**
 * An availability tag: an ink shape and its word (N-decisions §9), a variant of the Lab's
 * `Tag`. The words come from `availability()` only. A tag never appears alone: its one line
 * of reason is in the accessible name and the tip, or written beside it by the caller.
 * "Locked · plan" carries no upgrade action (decision 5).
 */
export default function AvailTag({ tag, reason, className }: { tag: AvailabilityTag; reason?: string | null; className?: string }) {
  const shape = AVAIL_SHAPE[tag]
  return (
    <Tag className={cn('h-5 shrink-0 gap-1.5 rounded-[3px] border-[var(--line-soft)] bg-transparent px-[7px] font-mono text-[11px] text-[var(--text-small)]', className)}>
      <span aria-hidden="true" className={cn('inline-block shrink-0 box-border', SHAPE_CLASS[shape])} data-shape={shape} />
      <span title={reason ?? undefined}>
        {tag}
        {reason ? <span className="sr-only">. {reason}</span> : null}
      </span>
    </Tag>
  )
}
