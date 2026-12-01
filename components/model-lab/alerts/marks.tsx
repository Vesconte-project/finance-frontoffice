import { Check, FlaskConical, Layers, Minus, X } from 'lucide-react'
import type { AlertItem, AlertTone } from '@/lib/model-lab/contract'
import { cn } from '@/lib/utils'
import styles from './alerts.module.css'

/*
 * The marks the alerts inbox is read through. Each carries its meaning in shape
 * and in words for assistive technology, so colour is never the only cue.
 */

const TONES: Readonly<Record<AlertTone, { label: string; Icon: typeof Check }>> = {
  ok: { label: 'Positive', Icon: Check },
  warn: { label: 'Mixed', Icon: Minus },
  bad: { label: 'Negative', Icon: X },
}

export function toneLabel(tone: AlertTone): string {
  return TONES[tone].label
}

/** The alert's tone: a tick, a dash or a cross in a ring. */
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
 * How strong, against the scale and, for a panel, the agreement its rule needs.
 * One dot per model or check: kept in ink, gained in the positive colour, lost
 * as an empty ring in the negative colour. A tick stands after the last dot the
 * rule needs. Past ten, a bar with the same marks.
 */
export function CountDots({
  before,
  after,
  needed = null,
  noun,
  label: named,
  className,
}: {
  before: Count | null
  after: Count
  needed?: number | null
  noun: string
  /** Replaces the spoken reading when the dots show something other than a count. */
  label?: string
  className?: string
}) {
  const was = before && before.of === after.of ? before.count : null
  const change = was === null ? 0 : after.count - was
  const label = named ?? `${after.count} of ${after.of} ${noun}${was !== null && change !== 0 ? `, was ${was}` : ''}${needed !== null ? `, ${needed} needed` : ''}`
  const dots = after.of <= 10
  return (
    <span className={cn(styles.count, className)}>
      <span role="img" aria-label={label} className={styles.dots} data-bar={dots ? undefined : ''}>
        {dots
          ? Array.from({ length: after.of }, (_, i) => {
              const now = i < after.count
              const then = was === null ? now : i < was
              const state = now && then ? 'kept' : now ? 'gained' : then ? 'lost' : 'off'
              return (
                <span key={i} className={styles.dotSlot}>
                  <i className={styles.dot} data-state={state} />
                  {needed !== null && i === needed - 1 && needed < after.of ? <i className={styles.needed} /> : null}
                </span>
              )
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
                {needed !== null ? <i className={styles.barNeeded} style={{ left: `${(needed / after.of) * 100}%` }} /> : null}
              </span>
            )}
      </span>
      <span aria-hidden="true" className={styles.countText}>
        {after.count}/{after.of}
        {change !== 0 ? <b data-sign={change > 0 ? 'up' : 'down'}>{signedCount(change)}</b> : null}
      </span>
    </span>
  )
}

/** A panel's alerts in the last seven days, one segment per alert its weekly limit allows. */
export function LimitMeter({ used, cap }: { used: number; cap: number }) {
  const shown = Math.min(cap, 20)
  return (
    <span role="img" aria-label={`${used} alerts in 7 days, limit ${cap} a week`} className={styles.limit}>
      {Array.from({ length: shown }, (_, i) => <i key={i} data-on={i < used ? '' : undefined} />)}
    </span>
  )
}
