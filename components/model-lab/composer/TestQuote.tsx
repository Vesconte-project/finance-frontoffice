import { Minus, X } from 'lucide-react'
import MissingValue from '@/components/ui/MissingValue'
import { buttonClass } from '@/components/ui/Button'
import type { PreflightFinding, Quota, Quote } from '@/lib/model-lab/contract'
import {
  STAGE_DOTS_MAX,
  allowanceFigure,
  allowanceMeter,
  allowanceWords,
  amountFigure,
  amountText,
  duplicateRefusal,
  findingCounts,
  type holdOutLater,
  priceRows,
  showsReuse,
  sortedFindings,
  stageEncoding,
  stageRows,
  variantsText,
} from '@/lib/model-lab/composer-view'
import { formatDay } from '@/lib/format-date'
import { readStageCounts } from '@/lib/model-lab/results'
import { stageCountsText } from '@/lib/model-lab/set-honesty'
import StatePrompt from '@/components/ui/StatePrompt'
import { MISSING_REASON } from '@/lib/missing-value'
import { cn } from '@/lib/utils'
import alertStyles from '../alerts/alerts.module.css'
import styles from './composer.module.css'

/*
 * The pieces of "Your run", each answering one question from the quote the
 * platform sends: what runs, what it costs by step, how that sits in the
 * allowance, and what has to change before it can run.
 */

function Heading({ children, id }: { children: React.ReactNode; id?: string }) {
  return <h3 id={id} className="text-label-sm font-medium text-content-primary">{children}</h3>
}

/** How many trainings, rule sets and simulations the run makes: one ink dot each, or bars past 24. */
export function WhatRuns({ quote, reuse }: { quote: Quote; reuse: boolean }) {
  const rows = stageRows(quote)
  const distinct = readStageCounts(quote.stageCounts)
  const encoding = stageEncoding(rows)
  const scale = Math.max(1, ...rows.map((row) => row.count))
  return (
    <div className="space-y-2" data-composer-runs="">
      <div className="flex items-baseline justify-between gap-3">
        <Heading>In this run</Heading>
        <span className="font-mono text-label-sm tabular-nums text-content-primary" data-composer-variants="">
          {distinct ? stageCountsText(distinct) : variantsText(quote.variants)}
        </span>
      </div>
      <dl className={styles.rows}>
        {rows.map((row) => (
          <div key={row.key} className={styles.row}>
            <dt className={styles.rowLabel}>{row.label}</dt>
            <dd className="m-0 min-w-0" aria-hidden="true">
              {encoding === 'dots' ? (
                <span className={styles.dots}>
                  {row.count === 0 ? <i data-empty="" /> : Array.from({ length: Math.min(row.count, STAGE_DOTS_MAX) }, (_, i) => <i key={i} />)}
                </span>
              ) : (
                <span className={styles.track}>
                  <i style={{ width: `${(row.count / scale) * 100}%` }} />
                </span>
              )}
            </dd>
            <dd className={cn(styles.rowFigure, 'm-0')}>
              <span className="sr-only">{row.label}: </span>
              {row.count}
            </dd>
            {row.key === 'trainings' && row.count === 0 && reuse ? <dd className={cn(styles.rowNote, 'm-0')}>Trained model reused</dd> : null}
          </div>
        ))}
      </dl>
    </div>
  )
}

/** The quote's lines as bars on its total, the total, and the total without reuse when the quote says reuse saves. */
export function PriceBars({ quote }: { quote: Quote }) {
  const rows = priceRows(quote)
  const reuse = showsReuse(quote)
  const reuseScale = Math.max(quote.naiveTotal, quote.total)
  return (
    <div className="space-y-2" data-composer-price="">
      <div className="flex items-baseline justify-between gap-3">
        <Heading>Price by step</Heading>
        <span className="text-caption text-content-muted">{quote.unit.many}</span>
      </div>
      <dl className={styles.rows}>
        {rows.map(({ line, share }) => (
          <div key={line.key ?? line.label} className={styles.row} data-quote-line={line.key}>
            <dt className={styles.rowLabel}>{line.label}</dt>
            <dd className="m-0 min-w-0" aria-hidden="true">
              <span className={styles.track}>{share > 0 ? <i style={{ width: `${share * 100}%` }} /> : null}</span>
            </dd>
            <dd className={cn(styles.rowFigure, 'm-0')}>{line.amount === 0 ? 'Free' : amountFigure(line.amount)}</dd>
            {line.note ? <dd className={cn(styles.rowNote, 'm-0')}>{line.note}</dd> : null}
          </div>
        ))}
      </dl>
      <dl className={cn(styles.rows, 'border-t border-[var(--line)] pt-2')}>
        <div className={styles.row}>
          <dt className="text-sm font-medium text-content-primary">Total</dt>
          <dd className="m-0 min-w-0" aria-hidden="true">
            {reuse ? <span className={styles.track}><i style={{ width: `${(quote.total / reuseScale) * 100}%` }} /></span> : null}
          </dd>
          <dd className={cn(styles.rowFigure, 'm-0 font-medium')}>{amountFigure(quote.total)}</dd>
        </div>
        {reuse ? (
          <div className={styles.row} data-composer-reuse="">
            <dt className={styles.rowLabel}>Without reuse</dt>
            <dd className="m-0 min-w-0" aria-hidden="true">
              <span className={styles.track}><i data-tone="quiet" style={{ width: '100%' }} /></span>
            </dd>
            <dd className={cn(styles.rowFigure, 'm-0 text-content-muted')}>{amountFigure(quote.naiveTotal)}</dd>
          </div>
        ) : null}
      </dl>
    </div>
  )
}

/** The months kept apart, and what their hold-out would cost later: outside the total, so outside what a phone folds with it. */
export function HoldOutLater({ later, className }: { later: NonNullable<ReturnType<typeof holdOutLater>>; className?: string }) {
  return (
    <div className={cn('min-w-0 space-y-1 text-caption text-content-secondary', className)} data-composer-holdout="">
      <p>{later.months}</p>
      <p>{later.price}</p>
    </div>
  )
}

/** Loading keeps the block's shape: three rows of the size the price takes. */
export function QuoteSkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true" data-composer-loading="">
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className={styles.skeleton} style={{ width: `${92 - i * 14}%` }} />
      ))}
    </div>
  )
}

/** The allowance on its limit, with this run's cost drawn where it would come out of it. */
export function AllowanceBar({ quota, total }: { quota: Quota; total: number | null }) {
  const meter = allowanceMeter(quota, total)
  // The backend's own word for the balance: used up and not readable never read alike.
  const words = allowanceWords(quota)
  const usedUp = words?.state === 'exhausted' ? words.text : null
  const name = quota.kind === 'budget' ? 'Internal budget' : 'Allowance'
  const resets = formatDay(quota.periodEndsAt)
  return (
    <div data-composer-allowance="">
      <div className="flex items-baseline justify-between gap-3">
        <Heading>{name}</Heading>
        {resets ? <span className="text-caption text-content-muted">Renews {resets}</span> : null}
      </div>
      {meter === null ? (
        <p className="mt-2 text-label-sm text-content-secondary" data-allowance-state={quota.status}>
          {usedUp ? (
            <><span className="sr-only">{name}: </span>{usedUp}</>
          ) : (
            <MissingValue variant="label" subject={name} reason={words?.text ?? MISSING_REASON.notKnown} />
          )}
        </p>
      ) : (
        <>
          <span
            role="img"
            className={styles.meter}
            data-allowance-state={quota.status}
            aria-label={`${usedUp ? `${usedUp}: ` : ''}${allowanceFigure(meter.remaining)} of ${allowanceFigure(meter.limit)} ${quota.unit.many} left${total !== null ? `; this run costs ${amountText(total, quota.unit)}` : ''}${meter.over > 0 ? ', more than is left' : ''}`}
          >
            <i data-part="left" style={{ width: `calc(${meter.left * 100}% + 1px)` }} />
            {meter.costTo > meter.costFrom ? (
              <i data-part="cost" style={{ left: `${meter.costFrom * 100}%`, width: `${(meter.costTo - meter.costFrom) * 100}%` }} />
            ) : null}
            {meter.over > 0 ? <i data-part="over" style={{ left: `${meter.left * 100}%`, width: `${meter.over * 100}%` }} /> : null}
          </span>
          <p className={styles.key} aria-hidden="true">
            {usedUp ? <span className={cn(styles.keyItem, 'text-content-primary')}>{usedUp}</span> : null}
            <span className={styles.keyItem}><span className={styles.swatch} data-part="left" /><b>{allowanceFigure(meter.remaining)}</b> of {allowanceFigure(meter.limit)} left</span>
            {total !== null ? (
              <span className={styles.keyItem}>
                <span className={styles.swatch} data-part={meter.over > 0 ? 'over' : 'cost'} />
                <b>{allowanceFigure(Math.max(0, meter.remaining - total))}</b> after
              </span>
            ) : null}
            {total !== null && meter.over > 0 ? <span className={cn(styles.keyItem, 'text-content-primary')}>More than is left</span> : null}
          </p>
        </>
      )}
    </div>
  )
}

const SEVERITY = {
  block: { label: 'Blocks the run', tone: 'bad', Icon: X },
  warn: { label: 'Worth a look', tone: 'warn', Icon: Minus },
} as const

/** A finding's severity in the alerts' ink language: a cross in solid ink blocks, a dash in an ink ring is to read. */
export function FindingMark({ severity, size = 'md' }: { severity: PreflightFinding['severity']; size?: 'sm' | 'md' }) {
  const { label, tone, Icon } = SEVERITY[severity]
  return (
    <span role="img" aria-label={label} data-tone={tone} data-size={size} className={alertStyles.tone}>
      <Icon aria-hidden="true" strokeWidth={2.5} />
    </span>
  )
}

/** Ready, or how many findings block and how many are worth a look. Focus lands here after a fix. */
export function FindingStatus({
  findings,
  statusRef,
  id,
}: {
  findings: readonly PreflightFinding[]
  statusRef?: React.Ref<HTMLParagraphElement>
  id?: string
}) {
  const { block, warn } = findingCounts(findings)
  return (
    <p ref={statusRef} id={id} tabIndex={-1} className={styles.status} data-composer-status={block > 0 ? 'blocked' : 'ready'}>
      {block > 0 ? (
        <span className={styles.statusItem}><FindingMark severity="block" size="sm" />{block === 1 ? '1 thing stops' : `${block} things stop`} this run</span>
      ) : (
        <span className={styles.statusItem}>Ready to run</span>
      )}
      {warn > 0 ? <span className={cn(styles.statusItem, 'font-normal text-content-muted')}><FindingMark severity="warn" size="sm" />{warn} worth a look</span> : null}
    </p>
  )
}

/**
 * Each finding with its mark, title, detail and, when the quote offers one, the fix. `fold` is
 * the class that folds a part on a phone until Details opens (FV-35 length): each detail, and,
 * while something blocks the run, the notes worth a look. A blocking title and its fix stay.
 * A run's results show the warnings stored with it in the same list (ENG-600): no fix there,
 * since the run has already run, and `label` names the list for what it is.
 */
export function FindingList({ findings, onFix, fold, label = 'Before you run' }: { findings: readonly PreflightFinding[]; onFix?: (key: string) => void; fold?: string; label?: string }) {
  if (findings.length === 0) return null
  const blocked = findings.some((f) => f.severity === 'block')
  return (
    <ul className={styles.findings} aria-label={label}>
      {/* The backend may give two findings one title ("Adjusted to what the data allows"): the place keeps the key unique. */}
      {sortedFindings(findings).map((f, k) => (
        <li key={`${k}:${f.severity}:${f.title}`} className={styles.finding} data-severity={f.severity} data-phone-folded={fold && blocked && f.severity !== 'block' ? '' : undefined}>
          <FindingMark severity={f.severity} />
          {/* The title and its fix share a line where they fit (FV-35 length). */}
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="text-sm font-medium leading-snug text-content-primary">{f.title}</p>
            {f.fix && onFix ? (
              <button type="button" onClick={() => onFix(f.fix!.key)} className={buttonClass({ variant: 'secondary', size: 'sm' })}>
                {f.fix.label}
              </button>
            ) : null}
          </div>
          <p className={cn('text-caption text-content-muted', fold)} data-finding-detail="">{f.detail}</p>
        </li>
      ))}
    </ul>
  )
}

/**
 * The quote refuses a draft whose variants copy each other exactly (finance-backend #166,
 * R5 D5): an inline ink warning naming the groups, whose action goes to the compared values.
 */
export function DuplicatesPanel({ quote, onChange }: { quote: Quote; onChange: () => void }) {
  const refusal = duplicateRefusal(quote)
  if (!refusal) return null
  return (
    <div data-composer-duplicates={refusal.list}>
      <StatePrompt
        id="lab.composer.duplicates"
        params={{ count: `${refusal.copies} of ${refusal.variants}`, list: refusal.list }}
        actions={(copy) => (
          <button type="button" onClick={onChange} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{copy.primary}</button>
        )}
      />
    </div>
  )
}
