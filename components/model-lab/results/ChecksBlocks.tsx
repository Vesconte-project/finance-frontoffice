import BeingBuilt, { BeingBuiltBadge, BeingBuiltCell } from '@/components/ui/BeingBuilt'
import MissingValue from '@/components/ui/MissingValue'
import { boardElement } from '@/lib/model-lab/board-elements'
import { checkAnchor } from '@/lib/model-lab/checks'
import type { GuardCheck, HoldOut } from '@/lib/model-lab/contract'
import { GUARD_STATE_WORD, GUARD_WORDS, guardAnchor } from '@/lib/model-lab/guards'
import { StateMark } from '@/components/model-lab/run/Checks'
import { holdOutPhase } from '@/lib/model-lab/holdout'
import { pointsText, shareText, signTone, symmetricScale, type BaseRateView, type CheckLine, type StressBar } from '@/lib/model-lab/results-view'
import { cn } from '@/lib/utils'
import { GlyphMark, SignedBar, toneClass } from './marks'

/*
 * The round-3 RunReport-Checks parts: the rows of "Does it hold up?" and "Could it be luck?"
 * (a glyph, the check's name, its served value) and "Under stress" (signed bars of points
 * ahead on one symmetric scale). Values are served; a row the platform did not run says so.
 */

/** Check rows: glyph, name, value (or the reason there is none). */
export function CheckList({ lines, label }: { lines: readonly CheckLine[]; label: string }) {
  return (
    <ul aria-label={label} className="divide-y divide-[var(--line)]" data-check-list="">
      {lines.map((l) => (
        <li key={l.id} id={l.state ? checkAnchor(l.id) : undefined} className="flex min-h-9 scroll-mt-24 items-center gap-3 py-1.5 text-body-sm" data-check-line={l.id} data-check-glyph={l.glyph} data-family-check={l.state ? l.id : undefined} data-check-family={l.family ?? undefined} data-check-state={l.state ?? undefined}>
          <GlyphMark glyph={l.glyph} />
          <span className="min-w-0 flex-1 text-content-primary">{l.name}</span>
          {l.value !== null ? (
            <span className="shrink-0 font-mono text-[13px] tabular-nums text-content-secondary">{l.value}</span>
          ) : (
            <span className="shrink-0 font-mono text-[13px] text-content-muted">{l.missing ? <MissingValue variant="label" reason={l.missing} detail={l.missingDetail ?? undefined} subject={l.name} /> : null}</span>
          )}
        </li>
      ))}
    </ul>
  )
}

/**
 * The base-rate line under "Does it hold up?": how often the target was hit on all test days
 * (`prediction.reliability.base_rate`), then on each step's test days (`folds[].base_rate_out_of_sample`),
 * the bar the model's hit rate has to clear. Served but null, it says why; "Being built" only where
 * the prediction block is not served at all.
 */
export function BaseRateLine({ benchmark, horizon, view }: { benchmark: string; horizon: string | null; view: BaseRateView }) {
  return (
    <div className="mt-3 border-t border-dashed border-[var(--line)] pt-2 text-body-sm" data-base-rate={view.kind} {...boardElement('checks.base-rate')}>
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block text-content-primary">Base rate</span>
          <span className="block text-caption text-content-secondary">{`Beat ${benchmark}${horizon ? ` over ${horizon}` : ''}, all test days`}</span>
        </span>
        {view.kind === 'being-built' ? (
          <BeingBuiltCell subject="Base rate" width={96} height={22} />
        ) : view.kind === 'missing' ? (
          <span className="shrink-0 font-mono text-[13px] text-content-muted"><MissingValue variant="label" reason={view.why.word} detail={view.why.detail} subject="Base rate" /></span>
        ) : (
          <span className="shrink-0 font-mono text-[13px] tabular-nums text-content-primary" data-base-rate-all="">{shareText(view.all)}</span>
        )}
      </div>
      {view.kind === 'value' && view.folds.length ? (
        <p className="flex flex-wrap items-baseline gap-x-2 text-caption leading-4 text-content-secondary pointer-coarse:gap-x-6" data-base-rate-steps="">
          <span>Each step<span className="sr-only">’s test days</span>:</span>
          {view.folds.map((f) => (
            <span key={f.step} className={cn('font-mono tabular-nums text-content-primary', f.value === null && 'pointer-coarse:leading-11')} data-base-rate-step={f.step}>
              {f.value !== null ? shareText(f.value) : <MissingValue variant="mark" reason={f.missing?.word ?? 'Not recorded'} detail={f.missing?.detail} subject={`Step ${f.step} base rate`} />}
            </span>
          ))}
        </p>
      ) : null}
    </div>
  )
}

/** "Under stress": each scenario's points ahead as a signed bar on one symmetric scale. */
export function StressView({ bars, benchmark, bare = false }: { bars: readonly StressBar[] | null; benchmark: string; /** Inside a card that draws its own frame and title (the Checks tab). */ bare?: boolean }) {
  if (!bars) {
    return <BeingBuilt size="block" height={bare ? 340 : 420} label="Under stress" headingLevel={bare ? 'h4' : 'h3'} element={bare ? undefined : 'checks.stress'}>Points ahead with costs doubled, a day late and in each third.</BeingBuilt>
  }
  const scale = symmetricScale(bars.map((b) => b.points))
  return (
    <section aria-label="Under stress" className={bare ? 'min-w-0' : 'h-full rounded-md md:min-h-[425px] border border-[var(--line)] bg-[var(--surface)] px-5 py-5'} data-stress-view="" {...(bare ? {} : boardElement('checks.stress'))}>
      {bare ? null : <h3 className="text-card-title text-content-primary">Under stress</h3>}
      <p className="mt-1 text-caption text-content-secondary" data-stress-scale="">{`Points ahead of ${benchmark} · scale −${scale} to +${scale}`}</p>
      <ul className="mt-4 divide-y divide-[var(--line)]">
        {bars.map((b) => (
          <li key={b.key} className="grid min-h-9 grid-cols-[minmax(5.5rem,7rem)_minmax(0,1fr)_5.5rem] items-center gap-3 py-1.5 text-body-sm" data-stress-bar={b.key}>
            <span className="text-content-primary">{b.name}</span>
            {b.points === null ? <span /> : <SignedBar value={b.points} scale={scale} />}
            <span className={cn('text-right font-mono text-[13px] tabular-nums', b.points === null ? 'text-content-muted' : toneClass(signTone(b.points)))}>
              {b.points === null ? <MissingValue variant="label" reason={b.missing?.word ?? 'Not run'} detail={b.missing?.detail} subject={b.name} /> : pointsText(b.points)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * The board's hold-out: the tested and sealed stretches on one line, whether this run used it,
 * and "Test with hold-out". Where the platform serves a sealed or opened hold-out, its own bar,
 * log and opening stand in the line's place (`served`); otherwise the line is "Being built" at
 * its size. Starting a run with a hold-out is not served yet, so its button is "Being built".
 */
/** Whether the platform's own hold-out (sealed or opened) stands in the board's line. */
export function holdOutDrawn(holdOut: HoldOut, served: React.ReactNode | null): boolean {
  const phase = holdOutPhase(holdOut)
  return served !== null && (phase === 'sealed' || phase === 'opened')
}

/** "Test with hold-out": starting a run with a hold-out is not served yet, so it is Being built at its board size. */
export function TestWithHoldOut() {
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className="inline-flex h-10 w-[156px] items-center justify-center rounded-md border border-dashed border-[var(--line)] text-label-sm text-content-secondary" data-being-built="checks.test-holdout" {...boardElement('checks.test-holdout')}>
        Test with hold-out
      </span>
      <BeingBuiltBadge />
    </span>
  )
}

export function HoldOutBoard({ holdOut, served }: { holdOut: HoldOut; served: React.ReactNode | null }) {
  const drawn = holdOutDrawn(holdOut, served)
  return (
    <div className={drawn ? 'space-y-3' : 'space-y-4'} data-holdout-board={drawn ? 'served' : 'being-built'}>
      {drawn ? served : <BeingBuiltCell subject="Tested and sealed stretches" height={40} element="checks.holdout-timeline" className="w-full" />}
      {!holdOut.applied ? <p className="text-body-sm text-content-secondary" data-holdout-unused="">Not used in this run</p> : null}
      <TestWithHoldOut />
    </div>
  )
}

/**
 * The six guards that gate a keep, one short row each in two columns: the question and its
 * state. Each row is the target of the thesis page's guard marks (`#check-<guard>`).
 */
export function GuardList({ guards }: { guards: readonly GuardCheck[] }) {
  return (
    <ul aria-label="Guards" className="grid gap-x-6 md:grid-cols-2" data-checks="">
      {guards.map((g) => (
        <li key={g.id} id={guardAnchor(g.id)} className="flex min-h-8 scroll-mt-24 items-center gap-3 border-t border-[var(--line)] py-1 text-body-sm md:min-h-9 md:py-1.5" data-check-row={g.id} data-check-state={g.state}>
          <span className="min-w-0 flex-1 text-content-primary">{GUARD_WORDS[g.id].question}</span>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-caption text-content-secondary">
            <StateMark state={g.state} />
            {GUARD_STATE_WORD[g.state]}
          </span>
        </li>
      ))}
    </ul>
  )
}
