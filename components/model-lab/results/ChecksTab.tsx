import Link from 'next/link'
import BeingBuilt, { BeingBuiltCell } from '@/components/ui/BeingBuilt'
import MissingValue from '@/components/ui/MissingValue'
import PromptPanel from '@/components/ui/PromptPanel'
import { buttonClass } from '@/components/ui/Button'
import { PhoneLine } from '../PhoneFold'
import AvailTag from '../frame/AvailTag'
import { LockedBody } from '../frame/BlockFrame'
import { GuardWarning } from '../run/RunBlocks'
import { BaseRateLine, StressView, TestWithHoldOut, holdOutDrawn } from './ChecksBlocks'
import { GlyphKey, GlyphMark } from './marks'
import { boardElement } from '@/lib/model-lab/board-elements'
import { checkAnchor } from '@/lib/model-lab/checks'
import {
  blockingGuards, groupLine, guardsUnreported, onlyNotRun, placeboGroup, tallyOf, PICKED_AFTER_LINE,
  type CheckSummaryRead, type StateCount, type TallyStat,
} from '@/lib/model-lab/check-summary'
import type { CheckFamilies, GuardCheck, HoldOut, LeakageAudit, VariantDetail } from '@/lib/model-lab/contract'
import { GUARD_STATE_WORD, GUARD_WORDS, guardAnchor, guardNumbers, guardWhy } from '@/lib/model-lab/guards'
import { NO_HOLDOUT_NUMBERS, holdOutPhase, noNumbersWhy } from '@/lib/model-lab/holdout'
import { reasonText, reasonWord } from '@/lib/model-lab/results'
import { BOARD_CHECK_NAME, GLYPH_CHAR, GUARD_GLYPH, type BaseRateView, type CheckLine, type Glyph, type StressBar } from '@/lib/model-lab/results-view'
import { EVIDENCE_TITLE, LOCKED_REASONS, type EvidencePage } from '@/lib/model-lab/run-report'
import FocusOnArrival from './FocusOnArrival'
import ReturnToRow from './ReturnToRow'
import { stateCopy } from '@/lib/state-copy'
import { cn } from '@/lib/utils'

/*
 * The Checks tab after FV-41 (C2 boards, RUN-REPORT-EXPERT-CONTENT §11, CRITIQUE-FV41-2):
 * the tally of three served family counts (`check_summary` only, never counted here), the
 * guard warning naming every guard that blocks a keep, then the five cards of the C2 grid.
 * Below 768 px each card is one line that opens (`PhoneLine` with `keep`), all closed, each
 * keeping its summary while open. Every row is a link to the page that backs it; the evidence
 * pages sit under Checks (`&evidence=`), with "All evidence" as their index.
 */

/** Where a row's evidence lives: a tab of the report, an evidence page under Checks, or a card on this page. */
/** `list`: the check list itself (the Checks tab's address). */
export type Dest = 'list' | 'overview' | 'costs' | 'falls-timing' | 'stress' | 'leak' | 'luck' | 'calib' | 'folds' | 'drivers' | 'tested'

/** The board's destination of each row (gen.py HOLD, LUCK, GUARDS). */
const ROW_DEST: Readonly<Record<string, Dest>> = {
  excess_after_costs: 'overview', skill_above_base_rate: 'calib', calibrated: 'calib',
  costs_x2: 'costs', one_day_late: 'leak', break_even_cost: 'costs', each_sub_period: 'stress', skill_positive_per_fold: 'folds',
  sharpe_above_chance: 'luck', deflated_sharpe: 'luck', other_seeds_agree: 'luck', fluke: 'luck', placebo: 'leak',
  inputs_known_before_use: 'falls-timing', traded_after_signal: 'falls-timing', costs_charged: 'costs',
  benchmark_priced_every_day: 'tested', period_used_vs_asked: 'tested', snapshot_by_content_hash: 'tested',
}

/** The fixed words of a locked card: the board's rows, never values (FV-37). */
const LOCKED_HOLD_UP = { claims: ['Ahead after costs', 'Calibrated'], stress: ['Costs ×2', 'One day late', 'Break-even cost', 'Each third ahead', 'Each step ahead'] }
const LUCK_LOCKED_FIXED = ['Sharpe above chance', 'Deflated Sharpe']
const PLANS_HREF = '/pricing'
/**
 * "See plans" on a locked card, the locked tally and the locked luck page (the C2 boards). It
 * stands against the earlier "no upgrade button" (BlockFrame decision 5) until the founder
 * rules: this one flag removes every such action from the Checks tab, and its words are one
 * copy key (`lab.run.checks-plans`).
 */
export const CHECKS_PLANS_ACTION = true
const PLANS = stateCopy('lab.run.checks-plans')

type Props = Readonly<{
  summary: CheckSummaryRead | undefined
  families: CheckFamilies | null
  /** Why the families are not served (a plan reason locks the cards), null when served. */
  familiesReason: string | null
  familiesLocked: boolean
  holdUp: readonly CheckLine[]
  /** "Could it be luck?" rows on the internal plan; null below it (the luck block is internal only). */
  luck: readonly CheckLine[] | null
  guards: readonly GuardCheck[] | null
  guardsReason: string | null
  guardsLocked: boolean
  /** What the run's detail dates its returns by: what the period check can say of a day in cash. */
  datedBy: VariantDetail['datedBy']
  audit: Readonly<{ served: LeakageAudit | null | undefined; reason: string | null; locked: boolean }>
  stress: readonly StressBar[] | null
  benchmark: string
  horizon: string | null
  baseRate: BaseRateView
  judgedOn: React.ReactNode
  holdOut: HoldOut
  holdOutServed: React.ReactNode | null
  /** The variant on the page: its hold-out may have no numbers while another's has. */
  variantId: string
  /** The address of a tab, an evidence page or a card of this report. */
  href: (dest: Dest | 'all' | EvidencePage) => string
  /** The catalogue's words for each locked card (the resolved block's reason), as `BlockFrame` says them. */
  lockedWords: Readonly<{ families: string | null; luck: string | null; guards: string | null }>
}>

/* ---------- glyphs and fragments ---------- */

/** A glyph for the eye only (the link or button around it carries the words); × also in the loss colour. */
function InkGlyph({ state }: { state: StateCount['state'] | 'holds' }) {
  const glyph: Glyph = state === 'not_evaluated' ? 'not_run' : state
  return (
    <span aria-hidden="true" className={cn('inline-flex w-3 justify-center font-mono leading-none', state === 'does_not_hold' && 'text-[var(--down)]')} data-tally-glyph={glyph}>
      {glyph === 'unclear' ? <span className="block h-[1.5px] w-2 bg-current" /> : GLYPH_CHAR[glyph]}
    </span>
  )
}

function StateSet({ states }: { states: readonly Readonly<{ state: StateCount['state'] | 'holds'; n: number }>[] }) {
  return (
    <>
      {states.map((s) => (
        <span key={s.state} className={cn('inline-flex items-center gap-1 font-mono text-[12px] tabular-nums', s.state === 'does_not_hold' && 'text-[var(--down)]')}>
          <InkGlyph state={s.state} />{s.n}
        </span>
      ))}
    </>
  )
}

type RowState = 'does_not_hold' | 'unclear' | 'not_evaluated' | 'holds'
const stateOfGlyph = (g: Glyph): RowState | null => (g === 'not_run' ? 'not_evaluated' : g === 'measured' || g === 'does_not_apply' ? null : g)
const GLYPH_WORD: Readonly<Record<Glyph, string>> = { holds: 'holds', does_not_hold: 'does not hold', unclear: 'unclear', not_run: 'not run', measured: 'measured', does_not_apply: 'does not apply' }

function Frag({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap">{children}</span>
}

/* ---------- the tally ---------- */

function Stat({ stat, href }: { stat: TallyStat; href: string }) {
  return (
    <a
      href={href}
      aria-label={stat.name}
      className="grid min-h-11 min-w-0 content-start text-content-primary no-underline md:shrink-0 md:min-w-max focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] md:grid-cols-[auto_auto] md:justify-start md:gap-x-2.5 max-[379px]:grid-cols-[minmax(0,1fr)_auto] max-[379px]:items-baseline max-[379px]:gap-x-2.5 max-[379px]:border-t max-[379px]:border-[var(--line)] max-[379px]:py-1 max-[379px]:first:border-t-0"
      data-tally-stat={stat.family}
    >
      <span className={cn('whitespace-nowrap leading-tight md:col-span-2 max-[379px]:col-start-2 max-[379px]:row-start-1 max-[379px]:text-right', stat.word ? 'text-[15px] text-content-secondary max-[379px]:text-[13px]' : 'font-mono text-[21px] tabular-nums md:text-[23px] max-[379px]:text-[18px]')} data-tally-figure="">
        {stat.figure}
      </span>
      <span className="whitespace-nowrap text-[12.5px] text-content-secondary max-[379px]:col-start-1 max-[379px]:row-span-2 max-[379px]:row-start-1 max-[379px]:self-center max-[379px]:text-[13px] max-[379px]:text-content-primary" data-tally-label="">{stat.label}</span>
      <span className="flex min-h-4 items-center gap-2.5 whitespace-nowrap text-content-secondary md:self-center max-[379px]:col-start-2 max-[379px]:justify-end" data-tally-states="">
        <StateSet states={stat.states} />
        {stat.locked ? <span className="text-[12px] text-content-muted">{`${stat.locked} locked`}</span> : null}
        {stat.family === 'claim' && stat.name.includes(PICKED_AFTER_LINE) ? <span className="hidden text-[12px] max-[379px]:inline">· Picked after results</span> : null}
      </span>
    </a>
  )
}

function GuardsWarning({ summary, list }: { summary: CheckSummaryRead | undefined; list: string }) {
  const blocking = blockingGuards(summary)
  const unreported = guardsUnreported(summary)
  if (!blocking && !unreported) return null
  // No guard named, though the guards do not hold (an old run without guard records): the served reason in its own words.
  // No guard fails, and only guards not run block the keep: said as such, not as a failure. Only a failing guard draws the red edge.
  const notRun = blocking ? onlyNotRun(blocking) : false
  const first = blocking ? GUARD_WORDS[blocking.first.id].question : ''
  const head = !blocking
    ? stateCopy('lab.run.guards-unreported', { name: reasonText(unreported!) })
    : blocking.more === 0
      ? stateCopy(notRun ? 'lab.run.guard-not-run' : 'lab.run.guard-fails', { name: first })
      : stateCopy(notRun ? 'lab.run.guards-not-run' : 'lab.run.guards-blocking', { name: first, count: blocking.more })
  const button = head.primary
  const description = head.description
  const kind = !blocking ? 'unreported' : notRun ? 'not-run' : 'does-not-hold'
  const target = `${list}#${blocking ? guardAnchor(blocking.first.id) : 'guards'}`
  return (
    <div data-guard-warning={blocking ? blocking.all.map((g) => g.id).join(' ') : ''} data-guards-blocking={blocking?.all.length ?? 0} data-guard-warning-kind={kind} data-guards-reason={unreported ?? undefined}>
      <PromptPanel
        surface="inline"
        compact
        edge={kind === 'does-not-hold' ? 'down' : undefined}
        status={head.status}
        statusLabel={head.statusLabel}
        title={head.title}
        description={
          <>
            {description}
            {/* Below 380 px the button gives way to a link that ends the sentence, with a 44 px target. */}
            <a href={target} className="ml-1 hidden min-h-11 items-center align-middle text-content-primary underline underline-offset-2 max-[379px]:-my-3 max-[379px]:inline-flex" data-guard-warning-link="">{`${button} ›`}</a>
          </>
        }
        actions={<a href={target} className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'max-[379px]:hidden')} data-guard-warning-button="">{button}</a>}
      />
    </div>
  )
}

/** The three stats, the caption, "All evidence" and the key; "Being built" at full size when the summary is not served. */
export function ChecksTally({ summary, href, first }: { summary: CheckSummaryRead | undefined; href: Props['href']; first: Readonly<{ claim: string; stress: string; guard: string }> }) {
  const tally = tallyOf(summary)
  const allEvidence = (
    <Link href={href('all')} className="ml-auto inline-flex min-h-11 shrink-0 items-center text-body-sm text-content-primary underline underline-offset-2 md:min-h-0" data-all-evidence="">All evidence ›</Link>
  )
  if (tally.kind === 'being-built') {
    return (
      <div data-checks-tally-state="being-built" data-checks-tally-reason={tally.reason ?? undefined}>
        <BeingBuilt size="block" height={92} label="Checks counted" headingLevel="h3">Claims, stress tests and guards, each group counted on its own.</BeingBuilt>
        {/* A served reason (expired results, not built, unreadable) is said under the block, as the locked tally says its plan.
            The evidence pages do not hang on the count, so "All evidence" stays beside it. */}
        <div className="mt-1 flex flex-wrap items-center gap-x-3 max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:gap-x-2.5">
          {tally.reason ? <p className="m-0 text-caption text-content-secondary" data-tally-reason="">{reasonText(tally.reason)}</p> : null}
          {allEvidence}
        </div>
      </div>
    )
  }
  const target = (s: TallyStat) => `#${first[s.family]}`
  return (
    <div className="flex flex-col gap-0.5" data-checks-tally-state={tally.kind}>
      {tally.kind === 'served' ? <GuardsWarning summary={summary} list={href('list')} /> : null}
      <div className="flex items-start gap-x-[22px] max-md:grid max-md:grid-cols-[repeat(3,minmax(0,max-content))] max-md:justify-between max-md:gap-x-2 max-md:gap-y-1 max-[379px]:grid-cols-1 max-[379px]:gap-0" data-checks-tally="">
        {tally.stats.map((s) => {
          if (tally.kind !== 'locked') return <Stat key={s.family} stat={s} href={target(s)} />
          const Tag = CHECKS_PLANS_ACTION ? 'a' : 'div'
          return (
            <Tag key={s.family} {...(CHECKS_PLANS_ACTION ? { href: PLANS_HREF, 'aria-label': s.name } : {})} className="grid min-h-11 content-start text-content-primary no-underline max-[379px]:grid-cols-[minmax(0,1fr)_auto] max-[379px]:items-center" data-tally-stat={s.family}>
              {/* A link is named by its label; a plain block says its words in text (no aria-label on a div). */}
              {CHECKS_PLANS_ACTION ? null : <span className="sr-only">{s.name}</span>}
              <span aria-hidden={CHECKS_PLANS_ACTION ? undefined : true} className="text-[15px] leading-tight text-content-secondary max-[379px]:col-start-2 max-[379px]:text-[13px]" data-tally-figure="">{s.figure}</span>
              <span aria-hidden={CHECKS_PLANS_ACTION ? undefined : true} className="text-[12.5px] text-content-secondary max-[379px]:col-start-1 max-[379px]:row-start-1" data-tally-label="">{s.label}</span>
            </Tag>
          )
        })}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:gap-x-2.5">
        {tally.kind === 'served' && tally.picked ? (
          <p className="m-0 border-l-2 border-[var(--accent)] py-px pl-2.5 text-[13px] text-content-primary max-md:col-span-2 max-md:mb-1 max-[379px]:hidden" data-picked-after-line="">{PICKED_AFTER_LINE}</p>
        ) : null}
        <span className="text-caption leading-snug text-content-secondary" data-tally-caption="">{tally.kind === 'served' ? tally.caption : reasonText(tally.reason)}</span>
        {tally.kind === 'served' && !tally.picked ? <GlyphKey className="hidden whitespace-nowrap md:flex md:flex-nowrap md:gap-x-3" /> : null}
        {tally.kind === 'served' ? allEvidence : CHECKS_PLANS_ACTION ? <Link href={PLANS_HREF} className="ml-auto inline-flex min-h-11 items-center text-body-sm text-content-primary underline underline-offset-2 md:min-h-0" data-see-plans="">{PLANS.primary}</Link> : null}
        {tally.kind === 'served' ? <GlyphKey className="col-span-2 flex-nowrap justify-between gap-x-2 whitespace-nowrap text-[12px] md:hidden [&_li]:gap-1" /> : null}
      </div>
    </div>
  )
}

/* ---------- rows ---------- */

function RowLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn('flex min-h-[30px] w-full items-center gap-3 py-1 text-body-sm text-content-primary no-underline hover:bg-[var(--surface-raised,var(--bg))] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)] max-md:min-h-11', className)}>
      {children}
      <span aria-hidden="true" className="w-3 shrink-0 text-center text-content-muted">›</span>
    </Link>
  )
}

/** A row is targeted from a link to its check: marked by its outline and background (P4-arrive-guard). */
const TARGET = 'scroll-mt-24 target:bg-[var(--surface-raised,var(--bg))] target:outline target:outline-[1.5px] target:-outline-offset-[1.5px] target:outline-[var(--accent)]'

function Rows({ lines, href, label, tight }: { lines: readonly CheckLine[]; href: Props['href']; label: string; tight?: boolean }) {
  return (
    <ul aria-label={label} className="divide-y divide-[var(--line)]" data-check-list="">
      {lines.map((l) => (
        <li key={l.id} id={l.state ? checkAnchor(l.id) : undefined} className={TARGET} data-check-line={l.id} data-check-glyph={l.glyph} data-family-check={l.state ? l.id : undefined} data-check-family={l.family ?? undefined} data-check-state={l.state ?? undefined}>
          <RowLink href={href(ROW_DEST[l.id] ?? 'all')} className={tight ? 'min-h-8' : undefined}>
            <GlyphMark glyph={l.glyph} />
            <span className="min-w-0 flex-1">{l.name}</span>
            {l.value !== null ? (
              <span className="shrink-0 font-mono text-[13px] tabular-nums text-content-secondary">{l.value}</span>
            ) : (
              <span className="shrink-0 font-mono text-[13px] text-content-muted">{l.missing ? <MissingValue variant="label" reason={l.missing} detail={l.missingDetail ?? undefined} subject={l.name} /> : null}</span>
            )}
          </RowLink>
        </li>
      ))}
    </ul>
  )
}

/**
 * Under a guard's row, what it counted and what it asks for, and why where that is known: for a guard that does not
 * hold, never the bare state, and for one that holds while days are left out of the numbers (ENG-1723).
 */
function GuardNumbers({ g, datedBy }: { g: GuardCheck; datedBy: Props['datedBy'] }) {
  const why = guardWhy(g, datedBy)
  if (!why && g.state !== 'does_not_hold') return null
  return (
    <div className="space-y-0.5 pb-2 pl-[26px] pr-6 text-caption text-content-secondary">
      <p className="font-mono tabular-nums" data-check-numbers="">{guardNumbers(g)}</p>
      {why ? <p data-check-why={g.evidence}>{why}</p> : null}
    </div>
  )
}

const FamilyRule = () => <div aria-hidden="true" className="h-0.5 bg-[var(--line)]" data-family-rule="" />

/** "Locked · plan" with "See plans", in a locked card's header (desktop) and as a row in the open line (phone). */
function LockHead() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <AvailTag tag="Locked · plan" />
      {CHECKS_PLANS_ACTION ? <Link href={PLANS_HREF} className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'whitespace-nowrap')}>{PLANS.primary}</Link> : null}
    </span>
  )
}
function LockRow() {
  return (
    <div className="mt-2.5 flex items-center justify-between gap-2.5 text-[13px] text-content-secondary md:hidden" data-lock-row="">
      <AvailTag tag="Locked · plan" />
      {CHECKS_PLANS_ACTION ? <Link href={PLANS_HREF} className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'min-h-11 shrink-0')}>{PLANS.primary}</Link> : null}
    </div>
  )
}

/* ---------- a card: the C2 card from 768 px, one line that opens below ---------- */

function CheckCard({ lineKey, title, sub, summary, words, aside, id, element, className, block, children }: {
  lineKey: 'holdup' | 'stress' | 'luck' | 'holdout' | 'guards'
  title: string
  sub?: string | null
  summary: React.ReactNode
  words: string
  aside?: React.ReactNode
  id?: string
  element?: string
  className?: string
  /** The result block the card draws, its state and the plan a lock needs (`data-result-block`, as `BlockFrame` marks it). */
  block?: Readonly<{ id: string; state: 'ok' | 'locked' | 'not_evaluated'; plan?: string }>
  children: React.ReactNode
}) {
  return (
    <div className="min-w-0 md:h-full" data-result-block={block?.id}>
      <PhoneLine
        label={title}
        summary={summary}
        keep={{ words, analytics: `checks-line-${lineKey}` }}
        data={`checks-${lineKey}`}
        className="min-w-0 max-md:rounded-md max-md:border max-md:border-[var(--line)] max-md:bg-[var(--surface)] md:h-full"
        bodyClassName="h-full"
      >
        <section aria-label={title} id={id} className={cn('h-full min-w-0 scroll-mt-24 bg-[var(--surface)] max-md:border-t max-md:border-[var(--line)] max-md:px-3.5 max-md:pb-3 md:rounded-md md:border md:border-[var(--line)] md:p-5', className)} data-checks-card={lineKey} data-block-state={block?.state} data-locked-plan={block?.state === 'locked' ? block.plan : undefined} {...(element ? boardElement(element) : {})}>
          <div className="mb-3 hidden items-start justify-between gap-3 md:flex">
            <h3 className="shrink-0 text-card-title text-content-primary">{title}</h3>
            {aside ?? (sub ? <span className="text-caption text-content-secondary">{sub}</span> : null)}
          </div>
          {sub ? <p className="mb-1 mt-2 text-caption text-content-secondary md:hidden">{sub}</p> : null}
          {children}
        </section>
      </PhoneLine>
    </div>
  )
}

/* ---------- the placebo and leakage row ---------- */

type Placebo = Readonly<{ glyph: Glyph | null; value: string | null; missing: Readonly<{ word: string; detail: string }> | null; locked: boolean; building: boolean; words: string; short: React.ReactNode }>

/**
 * One value in both places (C2 item 5): the placebo family's served count with its worst
 * state once the summary serves it (policy v3); until then the audit's tests with no verdict;
 * locked below Pro; its served reason when null; "Being built" where it is not served at all.
 */
function placeboOf(summary: CheckSummaryRead | undefined, families: CheckFamilies | null, audit: Props['audit']): Placebo {
  const group = placeboGroup(summary)
  const counts = group?.counts ?? (families?.placebo?.checks.length ? families.placebo.counts : null)
  if (counts) {
    const worst: Glyph = counts.doesNotHold ? 'does_not_hold' : counts.unclear ? 'unclear' : counts.notEvaluated ? 'not_run' : 'holds'
    const value = `${counts.holds} of ${counts.checks} hold`
    const worstWord = worst === 'holds' ? '' : `, worst ${worst === 'not_run' ? 'not run' : worst === 'does_not_hold' ? 'does not hold' : 'unclear'}`
    return { glyph: worst, value, missing: null, locked: false, building: false, words: `${value}${worstWord}`, short: <><InkGlyph state={worst === 'not_run' ? 'not_evaluated' : worst} /><span className="font-mono">{` ${counts.holds} of ${counts.checks}`}</span></> }
  }
  if (audit.locked) return { glyph: null, value: null, missing: null, locked: true, building: false, words: 'locked on your plan', short: 'Locked · plan' }
  if (audit.served) {
    const n = audit.served.counts.tests
    return { glyph: null, value: `${n} tests · no verdict`, missing: null, locked: false, building: false, words: `${n} tests, no verdict`, short: 'no verdict' }
  }
  if (audit.served === null) {
    const code = audit.reason ?? 'not_recorded'
    return { glyph: 'not_run', value: null, missing: { word: reasonWord(code), detail: reasonText(code) }, locked: false, building: false, words: reasonWord(code).toLowerCase(), short: <InkGlyph state="not_evaluated" /> }
  }
  return { glyph: null, value: null, missing: null, locked: false, building: true, words: 'being built', short: 'Being built' }
}

/** The audit row; locked, it is one of the card's locked rows (the caller's `LockedBody`). */
function PlaceboRow({ placebo, href }: { placebo: Placebo; href: string }) {
  if (placebo.locked) return null
  return (
    <ul className="divide-y divide-[var(--line)]" aria-label="Leakage audit">
      <li className={TARGET} data-check-line="placebo" data-placebo-value={placebo.value ?? (placebo.building ? 'being-built' : 'missing')}>
        <RowLink href={href} className="min-h-8">
          {placebo.glyph ? <span aria-label={`Worst: ${placebo.glyph === 'not_run' ? 'not run' : placebo.glyph.replaceAll('_', ' ')}`} role="img"><GlyphMark glyph={placebo.glyph} className="[&]:pointer-events-none" /></span> : <span aria-hidden="true" className="w-4 shrink-0" />}
          <span className="min-w-0 flex-1">Placebo and leakage</span>
          {placebo.value ? <span className="shrink-0 font-mono text-[13px] tabular-nums text-content-secondary">{placebo.value}</span>
            : placebo.missing ? <span className="shrink-0 font-mono text-[13px] text-content-muted"><MissingValue variant="label" reason={placebo.missing.word} detail={placebo.missing.detail} subject="Placebo and leakage" /></span>
            : <span className="shrink-0 text-caption text-content-muted" data-being-built="checks.placebo">Being built</span>}
        </RowLink>
      </li>
    </ul>
  )
}

/* ---------- the tab ---------- */

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export default function ChecksTab(p: Props) {
  const { href } = p
  const placebo = placeboOf(p.summary, p.families, p.audit)
  const claimsUp = p.holdUp.filter((l) => l.family === 'claim')
  const stressUp = p.holdUp.filter((l) => l.family === 'stress')
  const familiesServed = !!p.families && !p.familiesLocked

  // The tally's targets: each stat opens the first row of its family (on a phone, its line).
  const firstLuckClaim = p.luck?.find((l) => l.family === 'claim' && l.state)
  const first = {
    claim: claimsUp[0] ? checkAnchor(claimsUp[0].id) : firstLuckClaim ? checkAnchor(firstLuckClaim.id) : 'checks-holdup',
    stress: stressUp[0] ? checkAnchor(stressUp[0].id) : 'checks-holdup',
    guard: p.guards?.[0] ? guardAnchor(p.guards[0].id) : 'guards',
  }

  /* Does it hold up? */
  const holdSub = familiesServed ? `${plural(claimsUp.length, 'claim', 'claims')}, then ${plural(stressUp.length, 'stress test', 'stress tests')}` : null
  // The lines read the served `check_summary` groups only (FV-36): never the rows they fold.
  const tally = tallyOf(p.summary)
  const summaryLocked = tally.kind === 'locked'
  const claimLine = groupLine(p.summary, 'claim')
  const stressLine = groupLine(p.summary, 'stress')
  const holdSummary = p.familiesLocked || summaryLocked ? <Frag>Locked · plan</Frag>
    : claimLine ? <Frag>Claims {claimLine.text} <StateSet states={claimLine.states} /></Frag>
    : <Frag>Being built</Frag>
  const holdWords = p.familiesLocked || summaryLocked ? 'Locked on your plan.' : claimLine ? `Claims: ${claimLine.words}.` : 'Being built.'
  const holdCard = (
    <CheckCard lineKey="holdup" title="Does it hold up?" sub={holdSub} summary={holdSummary} words={holdWords} id="checks-holdup" element="checks.hold-up" className="md:min-h-[385px]" block={{ id: 'honesty.check_families', state: p.familiesLocked ? 'locked' : familiesServed ? 'ok' : 'not_evaluated', plan: 'pro' }} aside={p.familiesLocked ? <LockHead /> : undefined}>
      {familiesServed ? (
        <>
          <Rows lines={claimsUp} href={href} label="Claims" />
          <FamilyRule />
          <Rows lines={stressUp} href={href} label="Stress tests" tight />
        </>
      ) : p.familiesLocked ? (
        <>
          <LockRow />
          <LockedBody dense structure={{ rows: [...LOCKED_HOLD_UP.claims, ...LOCKED_HOLD_UP.stress] }} reason={p.lockedWords.families ?? reasonText(p.familiesReason ?? 'pro_plan_required')} />
        </>
      ) : (
        <p className="py-2 text-body-sm"><MissingValue variant="label" reason={reasonWord(p.familiesReason ?? 'not_recorded')} detail={reasonText(p.familiesReason ?? 'not_recorded')} subject="Claims and stress tests" /></p>
      )}
      <BaseRateLine benchmark={p.benchmark} horizon={p.horizon} view={p.baseRate} />
      {familiesServed ? (
        <div className="mt-3 space-y-1">
          {p.families?.claim.pickedAfterResults ? <p className="text-caption text-content-primary" data-picked-after-line="">{PICKED_AFTER_LINE}</p> : p.judgedOn}
        </div>
      ) : null}
    </CheckCard>
  )

  /* Under stress */
  const bars = p.stress
  const stressSummary = summaryLocked ? <Frag>Locked · plan</Frag>
    : stressLine ? <Frag>Stress tests {stressLine.text} <StateSet states={stressLine.states} /></Frag>
    : <Frag>Being built</Frag>
  const stressWords = summaryLocked ? 'Locked on your plan.' : stressLine ? `Stress tests: ${stressLine.words}.` : 'Being built.'
  const stressCard = (
    <CheckCard lineKey="stress" title="Under stress" summary={stressSummary} words={stressWords} id="under-stress" element="checks.stress" className="md:min-h-[385px]">
      <StressView bars={bars} benchmark={p.benchmark} bare />
    </CheckCard>
  )

  /* Could it be luck? */
  const luckLocked = !p.luck
  const luckClaims = p.luck?.filter((l) => l.family === 'claim') ?? []
  const luckStress = p.luck?.filter((l) => l.family === 'stress') ?? []
  const luckOther = p.luck?.filter((l) => l.family !== 'claim' && l.family !== 'stress' && l.id !== 'placebo') ?? []
  const luckSub = p.luck
    ? `${plural(luckClaims.length, 'claim', 'claims')}${luckStress.length ? `, ${plural(luckStress.length, 'stress test', 'stress tests')}` : ''}, then ${luckOther.length + 1} not counted`
    : null
  // Rows the plan withholds: the two luck claims, any row whose bar the chance line raised (named in the families' `unavailable`), then the fluke chance and other seeds.
  const withheldRaised = p.families
    ? Object.entries(p.families.unavailable).filter(([k, r]) => LOCKED_REASONS.has(r) && /^(claim|stress)\./.test(k)).map(([k]) => k.split('.')[1]).filter((k) => k !== 'sharpeAboveChance' && k !== 'deflatedSharpe' && k !== 'otherSeedsAgree')
    : []
  const raisedNames = withheldRaised.map((k) => BOARD_CHECK_NAME[k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`) as keyof typeof BOARD_CHECK_NAME]).filter(Boolean)
  const lockedLuckNames = [...LUCK_LOCKED_FIXED, ...(p.familiesLocked || !p.families ? ['Beats base rate'] : raisedNames), 'Fluke chance', 'Other seeds']
  const luckSummary = luckLocked ? (
    <>
      <Frag>Locked · plan</Frag>
      {!placebo.locked ? <Frag>Placebo and leakage {placebo.short}</Frag> : null}
    </>
  ) : (
    <>
      {[...luckClaims, ...luckStress, ...luckOther].map((l) => <Frag key={l.id}>{l.name} {l.glyph === 'measured' ? <span className="font-mono">{l.value}</span> : <InkGlyph state={stateOfGlyph(l.glyph) ?? 'not_evaluated'} />}</Frag>)}
      <Frag>Placebo and leakage {placebo.glyph ? <InkGlyph state={placebo.glyph === 'not_run' ? 'not_evaluated' : (placebo.glyph as RowState)} /> : placebo.short}</Frag>
    </>
  )
  const luckWords = luckLocked
    ? `${lockedLuckNames.length + (placebo.locked ? 1 : 0)} rows locked on your plan.${placebo.locked ? '' : ` Placebo and leakage: ${placebo.words}.`}`
    : [...[...luckClaims, ...luckStress, ...luckOther].map((l) => `${l.name}: ${l.glyph === 'measured' ? l.value ?? 'not recorded' : GLYPH_WORD[l.glyph]}.`), `Placebo and leakage: ${placebo.words}.`].join(' ')
  const luckCard = (
    <CheckCard lineKey="luck" title="Could it be luck?" sub={luckSub} summary={luckSummary} words={luckWords} id="checks-luck" element="checks.luck" className="md:min-h-[275px]" block={{ id: 'honesty.chance_line', state: luckLocked ? 'locked' : 'ok', plan: 'internal' }} aside={luckLocked ? <LockHead /> : undefined}>
      {p.luck ? (
        <>
          <Rows lines={luckClaims} href={href} label="Luck claims" />
          <FamilyRule />
          {luckStress.length ? <><Rows lines={luckStress} href={href} label="Luck stress tests" tight /><FamilyRule /></> : null}
          <Rows lines={luckOther} href={href} label="Not counted" tight />
          <PlaceboRow placebo={placebo} href={href('leak')} />
        </>
      ) : (
        <>
          <LockRow />
          <LockedBody dense structure={{ rows: [...lockedLuckNames, ...(placebo.locked ? ['Placebo and leakage'] : [])] }} reason={p.lockedWords.luck ?? reasonText('internal_plan_required')} />
          {placebo.locked ? null : <><FamilyRule /><PlaceboRow placebo={placebo} href={href('leak')} /></>}
        </>
      )}
    </CheckCard>
  )

  /* Hold-out */
  const phase = holdOutPhase(p.holdOut)
  const drawn = holdOutDrawn(p.holdOut, p.holdOutServed)
  const holdOutText = !p.holdOut.applied ? 'No hold-out in this run' : noNumbersWhy(p.holdOut, p.variantId) ? NO_HOLDOUT_NUMBERS.title : phase === 'opened' ? 'Opened' : p.holdOut.months ? `Sealed ${p.holdOut.months} months · not opened` : 'Sealed · not opened'
  const holdOutCard = (
    <CheckCard lineKey="holdout" title="Hold-out" summary={<Frag>{holdOutText}</Frag>} words={`${holdOutText}.`} id="checks-holdout" element="checks.hold-out" className="md:min-h-[275px]" block={{ id: 'honesty.hold_out', state: 'ok' }}>
      <div className="space-y-3 pt-1" data-holdout-board={drawn ? 'served' : p.holdOut.applied ? 'being-built' : 'none'}>
        {drawn ? p.holdOutServed : p.holdOut.applied ? <BeingBuiltCell subject="Tested and sealed stretches" height={40} element="checks.holdout-timeline" className="w-full" /> : <p className="flex min-h-10 w-full items-center text-body-sm text-content-secondary" data-holdout-unused="" {...boardElement('checks.holdout-timeline')}>{holdOutText}</p>}
        <TestWithHoldOut />
      </div>
    </CheckCard>
  )

  /* Guards */
  const gl = groupLine(p.summary, 'guard')
  const guardsSummary = p.guardsLocked ? <Frag>Locked · plan</Frag> : (
    <>
      {gl ? <Frag>{gl.text} <StateSet states={gl.states} /></Frag> : summaryLocked ? <Frag>Locked · plan</Frag> : <Frag>Being built</Frag>}
      <Frag>Placebo and leakage {placebo.short}</Frag>
    </>
  )
  const guardsWords = p.guardsLocked ? 'Locked on your plan.' : `${gl ? gl.words : summaryLocked ? 'locked on your plan' : 'being built'}. Placebo and leakage: ${placebo.words}.`
  const guardNames = Object.values(GUARD_WORDS).map((g) => g.question)
  const guardsCard = (
    <CheckCard lineKey="guards" title="Guards" sub={p.guards ? `${plural(p.guards.length, 'guard', 'guards')}, then the leakage audit` : null} summary={guardsSummary} words={guardsWords} id="guards" block={{ id: 'honesty.checks', state: p.guardsLocked ? 'locked' : p.guards ? 'ok' : 'not_evaluated', plan: 'pro' }} aside={p.guardsLocked ? <LockHead /> : undefined}>
      {p.guards ? (
        <>
          {/* Without the served summary, the guards that do not hold are still named, from their rows. */}
          {p.summary?.kind !== 'served' ? <div className="mb-3"><GuardWarning guards={p.guards} checksHref="" /></div> : null}
          <ul aria-label="Guards" className="grid gap-x-6 md:grid-cols-2" data-checks="">
            {p.guards.map((g) => (
              <li key={g.id} id={guardAnchor(g.id)} className={cn('border-t border-[var(--line)]', TARGET)} data-check-row={g.id} data-check-state={g.state}>
                <RowLink href={href(ROW_DEST[g.id] ?? 'all')}>
                  <GlyphMark glyph={GUARD_GLYPH[g.state]} />
                  <span className="min-w-0 flex-1">{GUARD_WORDS[g.id].question}</span>
                  <span className="shrink-0 font-mono text-[13px] text-content-secondary" data-guard-state-word="">{g.state === 'not_evaluated' ? 'Not run' : GUARD_STATE_WORD[g.state]}</span>
                </RowLink>
                <GuardNumbers g={g} datedBy={p.datedBy} />
              </li>
            ))}
          </ul>
          <FamilyRule />
          <PlaceboRow placebo={placebo} href={href('leak')} />
        </>
      ) : p.guardsLocked ? (
        <>
          <LockRow />
          <LockedBody structure={{ columns: [...guardNames, 'Placebo and leakage'] }} reason={p.lockedWords.guards ?? reasonText(p.guardsReason ?? 'pro_plan_required')} />
        </>
      ) : (
        <p className="py-2 text-body-sm"><MissingValue variant="label" reason={reasonWord(p.guardsReason ?? 'not_recorded')} detail={reasonText(p.guardsReason ?? 'not_recorded')} subject="Guards" /></p>
      )}
    </CheckCard>
  )

  return (
    <div className="space-y-3" data-report-checks="">
      {/* The tab's own heading, for the outline: the cards' h3 sit under an h2, never straight under the page's h1. */}
      <h2 className="sr-only">Checks</h2>
      <ReturnToRow record />
      <ChecksTally summary={p.summary} href={href} first={first} />
      <div className="flex flex-col gap-2 md:grid md:grid-cols-2 md:gap-3" data-checks-cards="">
        {holdCard}
        {stressCard}
        {luckCard}
        {holdOutCard}
        <div className="md:col-span-2">{guardsCard}</div>
      </div>
    </div>
  )
}

/* ---------- the evidence under Checks: the index and each page's frame (C2-index, C2 evnav) ---------- */

type Audit = Props['audit']

/** What each page backs (the board's "Checks: …" line); on a plan without luck, Beats base rate is marked locked (N4). */
function backs(page: EvidencePage, luckLocked: boolean): string {
  const lock = luckLocked ? ' (locked)' : ''
  switch (page) {
    case 'leak': return 'Checks: Placebo and leakage · Inputs known before use'
    case 'timing': return 'Checks: Inputs known before use · Traded after the signal'
    case 'folds': return `Checks: Each step ahead · Beats base rate${lock}`
    case 'calib': return `Checks: Calibrated · Beats base rate${lock}`
    case 'luck': return `Checks: Sharpe above chance · Deflated Sharpe${luckLocked ? ' · Beats base rate' : ''} · Fluke chance · Other seeds`
    case 'drivers': return 'Opened from This run'
    case 'tested': return 'Checks: Snapshot identified · Period used matches · Benchmark priced'
  }
}

/** The one served row an entry reads from: its glyph, its name and its value, never a count. */
function EntryStatus({ glyph, text }: { glyph: Glyph | null; text: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2 text-caption text-content-secondary">
      {glyph ? <GlyphMark glyph={glyph} /> : null}
      <span className="min-w-0 truncate">{text}</span>
    </span>
  )
}

export function EvidenceIndex({ href, back, lines, guards, luckLocked, summary, families, audit, drivers }: {
  href: Props['href']
  back: string
  lines: readonly CheckLine[]
  guards: readonly GuardCheck[] | null
  luckLocked: boolean
  summary: CheckSummaryRead | undefined
  families: CheckFamilies | null
  audit: Audit
  /** What drove it: the served inputs and stocks (`undefined`: not served by this backend; `null`: served null, with its reason). */
  drivers: Readonly<{ inputs: number | null | undefined; stocks: number | null; reason: string | null }>
}) {
  const row = (id: string) => lines.find((l) => l.id === id) ?? null
  const guard = (id: GuardCheck['id']) => guards?.find((g) => g.id === id) ?? null
  const fromRow = (id: string): React.ReactNode => {
    const l = row(id)
    return l ? <EntryStatus glyph={l.glyph} text={`${l.name} · ${l.value ?? (l.missing ?? 'Not recorded')}`} /> : null
  }
  const fromGuard = (id: GuardCheck['id']): React.ReactNode => {
    const g = guard(id)
    return g ? <EntryStatus glyph={GUARD_GLYPH[g.state]} text={`${GUARD_WORDS[id].question} · ${GUARD_STATE_WORD[g.state]}`} /> : null
  }
  const placebo = placeboOf(summary, families, audit)
  const status: Readonly<Record<EvidencePage, React.ReactNode>> = {
    leak: placebo.locked ? <AvailTag tag="Locked · plan" /> : placebo.building ? <span className="text-caption text-content-muted">Being built</span> : <EntryStatus glyph={placebo.glyph} text={placebo.value ?? placebo.missing?.word ?? ''} />,
    timing: fromGuard('inputs_known_before_use'),
    folds: fromRow('skill_positive_per_fold'),
    calib: fromRow('calibrated'),
    luck: luckLocked ? <AvailTag tag="Locked · plan" /> : fromRow('sharpe_above_chance'),
    drivers: drivers.inputs === undefined ? <span className="text-caption text-content-muted" data-being-built="evidence.drivers">Being built</span>
      : drivers.inputs === null ? <EntryStatus glyph={null} text={reasonWord(drivers.reason ?? 'not_recorded')} />
      : <EntryStatus glyph={null} text={`${plural(drivers.inputs, 'input', 'inputs')}${drivers.stocks ? ` · ${plural(drivers.stocks, 'stock', 'stocks')}` : ''}`} />,
    tested: fromGuard('snapshot_by_content_hash'),
  }
  return (
    <div className="space-y-3" data-evidence-index="">
      <ReturnToRow />
      <nav aria-label="Evidence" className="flex min-h-11 items-center">
        <Link href={back} className="inline-flex min-h-11 items-center text-body-sm text-content-primary underline underline-offset-2" data-evidence-back="">‹ All checks</Link>
      </nav>
      <section aria-labelledby="evidence-heading" className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-4 py-4 md:p-5">
        <FocusOnArrival target="evidence-heading" />
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="evidence-heading" tabIndex={-1} className="text-card-title text-content-primary focus:outline-none">All evidence</h2>
          <span className="text-caption text-content-secondary"><span className="font-mono">{EVIDENCE_PAGES_COUNT}</span> pages</span>
        </div>
        <p className="mt-1 text-body-sm text-content-secondary">What each check stands on, with every value the run served.</p>
        <ul className="mt-3 divide-y divide-[var(--line)] border-t border-[var(--line)]" data-evidence-entries="">
          {(Object.keys(EVIDENCE_TITLE) as EvidencePage[]).map((page) => (
            <li key={page} id={`evidence-entry-${page}`} className="scroll-mt-24" data-evidence-entry={page}>
              <Link href={href(page)} className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 py-1.5 text-content-primary no-underline hover:bg-[var(--surface-raised,var(--bg))] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)] md:grid-cols-[13rem_minmax(0,1fr)_auto] md:py-2">
                <span className="text-body-sm">{EVIDENCE_TITLE[page]}</span>
                <span className="min-w-0 max-md:col-start-1 max-md:row-start-2">{status[page] ?? <span className="text-caption text-content-muted" data-being-built={`evidence.${page}`}>Being built</span>}</span>
                <span aria-hidden="true" className="text-content-muted max-md:col-start-2 max-md:row-span-2 max-md:row-start-1">›</span>
                <span className="text-[12px] text-content-muted md:col-span-2 md:col-start-2">{backs(page, luckLocked)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
const EVIDENCE_PAGES_COUNT = Object.keys(EVIDENCE_TITLE).length

/**
 * One evidence page: "‹ All evidence" (back to this page's entry on the index), "n of 7" with ‹ ›,
 * then the page. A page that is one block (`titled={false}`) is headed by that block's own title,
 * which takes focus on arrival; a page of several blocks carries its own h2 above them.
 */
export function EvidenceShell({ page, all, href, pages, titled = true, children }: { page: EvidencePage; all: string; href: Props['href']; pages: readonly EvidencePage[]; titled?: boolean; children: React.ReactNode }) {
  const i = pages.indexOf(page)
  const prev = pages[(i + pages.length - 1) % pages.length]
  const next = pages[(i + 1) % pages.length]
  const pager = 'inline-flex h-11 w-11 items-center justify-center rounded-md border border-[var(--line)] text-content-primary no-underline hover:border-[var(--line-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] md:h-[34px] md:w-[34px]'
  return (
    <div className="space-y-3" data-evidence-page={page}>
      <nav aria-label="Evidence" className="flex min-h-11 items-center justify-between gap-3">
        <Link href={`${all}#evidence-entry-${page}`} className="inline-flex min-h-11 items-center text-body-sm text-content-primary underline underline-offset-2" data-evidence-back="">‹ All evidence</Link>
        <span className="flex items-center gap-2">
          <span className="font-mono text-caption text-content-secondary">{`${i + 1} of ${pages.length}`}</span>
          <Link href={href(prev)} aria-label={`Previous: ${EVIDENCE_TITLE[prev]}`} className={pager}>‹</Link>
          <Link href={href(next)} aria-label={`Next: ${EVIDENCE_TITLE[next]}`} className={pager}>›</Link>
        </span>
      </nav>
      {titled ? (
        <>
          <FocusOnArrival target={`evidence-${page}`} />
          <h2 id={`evidence-${page}`} tabIndex={-1} className="text-section-title text-content-primary focus:outline-none">{EVIDENCE_TITLE[page]}</h2>
        </>
      ) : (
        <FocusOnArrival within={`[data-evidence-page="${page}"] [data-evidence-body]`} target={`evidence-${page}`} />
      )}
      <div data-evidence-body="">{children}</div>
    </div>
  )
}

/**
 * "Could it be luck?" below the internal plan, as its evidence page (C2-luck-locked): the
 * block's title and lede, then the locked panel over the block's shape (`PromptPanel` overlay;
 * the shape is `aria-hidden` and `inert`, names only, no value ever requested, FV-37), then the
 * one row the plan does serve, Placebo and leakage.
 */
export function LuckOnPlan({ structure, reason, summary, families, audit, href }: {
  structure: React.ReactNode
  reason: string
  summary: CheckSummaryRead | undefined
  families: CheckFamilies | null
  audit: Audit
  href: string
}) {
  const copy = stateCopy('lab.run.luck-locked')
  const placebo = placeboOf(summary, families, audit)
  return (
    <section aria-labelledby="evidence-luck-title" className="rounded-md border border-[var(--line)] bg-[var(--surface)] p-5" data-block-state="locked" data-locked-plan="internal" data-luck-locked="">
      <div className="mb-1 flex items-start justify-between gap-3">
        <h3 id="evidence-luck-title" className="text-card-title text-content-primary">Could it be luck?</h3>
        <AvailTag tag="Locked · plan" />
      </div>
      <p className="mb-3 max-w-[60ch] text-body-sm text-content-secondary">The best of many tries can look good by chance. Each line asks how far chance alone gets.</p>
      <PromptPanel
        surface="overlay"
        headingLevel="h3"
        status={copy.status}
        statusLabel={copy.statusLabel}
        title={copy.title}
        description={<>{copy.description} <span className="sr-only">{reason}</span></>}
        actions={CHECKS_PLANS_ACTION ? <Link href={PLANS_HREF} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{copy.primary}</Link> : null}
        preview={structure}
      />
      {placebo.locked ? null : <div className="mt-3"><PlaceboRow placebo={placebo} href={href} /></div>}
    </section>
  )
}
