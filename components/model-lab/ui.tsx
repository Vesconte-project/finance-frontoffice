import { Check, Minus, X } from 'lucide-react'
import type { CheckState, LimitState } from '@/lib/model-lab/contract'
import { cn } from '@/lib/utils'
import { formatFullDay } from '@/lib/format-date'
import alertStyles from './alerts/alerts.module.css'

const CHECK_LABEL: Readonly<Record<CheckState, string>> = { holds: 'Holds', partly: 'Partly', fails: 'Does not hold' }

/*
 * Check marks are drawn in the alerts inbox's ink language (`alerts/marks.tsx`,
 * `ToneMark`): a tick in a quiet ring, a dash in an ink ring, a cross in solid
 * ink. No gain or loss colour: a check that holds is not a call to buy, and one
 * that does not hold is not a loss. The word is always in the accessible name.
 */
const CHECK_TONE: Readonly<Record<CheckState, 'ok' | 'warn' | 'bad'>> = { holds: 'ok', partly: 'warn', fails: 'bad' }
const CHECK_ICON: Readonly<Record<CheckState, typeof Check>> = { holds: Check, partly: Minus, fails: X }

/** A check's state as a shape with its word: Holds, Partly, Does not hold. */
export function CheckMark({ state, size = 'md', className }: { state: CheckState; size?: 'sm' | 'md'; className?: string }) {
  const Icon = CHECK_ICON[state]
  return (
    <span role="img" aria-label={CHECK_LABEL[state]} data-tone={CHECK_TONE[state]} data-size={size} data-check={state} className={cn(alertStyles.tone, className)}>
      <Icon aria-hidden="true" strokeWidth={2.5} />
    </span>
  )
}

export function checkLabel(state: CheckState): string {
  return CHECK_LABEL[state]
}

/** What a test can support: known as a tick, partly as a dash, not established as an empty dashed ring. */
export function LimitMark({ state, size = 'md', className }: { state: LimitState; size?: 'sm' | 'md'; className?: string }) {
  if (state === 'known') return <CheckMark state="holds" size={size} className={className} />
  if (state === 'partly') return <CheckMark state="partly" size={size} className={className} />
  return <span role="img" aria-label="Not established" data-tone="ok" data-size={size} data-limit="unknown" className={cn(alertStyles.tone, '!border-dashed', className)} />
}

/** A plain label. It never carries a verdict, only a fact such as a count. */
export function Tag({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex h-6 items-center rounded-md border border-[var(--line)] bg-[var(--surface)] px-2 text-label-sm text-content-secondary', className)}>
      {children}
    </span>
  )
}

export function Note({ children, tone = 'plain', className }: { children: React.ReactNode; tone?: 'plain' | 'warn'; className?: string }) {
  return (
    <div
      className={cn(
        'rounded-md border border-[var(--line)] border-l-[3px] bg-[var(--surface)] px-4 py-3 text-body-sm text-content-primary',
        tone === 'warn' ? 'border-l-[var(--down)]' : 'border-l-[var(--line-strong)]',
        className
      )}
    >
      {children}
    </div>
  )
}

export function Section({ title, aside, children, className }: { title: string; aside?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('overflow-hidden rounded-md border border-[var(--line)] bg-[var(--surface)]', className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--line)] px-5 py-3">
        <h2 className="text-card-title text-content-primary">{title}</h2>
        {aside ? <div className="text-caption text-content-muted">{aside}</div> : null}
      </div>
      <div className="p-5">{children}</div>
    </section>
  )
}

/**
 * A Model Lab page's title and its actions. There is no lede under the title (the
 * copy budget in `docs/design/design-system.md`, "Copy").
 */
export function PageTitle({ title, actions }: {
  title: string
  /** @deprecated Not rendered: a page title carries no lede. Kept so older callers compile. */
  children?: React.ReactNode
  actions?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <h1 className="text-page-title text-content-primary">{title}</h1>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

/** The one line every Model Lab result page ends with. */
export const PAST_DATA_NOTE = 'Past data only. Not a forecast, not advice.'

/** The shared past-data footnote: one quiet line at the foot of a page. */
export function PastDataNote({ className }: { className?: string }) {
  return <p className={cn('text-caption text-content-muted', className)} data-past-data-note="">{PAST_DATA_NOTE}</p>
}

const MINUS = '\u2212'

/** A signed percentage from a fraction, `+12.3%` or `−4.2%`, with the true minus sign. */
export const pct = (x: number, digits = 1) => {
  const text = (Math.abs(x) * 100).toFixed(digits)
  return `${x < 0 && Number(text) !== 0 ? MINUS : '+'}${text}%`
}
/** A signed number, `+1.5` or `−0.8`, with the true minus sign. */
export const signed = (x: number, digits = 1) => {
  const text = Math.abs(x).toFixed(digits)
  return `${x < 0 && Number(text) !== 0 ? MINUS : '+'}${text}`
}

export function formatDate(iso: string): string {
  return formatFullDay(iso) ?? iso
}

export function formatWhen(iso: string, nowMs = Date.now()): string {
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return iso
  const days = Math.floor((nowMs - t) / 86_400_000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`
  return formatDate(iso)
}
