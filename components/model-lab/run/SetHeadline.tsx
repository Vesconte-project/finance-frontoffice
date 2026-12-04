import MissingValue from '@/components/ui/MissingValue'
import type { SetEstimate, SetResults, TestResults, Variant } from '@/lib/model-lab/contract'
import { reasonText, reasonWord } from '@/lib/model-lab/results'
import { percentText, stageCountsText } from '@/lib/model-lab/set-honesty'
import { formatMonthYearTick } from '@/lib/format-date'
import { Section } from '../ui'
import { formatUnit } from './Sure'

/*
 * A set's headline (R5 G3 and D6; finance-backend #173 `set_results`): the base variant,
 * declared before any result, and the picked-forward line, what "always pick the best so
 * far" earned using only the past, each with its 90% range on one return scale. The best
 * variant is never the headline. Same figures at every depth; no verdict words.
 */

type Scale = readonly [number, number]
const at = ([lo, hi]: Scale, x: number) => ((x - lo) / (hi - lo)) * 100

function scaleOf(values: readonly number[]): Scale {
  const lo = Math.min(0, ...values)
  const hi = Math.max(0, ...values)
  const pad = (hi - lo || 1) * 0.08
  return [lo - pad, hi + pad]
}

/** Why the set's numbers are not here: the block's reason, or the part's own. */
function setWhy(results: TestResults, part?: 'pickedForward' | 'overfitProbability' | 'jointBar'): string {
  const set = results.setResults
  if (!set) return results.unavailable.setResults ?? 'envelope_not_served'
  return (part && set.unavailable[part]) || Object.values(set.unavailable)[0] || 'not_reported'
}

export default function SetHeadline({ results }: { results: TestResults }) {
  const set = results.setResults ?? null
  const baseId = set?.baseVariantId ?? 'v001'
  const base = results.variants.find((v) => v.id === baseId) ?? null
  const picked = set?.pickedForward ?? null
  const stages = results.stageCounts ?? null
  const baseRange = base?.intervals?.netReturn.interval90 ?? null
  const rows: { key: string; name: string; id: string | null; e: SetEstimate | null; why: string }[] = [
    { key: 'base', name: 'Base', id: baseId, e: base && base.netReturn !== null ? { point: base.netReturn, interval90: baseRange } : null, why: base?.unavailable.netReturn ?? 'base_variant_failed' },
    { key: 'picked', name: 'Picked forward', id: null, e: picked ? picked.netReturn : null, why: setWhy(results, 'pickedForward') },
  ]
  const values = rows.flatMap((r) => (r.e?.point == null ? [] : [r.e.point, ...(r.e.interval90 ?? [])]))
  const scale = scaleOf(values)

  return (
    <Section title="Headline" aside={stages ? <span className="font-mono tabular-nums text-content-primary" data-stage-counts="">{stageCountsText(stages)}</span> : undefined}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" data-set-headline="">
        <figure className="space-y-2" aria-label="Return after costs, base and picked forward">
          <p className="text-caption text-content-muted">Return after costs · 90% range</p>
          <ol className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {rows.map((r) => (
              <li key={r.key} className="grid grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_auto] items-center gap-x-3 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto]" data-headline-row={r.key}>
                <span className="flex min-h-9 items-center gap-1.5 text-body-sm text-content-primary">
                  {r.name}
                  {r.id ? <span className="font-mono text-[11px] text-content-muted">{r.id}</span> : null}
                </span>
                {r.e?.point != null ? (
                  <>
                    <Track scale={scale} e={r.e} heavy={r.key === 'picked'} />
                    <span className="text-right font-mono text-caption tabular-nums text-content-primary" data-headline-value={r.key}>
                      {formatUnit(r.e.point, 'pct')}
                      {r.e.interval90 ? <span className="text-content-muted"> ({formatUnit(r.e.interval90[0], 'pct')} to {formatUnit(r.e.interval90[1], 'pct')})</span> : null}
                    </span>
                  </>
                ) : (
                  <span className="col-span-2"><MissingValue variant="label" reason={reasonWord(r.why)} detail={reasonText(r.why)} subject={r.name} /></span>
                )}
              </li>
            ))}
          </ol>
          {picked ? (
            <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-content-muted" data-picked-facts="">
              <span><span className="font-mono tabular-nums text-content-primary">{picked.switches}</span> {picked.switches === 1 ? 'switch' : 'switches'}, not charged</span>
              {picked.sharpe.point !== null ? (
                <span>Sharpe <span className="font-mono tabular-nums text-content-primary">{formatUnit(picked.sharpe.point, 'ratio')}</span>{picked.sharpe.interval90 ? <span className="font-mono tabular-nums"> ({formatUnit(picked.sharpe.interval90[0], 'ratio')} to {formatUnit(picked.sharpe.interval90[1], 'ratio')})</span> : null}</span>
              ) : null}
            </figcaption>
          ) : null}
        </figure>
        <PickedLine results={results} set={set} base={base} />
      </div>
      <BestFacts results={results} />
    </Section>
  )
}

function Track({ scale, e, heavy }: { scale: Scale; e: SetEstimate; heavy: boolean }) {
  if (e.point === null) return null
  return (
    <span className="relative block h-9" aria-hidden="true" data-headline-track="">
      <span className="absolute inset-y-1 border-l border-dotted border-[var(--text-muted)]" style={{ left: `${at(scale, 0)}%` }} />
      {e.interval90 ? (
        <i className="absolute top-1/2 block h-2.5 -translate-y-1/2 border-x-[1.5px] border-[var(--text)]" style={{ left: `${at(scale, e.interval90[0])}%`, width: `${at(scale, e.interval90[1]) - at(scale, e.interval90[0])}%` }} data-headline-band="">
          <span className={heavy ? 'absolute inset-x-0 top-1/2 block h-[3px] -translate-y-1/2 bg-[var(--text)]' : 'absolute inset-x-0 top-1/2 block h-[1.5px] -translate-y-1/2 bg-[var(--text-muted)]'} />
        </i>
      ) : null}
      <i className={heavy ? 'absolute top-1/2 block h-3 w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[var(--text)]' : 'absolute top-1/2 block h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text)]'} style={{ left: `${at(scale, e.point)}%` }} />
    </span>
  )
}

const W = 360
const H = 150
const PAD = { l: 8, r: 44, t: 10, b: 30 }

/** The picked-forward equity against the base's, with a tick where the pick switched. */
function PickedLine({ results, set, base }: { results: TestResults; set: SetResults | null; base: Variant | null }) {
  const picked = set?.pickedForward ?? null
  const dates = base?.dates ?? results.dates ?? null
  if (!picked?.series || !dates || picked.series.length < 2) {
    return (
      <div className="flex min-h-36 items-center justify-center rounded-sm border border-dashed border-[var(--line-strong)] p-4">
        <MissingValue variant="label" reason={reasonWord(setWhy(results, 'pickedForward'))} detail={reasonText(setWhy(results, 'pickedForward'))} subject="Picked-forward line" />
      </div>
    )
  }
  // The set's own dates: the line runs on the last days the variants share.
  const days = dates.slice(-picked.series.length)
  const baseLine = base?.series ? base.series.slice(-picked.series.length) : null
  const all = [...picked.series, ...(baseLine ?? [])]
  const lo = Math.min(...all)
  const hi = Math.max(...all)
  const pad = (hi - lo || 0.1) * 0.08
  const n = picked.series.length
  const x = (i: number) => PAD.l + (i / (n - 1)) * (W - PAD.l - PAD.r)
  const y = (v: number) => PAD.t + (1 - (v - (lo - pad)) / (hi - lo + 2 * pad)) * (H - PAD.t - PAD.b)
  const path = (line: readonly number[]) => line.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')
  const switches = picked.picks.map((p) => ({ ...p, i: days.findIndex((d) => d.slice(0, 10) >= p.fromDate) })).filter((p) => p.i > 0)
  const end = picked.series[n - 1]
  const baseEnd = baseLine ? baseLine[baseLine.length - 1] : null
  const label = `Picked-forward equity from ${days[0].slice(0, 10)} to ${days[n - 1].slice(0, 10)}, ending at ${end.toFixed(2)}${baseEnd !== null ? `; base ends at ${baseEnd.toFixed(2)}` : ''}; ${picked.switches} switches.`

  return (
    <figure className="min-w-0 space-y-1.5" data-picked-line="">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={label}>
        <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} stroke="var(--line)" strokeWidth={1} />
        {lo - pad < 1 && hi + pad > 1 ? <line x1={PAD.l} x2={W - PAD.r} y1={y(1)} y2={y(1)} stroke="var(--text-muted)" strokeDasharray="1 3" strokeWidth={1} /> : null}
        {baseLine ? <path d={path(baseLine)} fill="none" stroke="var(--text-muted)" strokeWidth={1.25} strokeDasharray="4 3" data-base-line="" /> : null}
        <path d={path(picked.series)} fill="none" stroke="var(--text)" strokeWidth={2} data-forward-line="" />
        {switches.map((s) => (
          <line key={`${s.fromDate}-${s.variantId}`} x1={x(s.i)} x2={x(s.i)} y1={H - PAD.b - 6} y2={H - PAD.b} stroke="var(--text)" strokeWidth={1.5} data-switch="">
            <title>{`${s.fromDate}: ${s.variantId}`}</title>
          </line>
        ))}
        <text x={W - PAD.r + 4} y={y(end) + 3} fontSize={10} fill="var(--text)" fontFamily="var(--font-mono)">{`×${end.toFixed(2)}`}</text>
        {baseEnd !== null && Math.abs(y(baseEnd) - y(end)) > 11 ? <text x={W - PAD.r + 4} y={y(baseEnd) + 3} fontSize={10} fill="var(--text-muted)" fontFamily="var(--font-mono)">{`×${baseEnd.toFixed(2)}`}</text> : null}
        <text x={PAD.l} y={H - PAD.b + 16} fontSize={10} fill="var(--text-muted)" fontFamily="var(--font-mono)">{formatMonthYearTick(days[0])}</text>
        <text x={W - PAD.r} y={H - PAD.b + 16} textAnchor="end" fontSize={10} fill="var(--text-muted)" fontFamily="var(--font-mono)">{formatMonthYearTick(days[n - 1])}</text>
      </svg>
      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-content-muted">
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="block w-5 border-t-2 border-[var(--text)]" />Picked forward</span>
        {baseLine ? <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="block w-5 border-t border-dashed border-[var(--text-muted)]" />Base</span> : null}
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="block h-2 border-l-[1.5px] border-[var(--text)]" />Switch</span>
      </figcaption>
    </figure>
  )
}

/** The best variant against the joint bar, and how often the best fails out of sample. Never the headline. */
function BestFacts({ results }: { results: TestResults }) {
  const set = results.setResults ?? null
  if (!set) return null
  const bar = set.jointBar
  const p = set.overfitProbability
  return (
    <dl className="mt-5 flex flex-wrap gap-x-10 gap-y-3 border-t border-[var(--line)] pt-4" data-best-facts="">
      <div>
        <dt className="text-caption text-content-muted">Distinct results</dt>
        <dd className="font-mono text-[13px] tabular-nums text-content-primary" data-distinct-results="">{set.distinctResults} of {results.variants.length}</dd>
      </div>
      <div>
        <dt className="text-caption text-content-muted">Best variant, Sharpe</dt>
        <dd className="font-mono text-[13px] tabular-nums text-content-primary" data-joint-bar="">
          {bar ? <>{bar.bestVariantId} · {formatUnit(bar.bestSharpe, 'ratio')} <span className="text-content-muted">· joint bar {formatUnit(bar.barSharpe, 'ratio')}</span></> : <MissingValue variant="label" reason={reasonWord(setWhy(results, 'jointBar'))} detail={reasonText(setWhy(results, 'jointBar'))} subject="Joint bar" />}
        </dd>
      </div>
      <div>
        <dt className="text-caption text-content-muted">Best fails out of sample</dt>
        <dd className="font-mono text-[13px] tabular-nums text-content-primary" data-overfit="">
          {p ? percentText(p.probability) : <MissingValue variant="label" reason={reasonWord(setWhy(results, 'overfitProbability'))} detail={reasonText(setWhy(results, 'overfitProbability'))} subject="Chance the best fails" />}
        </dd>
      </div>
    </dl>
  )
}
