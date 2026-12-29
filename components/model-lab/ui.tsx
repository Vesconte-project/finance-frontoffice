import { Fragment } from 'react'
import { Check, Minus, X, History } from 'lucide-react'
import type { CheckState } from '@/lib/model-lab/contract'
import { cn } from '@/lib/utils'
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

/** A plain label. It never carries a verdict, only a fact such as a count. */
export function Tag({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex h-6 items-center rounded-md border border-[var(--line)] bg-[var(--surface)] px-2 text-label-sm text-content-secondary', className)}>
      {children}
    </span>
  )
}

export function Section({ title, aside, children, className, level = 2 }: { title: string; aside?: React.ReactNode; children: React.ReactNode; className?: string; /** 3 when the section sits inside a page block that has its own heading. */ level?: 2 | 3 }) {
  const Heading = level === 3 ? 'h3' : 'h2'
  return (
    <section className={cn('overflow-hidden rounded-md border border-[var(--line)] bg-[var(--surface)]', className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--line)] px-5 py-3">
        <Heading className="text-card-title text-content-primary">{title}</Heading>
        {aside ? <div className="text-caption text-content-muted">{aside}</div> : null}
      </div>
      <div className="p-5">{children}</div>
    </section>
  )
}

/** An input's column name, free to go to a second line after an underscore: a long one never leaves a phone or its tile. */
export function ColumnName({ id }: { id: string }) {
  return id.split(/(?<=_)/).map((piece, index) => <Fragment key={index}>{index > 0 ? <wbr /> : null}{piece}</Fragment>)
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
      <h1 className="text-page-title text-content-primary"><ColumnName id={title} /></h1>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

/** The one line every Model Lab result page ends with. */
export const PAST_DATA_NOTE = 'Past data only. Not a forecast, not advice.'

/** The shared past-data note: one line beside the results it qualifies, led by the mark of looking back. */
export function PastDataNote({ className }: { className?: string }) {
  return (
    <p className={cn('inline-flex items-center gap-1.5 text-caption text-content-secondary', className)} data-past-data-note="">
      <History aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-content-muted" strokeWidth={1.75} />
      {PAST_DATA_NOTE}
    </p>
  )
}

const MINUS = '\u2212'

/**
 * A signed percentage from a FRACTION (0.123 → `+12.3%`), with the true minus sign. Never for a
 * value the platform serves in percent (thesis lines, run index, evidence, shared theses): those
 * print with `percent` (`lib/model-lab/runs-view.ts`).
 */
export const pct = (x: number, digits = 1) => {
  const text = (Math.abs(x) * 100).toFixed(digits)
  return `${x < 0 && Number(text) !== 0 ? MINUS : '+'}${text}%`
}
/** A signed number, `+1.5` or `−0.8`, with the true minus sign. */
export const signed = (x: number, digits = 1) => {
  const text = Math.abs(x).toFixed(digits)
  return `${x < 0 && Number(text) !== 0 ? MINUS : '+'}${text}`
}
