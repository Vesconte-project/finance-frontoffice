import Link from 'next/link'
import MissingValue from '@/components/ui/MissingValue'
import type { Viewer } from '@/lib/model-lab/contract'
import { formatDay, formatFullDay } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'

const round1 = (x: number) => Math.round(x * 10) / 10

/**
 * The Lab frame's allowance: what is left of the period's credits (or an admin's
 * budget), drawn as a length on a track, and when it renews. A balance the server
 * cannot read is the missing-value mark, never zero. A free account has no
 * allowance to draw: tests are a Pro feature, so it reads its plan and where to see
 * the plans, and how long earlier Pro results are kept.
 */
export default function Allowance({ viewer }: { viewer: Viewer }) {
  if (viewer.plan === 'free') {
    const kept = formatFullDay(viewer.premiumDeletedAt)
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-label-sm" data-allowance="free">
        <span className="inline-flex h-6 items-center rounded-md border border-[var(--line)] px-2 text-content-secondary">Free plan</span>
        {kept ? <span className="text-content-muted">Pro results kept until {kept}</span> : null}
        <Link href="/pricing" className="inline-flex min-h-6 items-center text-[var(--color-accent)] underline underline-offset-2">See plans</Link>
      </div>
    )
  }
  const { quota } = viewer
  // Round-3 Home: "Coins" for a customer's allowance; an admin's budget keeps its own word.
  const name = quota.kind === 'budget' ? 'Budget' : 'Coins'
  const renews = formatDay(quota.periodEndsAt)
  if (quota.remaining === null || quota.limit === null || quota.limit <= 0) {
    return (
      <div className="flex items-center gap-2 text-label-sm text-content-muted" data-allowance="unknown">
        <span>{name}</span>
        <MissingValue reason={MISSING_REASON.notKnown} subject={name} />
      </div>
    )
  }
  const left = round1(quota.remaining)
  const share = Math.max(0, Math.min(1, quota.remaining / quota.limit))
  const unit = left === 1 ? quota.unit.one : quota.unit.many
  const label = `${name}: ${left} of ${quota.limit} ${unit} left${renews ? `, renews ${renews}` : ''}`
  // The board's block: the word and the renewal on one line, the track, then "40 of 60 left" in large figures.
  return (
    <div className="w-full min-w-0 space-y-1.5 sm:w-56" data-allowance="meter">
      <div className="flex items-baseline justify-between gap-3 text-caption">
        <span className="inline-flex items-center gap-1.5 text-content-secondary">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full border border-current" />
          {name}
        </span>
        {renews ? <span aria-hidden="true" className="whitespace-nowrap text-content-muted">Renews {renews}</span> : null}
      </div>
      <span role="img" aria-label={label} className="relative block h-1.5 w-full overflow-hidden rounded-[2px] border border-[var(--line-strong)]">
        <i className="absolute inset-y-0 left-0 block bg-[var(--text-small)] forced-colors:bg-[CanvasText]" style={{ width: `${share * 100}%` }} />
      </span>
      <p aria-hidden="true" className="whitespace-nowrap font-mono tabular-nums text-content-secondary">
        <span className="text-[18px] text-content-primary">{left}</span> of {quota.limit} left
      </p>
    </div>
  )
}
