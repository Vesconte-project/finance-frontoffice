import { cn } from '@/lib/utils'
import Fold from '../results/Fold'
import MissingValue from '@/components/ui/MissingValue'
import { CHECK_STATE_WORD, FAMILY_CHECK_WORDS, hurdleText, onScale, valueText } from '@/lib/model-lab/checks'
import type { CheckFamily, HoldOut as HoldOutView, HoldOutOpening } from '@/lib/model-lab/contract'
import { holdOutDays } from '@/lib/model-lab/counted-days'
import { NO_HOLDOUT_NUMBERS, holdOutNone, holdOutPhase, noNumbersWhy, openings, periodBar, secondJudgment, sealedMetricRows, type PeriodBar } from '@/lib/model-lab/holdout'
import { formatDayRange, formatFullDay, formatFullMoment } from '@/lib/format-date'
import { StateMark } from './Checks'
import OpenHoldOut from './OpenHoldOut'
import { boardElement } from '@/lib/model-lab/board-elements'
import { periodsView } from '@/lib/model-lab/results-view'
import { PeriodCount, PeriodsLeftOut } from './TestPeriods'

/*
 * The hold-out in block 3 (docs/features/model-lab-checks.md §5):
 * the period bar with the reserved stretch hatched and a mark for each opening;
 * "kept, not opened" or "opened on <day> by you"; the log of openings; "seen before"
 * when these dates were already shown for the same stocks and rule; once opened,
 * each claim judged a second time on the sealed numbers beside its public row.
 * The same figures at every depth. Every opening is the owner's own: the platform
 * serves a run's hold-out to its owner only.
 */

const LOG_ID = 'holdout-log'

const HATCH = 'repeating-linear-gradient(135deg, var(--text) 0 1.5px, transparent 1.5px 5px)'

function Bar({ bar, opened }: { bar: PeriodBar; opened: readonly HoldOutOpening[] }) {
  const pctOf = (x: number) => `${(x * 100).toFixed(2)}%`
  return (
    <figure className="space-y-1.5" data-holdout-bar="" {...boardElement('checks.holdout-timeline')}>
      <div className="relative h-5" role="img" aria-label={`Test periods ${formatFullDay(bar.start)} to the day before ${formatFullDay(bar.from)}; hold-out ${formatFullDay(bar.from)} to ${formatFullDay(bar.to)}${opened.length ? `, opened ${opened.length === 1 ? 'once' : `${opened.length} times`}` : ', not opened'}`}>
        <span className="absolute inset-y-1 left-0 rounded-l-sm bg-[var(--line-strong)]" style={{ width: pctOf(bar.publicShare) }} data-holdout-public="" />
        <span
          className="absolute inset-y-1 right-0 rounded-r-sm border border-[var(--text)]"
          style={{ width: pctOf(bar.holdShare), backgroundImage: HATCH }}
          data-holdout-reserved=""
        />
        {opened.map((o, k) => (
          // One mark per opening, above the stretch it opened.
          <span
            key={`${o.openedAt}-${k}`}
            aria-hidden="true"
            className="absolute -top-1 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border-[1.5px] border-[var(--text)] bg-[var(--text)]"
            style={{ left: `calc(${pctOf(bar.publicShare)} + ${(k + 1) * 10}px)` }}
            data-holdout-opening-mark=""
          />
        ))}
      </div>
      <figcaption className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 font-mono text-[12px] tabular-nums text-content-muted">
        <span>{formatFullDay(bar.start)}</span>
        <span className="text-right">
          <span className="text-content-primary" data-holdout-dates="">{formatDayRange(bar.from, bar.to)}</span>
          {bar.months ? <span> · {bar.months} months asked</span> : null}
        </span>
      </figcaption>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-content-muted">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-2.5 w-5 rounded-sm bg-[var(--line-strong)]" />Test periods</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-2.5 w-5 rounded-sm border border-[var(--text)]" style={{ backgroundImage: HATCH }} />Hold-out</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-2 w-2 rotate-45 bg-[var(--text)]" />Opened</span>
      </p>
    </figure>
  )
}

function Status({ h }: { h: HoldOutView }) {
  const phase = holdOutPhase(h)
  if (phase === 'sealed') {
    return (
      <span className="inline-flex items-center gap-1.5" data-holdout-status="sealed">
        <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full border-[1.5px] border-[var(--text)]" />
        Kept, not opened
      </span>
    )
  }
  if (phase === 'opened' && h.opened) {
    return (
      <span className="inline-flex items-center gap-1.5" data-holdout-status="opened">
        <span aria-hidden="true" className="inline-block h-2 w-2 rotate-45 bg-[var(--text)]" />
        Opened on {formatFullDay(h.opened.openedAt)} by you
      </span>
    )
  }
  const none = holdOutNone(h.reason)
  return <MissingValue variant="label" reason={phase === 'unread' ? 'Not known' : none.word} detail={none.detail} subject="Hold-out" />
}

function SeenBefore() {
  return (
    <p className="inline-flex flex-wrap items-center gap-x-2 text-caption text-content-primary" data-holdout-seen-before="">
      <span aria-hidden="true" className="inline-block h-2 w-2 rotate-45 border-[1.5px] border-[var(--text)]" />
      <span className="font-medium">Seen before</span>
      <span className="text-content-muted">These dates were shown for the same stocks and rule.</span>
    </p>
  )
}

function Log({ h, runId }: { h: HoldOutView; runId: string }) {
  const list = openings(h)
  return (
    // With no opening the log is one line ("Openings · None yet."), so the block keeps the board's height.
    <div id={LOG_ID} className={cn('scroll-mt-24', list.length ? 'space-y-1' : 'flex flex-wrap items-baseline gap-x-2')} data-holdout-log="">
      <h4 className="text-caption text-content-muted">Openings</h4>
      {list.length ? (
        <ol className="space-y-1">
          {list.map((o, k) => (
            <li key={`${o.openedAt}-${k}`} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[12px] tabular-nums text-content-primary" data-holdout-opening="">
              <span className="text-content-muted">{k + 1}</span>
              <span>{formatFullMoment(o.openedAt)}</span>
              <span className="font-sans">by you</span>
              {o.variantId === null ? null : <span>variant {o.variantId}{o.testId === runId ? '' : ', another run'}</span>}
              <span>{o.configurationsSeen.toLocaleString('en-US')} configurations seen</span>
              {o.seenBefore ? <span className="font-sans" data-opening-seen-before="">seen before</span> : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-caption text-content-muted" data-holdout-log-empty="">None yet.</p>
      )}
    </div>
  )
}

/** Each claim twice: on the test periods as served, then on the hold-out, one point against the plain threshold. */
function JudgedTwice({ claim, h }: { claim: CheckFamily; h: HoldOutView }) {
  if (!claim.checks.length) return null
  return (
    <div className="space-y-1" data-holdout-judged="">
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-x-4 border-b border-[var(--line)] pb-1 text-caption text-content-muted">
        <span>Claim</span>
        <span>Test periods</span>
        <span>Hold-out</span>
      </div>
      <ul>
        {claim.checks.map((c) => {
          const second = secondJudgment(c, h.results)
          const plain = c.comparison === 'gt' ? `needs above ${onScale(c.threshold, c.scale).replace(/^\+/, '')}` : `needs ${onScale(c.threshold, c.scale).replace(/^\+/, '')} or more`
          return (
            <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] items-start gap-x-4 border-t border-[var(--line)] py-2 first:border-t-0" data-holdout-claim={c.id} data-public-state={c.state} data-holdout-state={second.state}>
              <span className="text-body-sm text-content-primary">{FAMILY_CHECK_WORDS[c.id].question}</span>
              <span className="space-y-0.5 text-caption">
                <span className="inline-flex items-center gap-1.5 text-content-primary"><StateMark state={c.state} />{CHECK_STATE_WORD[c.state]}</span>
                <span className="block font-mono tabular-nums text-content-muted">{valueText(c) ?? <MissingValue variant="label" reason={CHECK_STATE_WORD.not_evaluated} subject={FAMILY_CHECK_WORDS[c.id].question} />} · {hurdleText(c)}</span>
              </span>
              <span className="space-y-0.5 text-caption">
                <span className="inline-flex items-center gap-1.5 text-content-primary"><StateMark state={second.state} />{CHECK_STATE_WORD[second.state]}</span>
                {second.text ? (
                  <span className="block font-mono tabular-nums text-content-muted" data-holdout-value="">{second.text} · {plain}</span>
                ) : (
                  <span className="block text-content-muted" data-holdout-why="">{second.why}</span>
                )}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export default function HoldOut({ h, runId, variantId, kept, canOpen, publicStart, claim, foldRecord = false }: {
  h: HoldOutView
  runId: string
  variantId: string
  /** This variant stands for the thesis (its latest keep): the only one that may open. */
  kept: boolean
  /** The viewer's plan may open a hold-out (finance-backend MINIMUM_PLAN `hold_out_open`: internal). */
  canOpen: boolean
  /** The first day of the public run, for the bar. */
  publicStart: string | null
  claim: CheckFamily | null
  /** Fold the record under the bar (seen before, the openings, the claims judged again) behind one line. */
  foldRecord?: boolean
}) {
  const phase = holdOutPhase(h)
  const bar = phase === 'sealed' || phase === 'opened' ? periodBar(h, publicStart) : null
  const opened = openings(h)
  const ownOpening = h.opened?.testId === runId
  const periods = periodsView(h.results)
  const days = h.results ? holdOutDays(h.results) : null
  const noNumbers = noNumbersWhy(h, variantId)
  // A variant without numbers can never be opened: with no opening of these dates, there is no record to show.
  const logged = (phase === 'sealed' || phase === 'opened') && (!noNumbers || opened.length > 0)
  return (
    <div className="min-w-0 space-y-3" data-part="Hold-out" data-holdout={phase}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h3 className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm font-medium text-content-primary">
          Hold-out
          <span className="text-caption font-normal">
            {noNumbers ? <MissingValue variant="label" reason={NO_HOLDOUT_NUMBERS.title} subject="Hold-out" /> : <Status h={h} />}
          </span>
        </h3>
        {!noNumbers && phase === 'sealed' && kept && canOpen ? <OpenHoldOut testId={runId} variantId={variantId} logId={LOG_ID} /> : null}
        {/* Where the button was, for a variant that has no numbers to open: why, and what that leaves standing. */}
        {noNumbers ? <p className="basis-full text-caption text-content-secondary" data-holdout-no-numbers="">{[noNumbers, NO_HOLDOUT_NUMBERS.main, NO_HOLDOUT_NUMBERS.price].join(' ')}</p> : null}
      </div>
      {!noNumbers && phase === 'sealed' && !kept && canOpen ? <p className="text-caption text-content-muted" data-holdout-kept-only="">Only the kept variant can open it.</p> : null}
      {bar ? <Bar bar={bar} opened={opened} /> : phase === 'sealed' || phase === 'opened' ? (
        <p className="font-mono text-[12px] text-content-muted">{h.from && h.to ? formatDayRange(h.from, h.to) : null}</p>
      ) : null}
      {(() => {
        const parts = (
          <>
          {h.seenBefore ? <SeenBefore /> : null}
          {logged ? <Log h={h} runId={runId} /> : null}
          {phase === 'opened' && !ownOpening ? <p className="text-caption text-content-muted" data-holdout-other-run="">{h.opened?.testId === null ? 'Opened from a run you have since deleted.' : 'Opened from another run of the same stocks and rule.'}</p> : null}
          {phase === 'opened' && ownOpening && claim ? <JudgedTwice claim={claim} h={h} /> : null}
          {phase === 'opened' && ownOpening && h.results ? (
            <dl className="flex flex-wrap gap-x-8 gap-y-2" data-holdout-sealed="">
              {sealedMetricRows(h.results).map((m) => (
                <div key={m.key} className="space-y-0.5">
                  <dt className="text-caption text-content-muted">{m.name}</dt>
                  <dd className="font-mono text-[13px] tabular-nums text-content-primary">
                    {m.value === null ? <MissingValue variant="label" reason="Not recorded" subject={m.name} /> : m.key === 'totalReturn' || m.key === 'maxDrawdown' ? `${m.value > 0 ? '+' : m.value < 0 ? '−' : ''}${Math.abs(m.value * 100).toFixed(1)}%` : m.key === 'excessPoints' ? onScale(m.value, 'points') : m.value.toFixed(2)}
                  </dd>
                </div>
              ))}
              <div className="space-y-0.5">
                <dt className="text-caption text-content-muted">Days counted</dt>
                <dd className="font-mono text-[13px] tabular-nums text-content-primary" data-holdout-days="">{days?.counted ?? <MissingValue variant="label" reason="Not recorded" subject="Days counted" />}</dd>
              </div>
              {periods ? (
                <div className="space-y-0.5" data-holdout-periods="">
                  {/* "Test periods" is the public stretch everywhere else in this block. */}
                  <dt className="text-caption text-content-muted">Hold-out periods</dt>
                  <dd className="text-[13px] text-content-primary"><PeriodCount view={periods} subject="Hold-out periods" /></dd>
                </div>
              ) : null}
            </dl>
          ) : phase === 'opened' && ownOpening ? (
            <p className="text-caption text-content-muted">Sealed numbers not served.</p>
          ) : null}
          {phase === 'opened' && ownOpening && days?.why ? <p className="max-w-md text-caption text-content-secondary" data-holdout-days-why="">{days.why}</p> : null}
          {phase === 'opened' && ownOpening && periods?.kind === 'value' ? <PeriodsLeftOut periods={periods.periods} className="max-w-md" /> : null}
          </>
        )
        if (!foldRecord || !(phase === 'sealed' || phase === 'opened')) return parts
        // On the run report the record under the bar is one line that opens: the block keeps the board's height (FV-35).
        const words = [h.seenBefore ? 'Seen before' : null, logged ? 'Openings' : null, phase === 'opened' && ownOpening && claim ? 'Claims on the hold-out' : null].filter(Boolean).join(' · ')
        return words ? <Fold summary={words} from="never"><div className="space-y-3">{parts}</div></Fold> : null
      })()}
    </div>
  )
}
