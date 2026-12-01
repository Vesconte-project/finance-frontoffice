import { Check, FlaskConical, Layers, Minus, X } from 'lucide-react'
import type { AlertItem, AlertTone } from '@/lib/model-lab/contract'
import { cn } from '@/lib/utils'
import styles from './alerts.module.css'

/*
 * The marks the alerts inbox is read through. Each carries its meaning in shape
 * and in words for assistive technology. None uses the gain or loss colours: an
 * alert is not a call to buy or sell, and the contract does not say what its
 * tone means beyond its three names.
 */

/** The contract's own words for `tone`: ok, warn, bad. */
const TONES: Readonly<Record<AlertTone, { label: string; Icon: typeof Check }>> = {
  ok: { label: 'OK', Icon: Check },
  warn: { label: 'Warning', Icon: Minus },
  bad: { label: 'Problem', Icon: X },
}

export function toneLabel(tone: AlertTone): string {
  return TONES[tone].label
}

/** The alert's tone: a tick, a dash or a cross, from a quiet ring to solid ink. */
export function ToneMark({ tone, size = 'md', className }: { tone: AlertTone; size?: 'sm' | 'md'; className?: string }) {
  const { label, Icon } = TONES[tone]
  return (
    <span role="img" aria-label={label} data-tone={tone} data-size={size} className={cn(styles.tone, className)}>
      <Icon aria-hidden="true" strokeWidth={2.5} />
    </span>
  )
}

export function SourceIcon({ kind, className }: { kind: AlertItem['kind']; className?: string }) {
  const Icon = kind === 'panel' ? Layers : FlaskConical
  return <Icon aria-hidden="true" strokeWidth={1.5} className={cn('h-3.5 w-3.5 shrink-0', className)} />
}

const MINUS = '−'

export function signedCount(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `${MINUS}${Math.abs(n)}` : '0'
}

type Count = Readonly<{ count: number; of: number }>

/**
 * How many models agree, or checks hold, now and before. One solid dot per model
 * or check: kept in ink, gained in ink with a ring around it, lost as a dashed
 * empty ring. Past ten, a bar with the same marks.
 */
export function CountDots({
  before,
  after,
  noun,
  className,
}: {
  before: Count | null
  after: Count
  noun: string
  className?: string
}) {
  const was = before && before.of === after.of ? before.count : null
  const change = was === null ? 0 : after.count - was
  const label = `${after.count} of ${after.of} ${noun}${was !== null && change !== 0 ? `, was ${was}` : ''}`
  const dots = after.of <= 10
  return (
    <span className={cn(styles.count, className)}>
      <span role="img" aria-label={label} className={styles.dots} data-bar={dots ? undefined : ''}>
        {dots
          ? Array.from({ length: after.of }, (_, i) => {
              const now = i < after.count
              const then = was === null ? now : i < was
              const state = now && then ? 'kept' : now ? 'gained' : then ? 'lost' : 'off'
              return <i key={i} className={styles.dot} data-state={state} />
            })
          : (
              <span className={styles.bar}>
                <i style={{ width: `${(Math.min(after.count, was ?? after.count) / after.of) * 100}%` }} data-state="kept" />
                {change !== 0 && was !== null ? (
                  <i
                    style={{ left: `${(Math.min(after.count, was) / after.of) * 100}%`, width: `${(Math.abs(change) / after.of) * 100}%` }}
                    data-state={change > 0 ? 'gained' : 'lost'}
                  />
                ) : null}
              </span>
            )}
      </span>
      <span aria-hidden="true" className={styles.countText}>
        {after.count}/{after.of}
        {change !== 0 ? <b>{signedCount(change)}</b> : null}
      </span>
    </span>
  )
}

/**
 * A panel's rule, not a count of anything: one square slot per model, the slots
 * the rule needs hatched, so it never reads as models that agree.
 */
export function NeededMark({ needed, of }: { needed: number; of: number }) {
  const slots = Math.min(of, 10)
  return (
    <span className={styles.count}>
      <span role="img" aria-label={`${needed} of ${of} models needed`} className={styles.needs}>
        {Array.from({ length: slots }, (_, i) => <i key={i} data-needed={i < Math.round((needed / of) * slots) ? '' : undefined} />)}
      </span>
      <span aria-hidden="true" className={styles.countText}>{needed} of {of}</span>
    </span>
  )
}
