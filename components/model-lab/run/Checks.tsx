import Link from 'next/link'
import MissingValue from '@/components/ui/MissingValue'
import type { CheckFamilies, CheckFamily, FamilyCheckState, FamilyCheck, GuardCheck, GuardState } from '@/lib/model-lab/contract'
import { GUARD_STATE_WORD, GUARD_WORDS, guardAnchor, guardCount, guardThreshold, guardValue, notApplicableLine } from '@/lib/model-lab/guards'
import { CHECK_STATE_WORD, FAMILY_CHECK_WORDS, PICKED_AFTER_RESULTS, PICKED_AFTER_RESULTS_LINE, checkAnchor, familyCount, hurdleText, valueText, whyLine } from '@/lib/model-lab/checks'
import { reasonText, reasonWord } from '@/lib/model-lab/results'
import { MISSING_REASON } from '@/lib/missing-value'
import { cn } from '@/lib/utils'

/*
 * Checks as docs/features/model-lab-checks.md §3 draws them. The row is the unit and sits in the
 * block whose evidence answers it; the strip is an index of marks, grouped by
 * family, each jumping to its row. Ink shapes only, never green or red: a solid
 * disc holds, a ring does not hold, a dashed ring was not evaluated (with its reason).
 */

/** Solid disc holds, half disc unclear, ring does not hold, dashed ring not evaluated (§2); a faint ring does not apply. */
export function StateMark({ state, className }: { state: FamilyCheckState | GuardState; className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-check-mark={state}
      className={cn(
        'inline-block h-2.5 w-2.5 shrink-0 rounded-full border-[1.5px] border-[var(--text)]',
        state === 'holds' && 'bg-[var(--text)]',
        state === 'unclear' && 'bg-[linear-gradient(90deg,var(--text)_50%,transparent_50%)]',
        state === 'not_evaluated' && 'border-dashed border-[var(--text-muted)]',
        state === 'not_applicable' && 'border-[var(--line-strong)]',
        className
      )}
    />
  )
}

/** The value on a track from 0 that includes the threshold (a tick); nothing is drawn for a value not evaluated. */
function Track({ g }: { g: GuardCheck }) {
  const top = Math.max(g.sampleSize ?? 0, g.value ?? 0, g.threshold, 1)
  const at = (x: number) => `${(x / top) * 100}%`
  return (
    <span aria-hidden="true" className="relative block h-3 w-20 shrink-0" data-check-track="">
      <span className={cn('absolute inset-x-0 top-1/2 border-t', g.value === null ? 'border-dashed border-[var(--line-strong)]' : 'border-[var(--line-strong)]')} />
      <span className="absolute inset-y-0 border-l-[1.5px] border-[var(--text-muted)]" style={{ left: at(g.threshold) }} data-check-threshold="" />
      {g.value !== null ? (
        <i
          className={cn('absolute top-1/2 block h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-[var(--text)]', g.state === 'holds' && 'bg-[var(--text)]', g.state === 'does_not_hold' && 'bg-[var(--surface)]')}
          style={{ left: at(g.value) }}
        />
      ) : null}
    </span>
  )
}

export function CheckRow({ g, source }: { g: GuardCheck; source: boolean }) {
  const w = GUARD_WORDS[g.id]
  const value = guardValue(g)
  return (
    <li id={guardAnchor(g.id)} className="scroll-mt-24 border-t border-[var(--line)] py-2.5 first:border-t-0" data-check-row={g.id} data-check-state={g.state}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[minmax(0,1fr)_5rem_minmax(11rem,auto)_7rem]">
        <span className="min-w-0 text-body-sm text-content-primary">
          {w.question}
          {source ? <span className="block text-caption text-content-muted">{w.source}</span> : null}
        </span>
        <span className="col-start-2 row-start-1 inline-flex items-center gap-1.5 justify-self-end text-caption text-content-primary sm:col-start-4 sm:justify-self-start">
          <StateMark state={g.state} />
          {GUARD_STATE_WORD[g.state]}
        </span>
        <span className="hidden sm:block"><Track g={g} /></span>
        <span className="col-span-2 text-caption text-content-muted sm:col-span-1 sm:col-start-3 sm:row-start-1">
          {value ? <span className="font-mono tabular-nums text-content-primary">{value}</span> : <span data-check-reason="">{g.state === 'not_applicable' ? notApplicableLine(g) : reasonText(g.reason ?? undefined).replace(/\.$/, '')}</span>}
          {g.state === 'not_applicable' ? null : <span className="font-mono tabular-nums">{` · ${guardThreshold(g)}`}</span>}
        </span>
      </div>
    </li>
  )
}

/** The guards whose evidence is in one block, under that evidence. */
export function CheckRows({ guards, source }: { guards: readonly GuardCheck[]; source: boolean }) {
  if (!guards.length) return null
  return (
    <div className="space-y-1" data-checks="">
      <h3 className="text-caption text-content-muted">{guards.length === 1 ? 'Guard' : 'Guards'}</h3>
      <ul>{guards.map((g) => <CheckRow key={g.id} g={g} source={source} />)}</ul>
    </div>
  )
}

/**
 * A claim or stress check's track: the 90% range as a whisker, the plain threshold as a
 * thin tick and, when the trials raised it, the hurdle as a heavier tick. The scale is
 * the check's own and spans every number drawn; nothing is drawn for a missing value.
 */
function FamilyTrack({ c }: { c: FamilyCheck }) {
  const xs = [c.value, c.threshold, c.hurdle, ...(c.interval90 ?? [])].filter((x): x is number => x !== null)
  const lo = Math.min(...xs)
  const hi = Math.max(...xs)
  const pad = (hi - lo || Math.abs(hi) || 1) * 0.15
  const at = (x: number) => `${((x - (lo - pad)) / (hi - lo + 2 * pad)) * 100}%`
  const raised = c.hurdleSource === 'best_of_n_by_chance' && c.hurdle !== c.threshold
  return (
    <span aria-hidden="true" className="relative block h-3 w-28 shrink-0" data-check-track="">
      <span className={cn('absolute inset-x-0 top-1/2 border-t', c.value === null ? 'border-dashed border-[var(--line-strong)]' : 'border-[var(--line-strong)]')} />
      <span className="absolute inset-y-0.5 border-l border-[var(--text-muted)]" style={{ left: at(c.threshold) }} data-check-threshold="" />
      {raised ? <span className="absolute -inset-y-0.5 border-l-2 border-[var(--text)]" style={{ left: at(c.hurdle) }} data-check-hurdle="" /> : null}
      {c.value !== null && c.interval90 ? (
        <span className="absolute top-1/2 h-0 border-t-[1.5px] border-[var(--text)]" style={{ left: at(c.interval90[0]), width: `calc(${at(c.interval90[1])} - ${at(c.interval90[0])})` }} data-check-whisker="" />
      ) : null}
      {c.value !== null ? (
        <span className="absolute top-1/2 flex -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--surface)]" style={{ left: at(c.value) }} data-check-dot="">
          <StateMark state={c.state} className="h-2 w-2" />
        </span>
      ) : null}
    </span>
  )
}

export function FamilyCheckRow({ c }: { c: FamilyCheck }) {
  const value = valueText(c)
  const why = whyLine(c, (code) => reasonText(code).replace(/\.$/, ''))
  return (
    <li id={checkAnchor(c.id)} className="scroll-mt-24 border-t border-[var(--line)] py-2.5 first:border-t-0" data-family-check={c.id} data-check-family={c.family} data-check-state={c.state}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[minmax(0,1fr)_7rem_minmax(12rem,auto)_7rem]">
        <span className="min-w-0 text-body-sm text-content-primary">{FAMILY_CHECK_WORDS[c.id].question}</span>
        <span className="col-start-2 row-start-1 inline-flex items-center gap-1.5 justify-self-end text-caption text-content-primary sm:col-start-4 sm:justify-self-start">
          <StateMark state={c.state} />
          {CHECK_STATE_WORD[c.state]}
        </span>
        <span className="hidden sm:block">{c.value !== null ? <FamilyTrack c={c} /> : null}</span>
        <span className="col-span-2 text-caption text-content-muted sm:col-span-1 sm:col-start-3 sm:row-start-1">
          {value ? <span className="font-mono tabular-nums text-content-primary" data-check-value="">{value}</span> : <MissingValue variant="label" reason={reasonWord(c.reason ?? undefined)} detail={reasonText(c.reason ?? undefined)} subject={FAMILY_CHECK_WORDS[c.id].question} />}
          <span className="font-mono tabular-nums">{` · ${hurdleText(c)}`}</span>
        </span>
      </div>
      {why ? <p className="mt-1 text-caption text-content-muted" data-check-why={c.why ?? c.reason ?? ''}>{why}</p> : null}
    </li>
  )
}

/** Claim and stress checks under the chart that proves them. Placed by family; judged on the test periods. */
/**
 * `pickedAfter` (R5 D6, finance-backend #173): the variant was picked after the set's results,
 * so its claim rows say once that they can hold only on the hold-out; a row the platform has
 * already capped says it in its own why line instead.
 */
export function FamilyCheckRows({ checks, pickedAfter = false }: { checks: readonly FamilyCheck[]; pickedAfter?: boolean }) {
  if (!checks.length) return null
  const families = [...new Set(checks.map((c) => c.family))]
  return (
    <div className="space-y-3" data-family-checks="">
      {families.map((f) => {
        const here = checks.filter((c) => c.family === f)
        const capped = f === 'claim' && pickedAfter && !here.some((c) => c.why === 'picked_after_results')
        return (
          <div key={f} className="space-y-1">
            <h3 className="flex flex-wrap items-baseline gap-x-2 text-caption text-content-muted">
              {f === 'claim' ? (here.length === 1 ? 'Claim check' : 'Claim checks') : here.length === 1 ? 'Stress check' : 'Stress checks'}
              {capped ? <span className="text-content-primary" data-picked-after="">{PICKED_AFTER_RESULTS_LINE}</span> : null}
            </h3>
            <ul>{here.map((c) => <FamilyCheckRow key={c.id} c={c} />)}</ul>
          </div>
        )
      })}
    </div>
  )
}

function FamilyMarks({ name, family, reason, href }: { name: string; family: CheckFamily | null; reason: string | undefined; href: string }) {
  const key = name.toLowerCase()
  if (!family) {
    return (
      <span className="inline-flex items-center gap-2" data-check-family={key}>
        <span className="text-content-muted">{name}</span>
        <MissingValue variant="label" reason={reasonWord(reason)} detail={reasonText(reason)} subject={`${name} checks`} />
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-2" data-check-family={key}>
      <span className="text-content-muted">{name}</span>
      {family.checks.length ? (
        <span className="inline-flex items-center gap-1">
          {family.checks.map((c) => (
            <Link key={c.id} href={`${href}#${checkAnchor(c.id)}`} aria-label={`${FAMILY_CHECK_WORDS[c.id].question}: ${CHECK_STATE_WORD[c.state]}`} className="inline-flex h-6 w-4 items-center justify-center">
              <StateMark state={c.state} />
            </Link>
          ))}
        </span>
      ) : null}
      <span className="font-mono tabular-nums text-content-primary" data-family-count={key}>{family.checks.length ? familyCount(family.counts) : 'none asked for'}</span>
      {family.pickedAfterResults ? <span className="rounded-sm border border-[var(--text)] px-1 text-xs leading-4 text-content-primary" data-picked-after-tag="">{PICKED_AFTER_RESULTS}</span> : null}
    </span>
  )
}

/**
 * The summary: one mark per check, grouped by family, counts never across families.
 * `href` prefixes each mark's jump (another page's run); `reason` explains guards not served.
 */
export function CheckStrip({ guards, reason, href = '', families, familiesReason }: { guards: readonly GuardCheck[] | null; reason?: string; href?: string; families?: CheckFamilies | null; familiesReason?: string }) {
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-caption" data-check-strip="">
      <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1" data-check-family="guard">
        <span className="text-content-muted">Guards</span>
        {guards ? (
          <>
            <span className="inline-flex items-center gap-1">
              {guards.map((g) => (
                <Link key={g.id} href={`${href}#${guardAnchor(g.id)}`} aria-label={`${GUARD_WORDS[g.id].question}: ${GUARD_STATE_WORD[g.state]}`} className="inline-flex h-6 w-4 items-center justify-center">
                  <StateMark state={g.state} />
                </Link>
              ))}
            </span>
            <span className="font-mono tabular-nums text-content-primary" data-guard-count="">{guardCount(guards)}</span>
          </>
        ) : (
          <MissingValue variant="label" reason={reasonWord(reason)} detail={reasonText(reason)} subject="Guards" />
        )}
      </span>
      {/* `families` undefined: this page does not read the variant's checks (the thesis page); they are on its run. */}
      {families !== undefined ? (
        <>
          <FamilyMarks name="Claim" family={families?.claim ?? null} reason={familiesReason} href={href} />
          <FamilyMarks name="Stress" family={families?.stress ?? null} reason={familiesReason} href={href} />
          <span className="inline-flex items-center gap-2" data-check-family="placebo">
            <span className="text-content-muted">Placebo</span>
            <MissingValue variant="label" reason={MISSING_REASON.notBuilt} subject="Placebo checks" />
          </span>
        </>
      ) : null}
    </span>
  )
}

/** The key to the marks, once, where the strip is read. */
export function CheckKey() {
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-content-muted" data-check-key="">
      {(['holds', 'unclear', 'does_not_hold', 'not_evaluated'] as const).map((s) => (
        <span key={s} className="inline-flex items-center gap-1.5"><StateMark state={s} />{CHECK_STATE_WORD[s]}</span>
      ))}
      <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-2.5 border-l-[1.5px] border-[var(--text-muted)]" />Threshold</span>
      <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-3 border-l-2 border-[var(--text)]" />Bar raised by trials</span>
      <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block w-4 border-t-[1.5px] border-[var(--text)]" />90% range</span>
    </p>
  )
}
