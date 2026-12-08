import Link from 'next/link'
import MissingValue from '@/components/ui/MissingValue'
import type { Viewer } from '@/lib/model-lab/contract'
import { formatDay, formatFullDay } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import { cn } from '@/lib/utils'
import HeadTip from './home/HeadTip'

const round1 = (x: number) => Math.round(x * 10) / 10
/** The ring's radius in its 44-unit box: a 3-unit stroke inside the edge. */
const RING_R = 19.5

/**
 * The Lab home's allowance: what is left of the period's credits (or an admin's
 * budget), drawn as the filled share of a ring with the balance inside it; the exact
 * balance and when it renews open on hover, focus or a tap. A balance the server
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
  // A ring that empties as the period's allowance is spent, what is left written inside it
  // (whole above 99, so it fits); the exact balance and the renewal day open from it (FV, 2026-12-08).
  const inside = left >= 100 ? String(Math.round(left)) : String(left)
  return (
    <span className="inline-flex" data-allowance="meter" data-allowance-share={share.toFixed(3)}>
      <HeadTip
        pin
        tip={
          <>
            <span className="font-mono tabular-nums"><span className="font-medium">{left}</span> of {quota.limit} {unit}</span>
            {renews ? <span className="text-content-secondary">Renews {renews}</span> : null}
          </>
        }
      >
          <button type="button" className="relative inline-flex h-11 w-11 cursor-help items-center justify-center rounded-full bg-[var(--bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
            <svg role="img" aria-label={label} viewBox="0 0 44 44" className="absolute inset-0 h-full w-full -rotate-90">
              <circle cx="22" cy="22" r={RING_R} fill="none" strokeWidth="3" className="stroke-[var(--line-strong)]" />
              <circle cx="22" cy="22" r={RING_R} fill="none" strokeWidth="3" strokeLinecap="butt" pathLength={100} strokeDasharray={`${share * 100} 100`} className="stroke-[var(--text)] forced-colors:stroke-[CanvasText]" />
            </svg>
            <span aria-hidden="true" className={cn('relative font-mono tabular-nums text-content-primary', inside.length > 3 ? 'text-[12px] tracking-tight' : 'text-[13px]')}>{inside}</span>
          </button>
      </HeadTip>
    </span>
  )
}
