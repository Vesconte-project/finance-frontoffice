import { Fragment } from 'react'
import { Term } from '../Glossary'
import { Legend } from './charts'
import MissingValue from '@/components/ui/MissingValue'
import type { AuditMetric, AuditTest, DetailImportance, DetailRowFilter, DetailTiming, LeakageAudit } from '@/lib/model-lab/contract'
import { reasonText, reasonWord } from '@/lib/model-lab/results'
import {
  ON_TRACK,
  STOP_WORDS,
  atWords,
  auditRan,
  auditReasonWords,
  auditScales,
  auditTestWords,
  auditGroup,
  AUDIT_GROUP_WORDS,
  scaleKey,
  decisionWords,
  executionWords,
  filterReasonWords,
  filterWords,
  inputRanges,
  knownSource,
  lastSession,
  metricChance,
  metricWords,
  sourceWords,
  timingGroups,
  trackPlaces,
  type StopName,
} from '@/lib/model-lab/why-data'
import { MISSING_REASON } from '@/lib/missing-value'

/*
 * Blocks 5 (Why) and 7 (Data) of the run page, from the Phase 4 members of the variant
 * detail (finance-backend #149 timing and rows by filter, #152 leakage audit) and the
 * per-fold importance of bundle v2. Ink shapes only: no green, no red, nothing that reads
 * as a pass or a fail. The leakage audit is data, not checks: it carries no state until
 * each test has a fixed threshold, and says so.
 */

const n = (x: number) => x.toLocaleString('en-US')
const fixed = (x: number, digits = 3) => x.toFixed(digits)

/* ---------- A2: inputs, one dot-and-range across folds ---------- */

const DOT = <i aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--text)]" />
const FOLD_DOT = <i aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full border border-[var(--text-muted)]" />
const RANGE = <span aria-hidden="true" className="inline-block h-px w-3 bg-[var(--text-muted)]" />

/** Each input's weight in every fold on one track from zero: the median as a disc, the range as a line, the folds as small rings. */
export function InputRanges({ rows, all }: { rows: readonly DetailImportance[]; all: boolean }) {
  const { inputs, folds, signed, sources } = inputRanges(rows)
  const shown = all ? inputs : inputs.slice(0, 8)
  const lo = Math.min(0, ...inputs.map((i) => i.min))
  const hi = Math.max(0.0001, ...inputs.map((i) => i.max))
  const at = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`
  const known = sources.every(knownSource)
  return (
    <figure data-input-ranges="">
      <p className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-content-muted">
        <span className="font-mono tabular-nums text-content-primary" data-input-count="">{shown.length < inputs.length ? `${shown.length} of ${inputs.length} inputs` : `${inputs.length} inputs`}</span>
        <span>· {folds} {folds === 1 ? 'fold' : 'folds'} · weight by {sources.map(sourceWords).join(', ')}</span>
        {signed ? null : (
          <span className="inline-flex items-center gap-1.5" data-sign-missing="">
            · sign{' '}
            {known ? (
              <MissingValue variant="label" reason={MISSING_REASON.notReported} detail="These weights are sizes: they carry no direction." subject="Sign of effect" />
            ) : (
              <MissingValue variant="label" reason={MISSING_REASON.notKnown} detail="This page does not know whether these weights carry a direction." subject="Sign of effect" />
            )}
          </span>
        )}
      </p>
      <ul className="space-y-2">
        {shown.map((input) => (
          <li key={input.feature} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_8.5rem]" data-input={input.feature}>
            <span className="truncate font-mono text-caption text-content-primary" title={input.feature}>{input.feature}</span>
            <span
              className="relative col-span-2 row-start-2 block h-4 border-b border-[var(--line-strong)] sm:col-span-1 sm:row-start-auto"
              role="img"
              aria-label={`${input.feature}: ${input.values.map((v) => fixed(v)).join(', ')} across ${input.values.length} folds${input.sign ? `, sign ${input.sign === '±' ? 'flips' : input.sign === '+' ? 'positive' : 'negative'}` : ''}`}
            >
              {lo < 0 ? <i aria-hidden="true" className="absolute -top-0.5 bottom-0 border-l border-dashed border-[var(--text-muted)]" style={{ left: at(0) }} /> : null}
              <i aria-hidden="true" className="absolute top-1/2 block h-px bg-[var(--text-muted)]" style={{ left: at(input.min), width: `${((input.max - input.min) / (hi - lo)) * 100}%` }} />
              {input.values.map((v, k) => <i key={k} aria-hidden="true" className="absolute top-1/2 block h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[var(--text-muted)] bg-[var(--surface)]" style={{ left: at(v) }} />)}
              <i aria-hidden="true" className="absolute top-1/2 block h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text)]" style={{ left: at(input.median) }} data-median="" />
            </span>
            <span className="col-start-2 row-start-1 flex items-center justify-end gap-2 text-right font-mono text-caption tabular-nums text-content-muted sm:col-start-auto sm:row-start-auto">
              <span>{fixed(input.min, 2)} to {fixed(input.max, 2)}</span>
              {input.sign ? <span className="w-4 text-center text-content-primary" data-sign={input.sign}>{input.sign}</span> : null}
            </span>
            {input.lostSignIn > 0 ? <span className="col-span-2 text-caption sm:col-span-1 sm:col-start-2 text-content-muted">Sign changed in the last {input.lostSignIn === 1 ? 'fold' : `${input.lostSignIn} folds`}</span> : null}
          </li>
        ))}
      </ul>
      <div aria-hidden="true" className="mt-1 grid grid-cols-1 gap-x-3 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_8.5rem]" data-input-axis="">
        <span className="hidden sm:block" />
        <span className="relative block h-4 font-mono text-[11px] text-content-muted">
          <span className={lo < 0 ? 'absolute -translate-x-1/2' : 'absolute left-0'} style={lo < 0 ? { left: at(0) } : undefined} data-input-zero="">0</span>
          {lo < 0 ? <span className="absolute left-0">{fixed(lo, 2)}</span> : null}
          <span className="absolute right-0">{fixed(hi, 2)}</span>
        </span>
      </div>
      <Legend items={[[DOT, 'Median across folds'], [RANGE, 'Lowest to highest'], [FOLD_DOT, 'One fold'], ...(signed ? ([[<span key="s" aria-hidden="true" className="font-mono">±</span>, 'sign flips across folds']] as const) : [])]} />
    </figure>
  )
}

/* ---------- The tests that tried to break it ---------- */

/** "Not judged yet": neutral, solid hairline, never the dashed ring of a check that was not evaluated. */
export function NotJudged() {
  return (
    <span className="inline-flex items-center rounded-full border border-[var(--line-strong)] px-2 text-caption text-content-muted" data-not-judged="">
      <Term term="Not judged yet">Not judged yet</Term>
    </span>
  )
}

function AuditStrip({ t, scale }: { t: AuditTest; scale: { lo: number; hi: number } }) {
  const at = (v: number) => `${Math.max(0, Math.min(100, ((v - scale.lo) / (scale.hi - scale.lo)) * 100))}%`
  const q = t.null?.quantiles ?? null
  const label = [
    t.observed !== null ? `observed ${fixed(t.observed)}` : null,
    t.baseline !== null ? `as run ${fixed(t.baseline)}` : null,
    t.chance !== null ? `chance ${fixed(t.chance, 2)}` : null,
    q ? `middle 90% of the null from ${fixed(q.q05)} to ${fixed(q.q95)}` : null,
    t.null?.draws ? `${t.null.draws.length} draws` : null,
  ].filter(Boolean).join(', ')
  return (
    <span className="relative block h-6" role="img" aria-label={`${auditTestWords(t)}: ${label}`} data-audit-strip="">
      <span aria-hidden="true" className="absolute inset-x-0 top-1/2 border-t border-[var(--line-strong)]" />
      {q ? <i aria-hidden="true" className="absolute top-[30%] block h-[40%] rounded-[1px] border border-[var(--text-muted)]" style={{ left: at(q.q05), width: `calc(${at(q.q95)} - ${at(q.q05)})` }} data-null-band="" /> : null}
      {t.null?.draws?.map((d, k) => <i key={k} aria-hidden="true" className="absolute top-1/2 block h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text-muted)] opacity-60" style={{ left: at(d) }} />)}
      {t.chance !== null ? <i aria-hidden="true" className="absolute inset-y-0 border-l border-dashed border-[var(--text-muted)]" style={{ left: at(t.chance) }} data-chance="" /> : null}
      {t.baseline !== null ? <i aria-hidden="true" className="absolute top-1/2 block h-3 w-0 -translate-y-1/2 border-l-2 border-[var(--text)]" style={{ left: at(t.baseline) }} data-baseline="" /> : null}
      {t.observed !== null ? <i aria-hidden="true" className="absolute top-1/2 block h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--text)] bg-[var(--surface)]" style={{ left: at(t.observed) }} data-observed="" /> : null}
    </span>
  )
}

function AuditFacts({ t }: { t: AuditTest }) {
  const facts: string[] = []
  if (t.nRows !== null) facts.push(`${n(t.nRows)} rows`)
  if (t.nFolds !== null) facts.push(`${t.nFolds} ${t.nFolds === 1 ? 'fold' : 'folds'}`)
  if (t.nDraws !== null) facts.push(`${n(t.nDraws)} draws`)
  if (t.seed !== null) facts.push(`seed ${t.seed}`)
  if (t.null) facts.push(`null ${fixed(t.null.mean)}${t.null.std !== null ? ` ± ${fixed(t.null.std)}` : ''}`)
  if (t.null?.quantiles) facts.push(`1% to 99%: ${fixed(t.null.quantiles.q01)} to ${fixed(t.null.quantiles.q99)}`)
  return facts.length ? (
    <span className="block font-mono text-[11px] leading-snug text-content-muted" data-audit-facts="">
      {facts.map((fact, k) => (
        <Fragment key={fact}>
          {k ? ' ' : ''}
          <span className="whitespace-nowrap" data-audit-fact="">{k ? '· ' : ''}{fact}</span>
        </Fragment>
      ))}
    </span>
  ) : null
}

/** The values a row reports, in its own words: observed, how often the null did as well, the share of skill kept. */
function AuditValues({ t }: { t: AuditTest }) {
  return (
    <span className="flex flex-wrap justify-end gap-x-3 text-right font-mono text-caption tabular-nums">
      {t.observed !== null ? <span className="text-content-primary">{fixed(t.observed)}</span> : <MissingValue reason={MISSING_REASON.notRecorded} subject="Observed" />}
      {t.pValue !== null ? <span className="text-content-muted">p {t.pValue < 0.001 ? '< 0.001' : fixed(t.pValue)}</span> : null}
      {t.test === 'input_delay' ? (
        t.skillRetained !== null ? (
          <span className="text-content-muted" data-skill-kept="">keeps {Math.round(t.skillRetained * 100)}%</span>
        ) : (
          <MissingValue reason={reasonWord(t.unavailable.skillRetained ?? 'not_recorded')} detail={t.unavailable.skillRetained === 'no_skill_to_retain' ? 'The run had no edge over chance to keep.' : reasonText(t.unavailable.skillRetained)} subject="Skill kept" />
        )
      ) : null}
    </span>
  )
}

/** The group's scale under its strips: both ends and chance, as numbers. */
function AuditAxis({ rows, scales }: { rows: readonly AuditTest[]; scales: Map<string, { lo: number; hi: number }> }) {
  const first = rows.find((t) => t.metric && scales.has(scaleKey(t)))
  if (!first) return null
  const scale = scales.get(scaleKey(first))!
  const at = (v: number) => `${((v - scale.lo) / (scale.hi - scale.lo)) * 100}%`
  // Chance is named only where it does not collide with an end.
  const clear = (v: number) => (v - scale.lo) / (scale.hi - scale.lo) > 0.12 && (scale.hi - v) / (scale.hi - scale.lo) > 0.12
  // Chance as the row serves it, else where the score puts it by definition (a planted input's row serves none).
  const chance = first.chance ?? metricChance(first.metric!)
  const ticks = [scale.lo, ...(clear(chance) ? [chance] : []), scale.hi]
  return (
    <div aria-hidden="true" className="grid grid-cols-1 gap-x-4 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_10rem]" data-audit-axis="">
      <span className="hidden sm:block" />
      <span className="relative block h-4 font-mono text-[11px] text-content-muted">
        {ticks.map((v, k) => (
          <span key={k} className={k === 0 ? 'absolute left-0' : k === ticks.length - 1 ? 'absolute right-0' : 'absolute -translate-x-1/2'} style={k === 0 || k === ticks.length - 1 ? undefined : { left: at(v) }}>{v.toFixed(2)}</span>
        ))}
      </span>
    </div>
  )
}

/** A group's rows cut where the score changes (a planted input is scored by rank correlation): each run gets its own axis. */
function scaleRuns(rows: readonly AuditTest[]): AuditTest[][] {
  const runs: AuditTest[][] = []
  let key: string | null = null
  for (const t of rows) {
    const k: string | null = t.metric ? scaleKey(t) : key
    if (!runs.length || (k !== null && key !== null && k !== key)) runs.push([])
    runs[runs.length - 1].push(t)
    if (k !== null) key = k
  }
  return runs
}

/**
 * Each test that tried to break the result, on one scale per score: the null spread as
 * dots with its middle 90% boxed, chance as a dashed tick, the score as run as a bar and
 * the score under the test as a ring. Counts and figures only; no state until B2.5.
 */
export function AuditRows({ audit, depth }: { audit: LeakageAudit; depth: 'guided' | 'advanced' | 'lab' }) {
  const scales = auditScales(audit.tests)
  const metrics = [...new Set(audit.tests.map((t) => t.metric).filter((m): m is AuditMetric => m !== null))]
  const groups = (['null', 'inputs'] as const).map((g) => [g, audit.tests.filter((t) => auditGroup(t) === g)] as const).filter(([, rows]) => rows.length)
  return (
    <figure data-leakage-audit="">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption" data-audit-counts="">
        <span className="font-mono tabular-nums text-content-primary">{audit.counts.tests} {audit.counts.tests === 1 ? 'test' : 'tests'} · {audit.counts.evaluated} ran{audit.counts.notAvailable ? ` · ${audit.counts.notAvailable} did not run` : ''}</span>
        <NotJudged />
      </p>
      {depth === 'guided' ? null : (
        <>
          {groups.map(([group, rows]) => (
            <div key={group} className="mt-4" data-audit-group={group}>
              <p className="text-caption text-content-secondary">{AUDIT_GROUP_WORDS[group]}</p>
              {scaleRuns(rows).map((run, r) => (
                <div key={r} data-audit-scale={run.find((t) => t.metric)?.metric ?? ''}>
                  <ul className="mt-1 divide-y divide-[var(--line-soft,var(--line))]">
                    {run.map((t, k) => {
                      const scale = t.metric ? scales.get(scaleKey(t)) : undefined
                      const ran = auditRan(t)
                      return (
                        <li key={`${t.test}:${t.shiftDays ?? ''}:${k}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-2 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_10rem]" data-audit-test={t.test}>
                          <span className="min-w-0 text-body-sm text-content-primary">{auditTestWords(t)}</span>
                          {ran && scale ? (
                            <>
                              <span className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto"><AuditStrip t={t} scale={scale} /></span>
                              <span className="col-start-2 row-start-1 sm:col-start-auto sm:row-start-auto"><AuditValues t={t} /></span>
                              {depth === 'lab' ? <span className="col-span-2 sm:col-span-2 sm:col-start-2"><AuditFacts t={t} /></span> : null}
                            </>
                          ) : (
                            <span className="col-start-2 justify-self-end sm:col-span-2 sm:col-start-auto sm:justify-self-start">
                              <MissingValue variant="label" reason={ran ? MISSING_REASON.notRecorded : auditReasonWords(t.reason)} subject={auditTestWords(t)} />
                            </span>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                  <AuditAxis rows={run} scales={scales} />
                </div>
              ))}
            </div>
          ))}
          <Legend
            items={[
              [<i key="o" aria-hidden="true" className="inline-block h-3 w-3 rounded-full border-2 border-[var(--text)]" />, 'Score under the test'],
              [<i key="b" aria-hidden="true" className="inline-block h-3 border-l-2 border-[var(--text)]" />, 'Score as run'],
              [<i key="d" aria-hidden="true" className="inline-block h-1 w-1 rounded-full bg-[var(--text-muted)]" />, 'One shuffled draw'],
              [<i key="q" aria-hidden="true" className="inline-block h-2.5 w-3 rounded-[1px] border border-[var(--text-muted)]" />, 'Middle 90% of draws'],
              [<span key="c" aria-hidden="true" className="inline-block h-3 border-l border-dashed border-[var(--text-muted)]" />, metrics.map((m) => `${metricWords(m)}${m === 'roc_auc' ? ', 0.5 is chance' : m === 'spearman' ? ', 0 is chance' : ''}`).join(' · ') || 'Chance'],
            ]}
          />
        </>
      )}
    </figure>
  )
}

/* ---------- Q2: rows dropped by each filter ---------- */

/** Each filter as a bar on one scale: rows kept in ink, rows dropped as an outline beside them, the count and why in words. */
export function RowFilters({ rows }: { rows: readonly DetailRowFilter[] }) {
  if (!rows.length) return <p className="text-caption text-content-muted">No filter was recorded.</p>
  const top = Math.max(1, ...rows.map((r) => r.rowsIn ?? r.rowsOut ?? 0))
  return (
    <figure data-row-filters="">
      <ul className="space-y-3">
        {rows.map((r) => {
          const ok = r.unavailable === null && r.rowsIn !== null && r.rowsOut !== null && r.dropped !== null
          return (
            <li key={r.filter} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_12rem]" data-row-filter={r.filter}>
              <span className="text-caption text-content-primary">{filterWords(r)}</span>
              {ok ? (
                <>
                  <span aria-hidden="true" className="col-span-2 row-start-2 flex h-2.5 overflow-hidden rounded-[1px] bg-[var(--surface-soft)] sm:col-span-1 sm:row-start-auto">
                    <i className="block h-full bg-[var(--text)]" style={{ width: `${(r.rowsOut! / top) * 100}%` }} />
                    {r.dropped ? <i className="block h-full border border-[var(--text-muted)]" style={{ width: `${(r.dropped / top) * 100}%`, minWidth: '2px' }} /> : null}
                  </span>
                  <span className="col-start-2 row-start-1 text-right font-mono text-caption tabular-nums text-content-primary sm:col-start-auto sm:row-start-auto">
                    {n(r.rowsOut!)} <span className="text-content-muted">of {n(r.rowsIn!)}</span>
                  </span>
                  <span className="col-span-2 text-caption text-content-muted sm:col-span-2 sm:col-start-2">
                    {r.dropped ? <><span className="font-mono tabular-nums text-content-primary">{n(r.dropped)}</span> dropped: {filterReasonWords(r)}</> : 'None dropped'}
                  </span>
                </>
              ) : (
                <span className="col-start-2 justify-self-end sm:col-span-2 sm:justify-self-start">
                  <MissingValue variant="label" reason={reasonWord(r.unavailable ?? 'not_recorded')} detail={reasonText(r.unavailable ?? 'not_recorded')} subject={filterWords(r)} />
                </span>
              )}
            </li>
          )
        })}
      </ul>
      <Legend
        items={[
          [<span key="k" aria-hidden="true" className="inline-block h-2 w-3 rounded-[1px] bg-[var(--text)]" />, 'Rows kept'],
          [<span key="d" aria-hidden="true" className="inline-block h-2.5 w-3 rounded-[1px] border border-[var(--text-muted)]" />, 'Rows dropped'],
        ]}
      />
    </figure>
  )
}

/* ---------- L1: measured → published → used → traded ---------- */

function StopMark({ stop }: { stop: StopName }) {
  if (stop === 'measured') return <i aria-hidden="true" className="block h-2.5 w-2.5 rounded-full border-[1.5px] border-[var(--text)] bg-[var(--surface)]" />
  if (stop === 'used') return <i aria-hidden="true" className="block h-2.5 w-2.5 rounded-full bg-[var(--text)]" />
  if (stop === 'traded') return <i aria-hidden="true" className="block h-2.5 w-2.5 rotate-45 bg-[var(--text)]" />
  return <i aria-hidden="true" className="block h-2.5 w-2.5 rounded-full border-[1.5px] border-dashed border-[var(--text-muted)]" />
}

/**
 * One row per group of inputs that share their four moments, on one axis of sessions
 * counted from the measured row (0). Published is never placed on the axis while it is
 * not recorded: its dashed mark and reason sit in its own column (FV-19).
 */
export function TimingLines({ timing }: { timing: DetailTiming }) {
  const groups = timingGroups(timing.inputs ?? [])
  const last = lastSession(groups)
  const span = last + 1
  const words = (g: (typeof groups)[number]) =>
    ON_TRACK.map((s) => (g.stops[s] ? `${STOP_WORDS[s].toLowerCase()} session ${g.stops[s]!.session} ${atWords(g.stops[s]!.at)}` : `${STOP_WORDS[s].toLowerCase()} ${reasonWord(g.missing[s]).toLowerCase()}`)).join(', ')
  return (
    <figure data-timing-lines="">
      <div aria-hidden="true" className="mb-1 grid grid-cols-[minmax(0,1fr)_6.5rem] gap-x-3 text-caption text-content-muted sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_6.5rem]">
        <span className="hidden sm:block">Inputs</span>
        <span className="relative block h-4">
          {Array.from({ length: span }, (_, k) => (
            <span key={k} className="absolute top-0 -translate-x-1/2 font-mono text-[11px]" style={{ left: `${((k + 0.5) / span) * 100}%` }}>{k === 0 ? 'Session 0' : `+${k}`}</span>
          ))}
        </span>
        <span>Published</span>
      </div>
      <ul className="space-y-2">
        {groups.map((g, k) => {
          const places = trackPlaces(g.stops)
          const placed = ON_TRACK.filter((s) => places[s] !== undefined)
          const xs = placed.map((s) => (places[s]! / span) * 100)
          return (
            <li key={k} className="grid grid-cols-[minmax(0,1fr)_6.5rem] items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_6.5rem]" data-timing-group={g.role}>
              <span className="col-span-2 min-w-0 text-caption sm:col-span-1">
                <span className="block truncate font-mono text-content-primary" title={g.names.join(', ')}>{g.names.slice(0, 2).join(', ')}{g.names.length > 2 ? ` +${g.names.length - 2}` : ''}</span>
                <span className="block text-content-muted">{g.names.length} {g.names.length === 1 ? 'input' : 'inputs'}{g.role === 'context' ? ' · market context' : ''}</span>
              </span>
              <span className="relative block h-5" role="img" aria-label={`${g.names.join(', ')}: ${words(g)}`}>
                {Array.from({ length: span + 1 }, (_, s) => <i key={s} aria-hidden="true" className="absolute inset-y-0 border-l border-[var(--line)]" style={{ left: `${(s / span) * 100}%` }} />)}
                {xs.length > 1 ? <i aria-hidden="true" className="absolute top-1/2 block h-px bg-[var(--text-muted)]" style={{ left: `${Math.min(...xs)}%`, width: `${Math.max(...xs) - Math.min(...xs)}%` }} /> : null}
                {placed.map((s, j) => (
                  <span key={s} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: `${xs[j]}%` }} data-stop={s} data-place={places[s]}>
                    <StopMark stop={s} />
                  </span>
                ))}
              </span>
              <span className="min-w-0">
                {g.stops.published ? (
                  <span className="font-mono text-caption text-content-primary">+{g.stops.published.session}</span>
                ) : (
                  <MissingValue variant="label" reason={reasonWord(g.missing.published)} detail={reasonText(g.missing.published)} subject="Published" />
                )}
              </span>
            </li>
          )
        })}
      </ul>
      <Legend
        items={[
          [<StopMark key="m" stop="measured" />, 'Measured: the row’s close, by convention'],
          [<StopMark key="p" stop="published" />, 'Published'],
          [<StopMark key="u" stop="used" />, 'Used, at the decision'],
          [<StopMark key="t" stop="traded" />, 'Traded'],
        ]}
      />
      <p className="mt-1 text-caption text-content-muted">Inside a session, marks show the order, not the hour.</p>
    </figure>
  )
}

function Fact({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-caption text-content-muted">{label}</dt>
      <dd className="text-body-sm text-content-primary">{children}</dd>
    </div>
  )
}

const sessions = (x: number) => `${x} ${x === 1 ? 'session' : 'sessions'}`
const yesNo = (x: boolean) => (x ? 'Yes' : 'No')

/** The timing contract the variant ran under, every fact with its own missing mark. */
export function TimingContract({ timing }: { timing: DetailTiming }) {
  const facts: readonly (readonly [string, string, string | null])[] = [
    ['Inputs lag', 'featureLagSessions', timing.featureLagSessions === null ? null : sessions(timing.featureLagSessions)],
    ['Trades at', 'executionMode', timing.executionMode === null ? null : executionWords(timing.executionMode)],
    ['Signal to return', 'signalToReturnLagSessions', timing.signalToReturnLagSessions === null ? null : sessions(timing.signalToReturnLagSessions)],
    ['Outcome horizon', 'labelHorizonSessions', timing.labelHorizonSessions === null ? null : sessions(timing.labelHorizonSessions)],
    ['Decision time', 'decisionTimePolicy', timing.decisionTimePolicy === null ? null : decisionWords(timing.decisionTimePolicy)],
    ['Time zone', 'decisionTimezone', timing.decisionTimezone],
    ['Only inputs known in time', 'strictAvailability', timing.strictAvailability === null ? null : yesNo(timing.strictAvailability)],
    ['Refuses a row without a time', 'failClosedMissingTimestamp', timing.failClosedMissingTimestamp === null ? null : yesNo(timing.failClosedMissingTimestamp)],
  ]
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4" data-timing-contract="">
      {facts.map(([label, key, value]) => (
        <Fact key={key} label={label}>
          {value !== null ? <span className="font-mono text-[13px]">{value}</span> : <MissingValue variant="label" reason={reasonWord(timing.unavailable[key] ?? 'not_recorded')} detail={reasonText(timing.unavailable[key] ?? 'not_recorded')} subject={label} />}
        </Fact>
      ))}
    </dl>
  )
}

/** One line for a reader: how many inputs, the lag before use and when the trade happens, in words; a missing one keeps its mark. */
export function TimingSummary({ timing }: { timing: DetailTiming }) {
  const missing = (key: string, subject: string) => (
    <MissingValue variant="label" reason={reasonWord(timing.unavailable[key] ?? 'not_recorded')} detail={reasonText(timing.unavailable[key] ?? 'not_recorded')} subject={subject} />
  )
  const parts: readonly React.ReactNode[] = [
    timing.inputs ? `${timing.inputs.length} ${timing.inputs.length === 1 ? 'input' : 'inputs'}` : <>inputs {missing('inputs', 'Inputs')}</>,
    timing.featureLagSessions !== null ? `used ${sessions(timing.featureLagSessions)} after measured` : <>used after measured {missing('featureLagSessions', 'Inputs lag')}</>,
    timing.executionMode !== null ? `traded at the ${executionWords(timing.executionMode).toLowerCase()}` : <>traded at {missing('executionMode', 'Trades at')}</>,
  ]
  return (
    <p className="text-caption leading-7 text-content-muted" data-timing-summary="">
      {parts.map((part, k) => (
        <Fragment key={k}>
          {k ? ' · ' : ''}
          <span className="inline-flex items-center gap-1.5">{part}</span>
        </Fragment>
      ))}
    </p>
  )
}
