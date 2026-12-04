import { Check, Hourglass, X, type LucideIcon } from 'lucide-react'
import alertStyles from '@/components/model-lab/alerts/alerts.module.css'
import type { Candidate } from '@/lib/model-lab/models'

/**
 * Where a candidate stands in the backoffice, in its own three words, drawn in the
 * inbox's ink shapes: waiting in a quiet ring, approved in an ink ring, declined in
 * solid ink. No gain or loss colour: neither is a call to buy or sell. Reported only:
 * no route here decides.
 */
const REVIEW: Readonly<Record<Candidate['review'], { label: string; tone: 'ok' | 'warn' | 'bad'; Icon: LucideIcon }>> = {
  waiting: { label: 'Waiting for review', tone: 'ok', Icon: Hourglass },
  approved: { label: 'Approved', tone: 'warn', Icon: Check },
  declined: { label: 'Declined', tone: 'bad', Icon: X },
}

export function ReviewState({ review }: { review: Candidate['review'] }) {
  const { label, tone, Icon } = REVIEW[review]
  return (
    <span className="inline-flex items-center gap-2 text-label-sm text-content-primary" data-review={review}>
      <span aria-hidden="true" data-tone={tone} data-size="sm" className={alertStyles.tone}><Icon strokeWidth={2.5} /></span>
      {label}
    </span>
  )
}

/** The claims judged on the hold-out when the owner proposed it, counted inside the claim family only. */
export function ClaimTally({ candidate }: { candidate: Candidate }) {
  const claims = candidate.holdOut.claims ?? []
  const judged = claims.filter((c) => c.state !== 'not_evaluated')
  const holds = judged.filter((c) => c.state === 'holds').length
  return (
    <span className="inline-flex items-center gap-1.5 text-caption text-content-muted" data-claim-tally="">
      Claims on hold-out <span className="font-mono tabular-nums text-content-primary">{holds} of {judged.length}</span> hold
    </span>
  )
}
