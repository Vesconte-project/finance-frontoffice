'use client'

import Link from 'next/link'
import { useState } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import SegmentedControl from '@/components/ui/SegmentedControl'
import type { ChanceLine, IntervalEstimate, ResultDimension, TestResults, Variant } from '@/lib/model-lab/contract'
import type { Depth } from '@/lib/model-lab/params'
import { labHref } from '@/lib/model-lab/ia'
import { keptVariantId, reasonText, reasonWord, setTrials } from '@/lib/model-lab/results'
import { cn } from '@/lib/utils'
import { Term } from '../Glossary'
import { Section } from '../ui'
import { formatUnit, type Unit } from './Sure'
import SetHeadline from './SetHeadline'
import { PICKED_AFTER_RESULTS } from '@/lib/model-lab/checks'
import { percentText, pickedAfterResults } from '@/lib/model-lab/set-honesty'

/*
 * The set view (frame §4.1 O1–O3 and S2, §4.3; plan F2.1): every variant of a sweep on
 * one scale with its 90% range, the count in words, the level the best of N reaches by
 * chance on the Sharpe strip, the kept variant ringed, and one small line chart per
 * varied setting. Rows keep the engine's setting order; sorting by a measure is an
 * explicit action that shows the trial count while it is on. Depth only adds the
 * Sharpe strip: the return figures read the same at every depth.
 */

type Measure = Readonly<{ key: 'netReturn' | 'sharpe'; name: string; term: string; unit: Unit }>
const RETURN: Measure = { key: 'netReturn', name: 'Return after costs', term: 'Return after costs', unit: 'pct' }
const SHARPE: Measure = { key: 'sharpe', name: 'Sharpe', term: 'Sharpe', unit: 'ratio' }

type Scale = readonly [number, number]

/** A scale holding every value and zero, with a little room at each end. */
function domain(values: readonly number[]): Scale {
  const lo = Math.min(0, ...values)
  const hi = Math.max(0, ...values)
  const pad = (hi - lo || 1) * 0.06
  return [lo - pad, hi + pad]
}
const pos = ([lo, hi]: Scale, x: number) => ((x - lo) / (hi - lo)) * 100

function estimateOf(v: Variant, m: Measure): IntervalEstimate | null {
  return v.intervals ? v.intervals[m.key] : null
}

/** The variant's settings as values only, in the dimensions' order ("Forest · 55% · 10 days"). */
function valuesLabel(dims: readonly ResultDimension[], v: Variant): string {
  return dims.map((d) => d.labels[d.values.findIndex((x) => x === v.values[d.id])] ?? String(v.values[d.id])).join(' · ')
}
function fullLabel(dims: readonly ResultDimension[], v: Variant): string {
  return dims.map((d) => `${d.label} ${d.labels[d.values.findIndex((x) => x === v.values[d.id])] ?? v.values[d.id]}`).join(', ')
}

export default function SetView({ results, depth }: { results: TestResults; depth: Depth }) {
  const [sorted, setSorted] = useState(false)
  const kept = keptVariantId(results)
  const trials = setTrials(results)
  const measures = depth === 'guided' ? [RETURN] : [RETURN, SHARPE]
  const count = trials.of === null ? `${trials.done} ${trials.done === 1 ? 'trial' : 'trials'}` : `${trials.done} of ${trials.of} trials`
  const rows = sorted
    ? [...results.variants].sort((a, b) => (b.netReturn ?? -Infinity) - (a.netReturn ?? -Infinity))
    : results.variants

  return (
    <div className="space-y-5" data-set-view="">
      <SetHeadline results={results} />
      <Section title="Every variant" aside={<span className="font-mono tabular-nums text-content-primary" data-trial-count="">{count}</span>}>
        <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-caption text-content-muted">
          <button
            type="button"
            aria-pressed={sorted}
            onClick={() => setSorted((s) => !s)}
            className="inline-flex min-h-8 cursor-pointer items-center rounded-sm border border-[var(--line)] px-2.5 text-label-sm text-content-primary hover:border-[var(--line-strong)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] aria-pressed:border-[var(--text)]"
            data-sort-toggle=""
          >
            {sorted ? 'Setting order' : 'Sort by return'}
          </button>
          {sorted ? (
            <span className="text-content-primary" data-sorted-note="">
              Sorted by return · <span className="font-mono tabular-nums">{count}</span>
            </span>
          ) : (
            <span>In setting order</span>
          )}
          {trials.of === null ? (
            <span className="inline-flex items-center gap-1.5">
              Set size <MissingValue variant="label" reason={reasonWord(results.unavailable.envelope ?? 'envelope_not_served')} detail={reasonText(results.unavailable.envelope ?? 'envelope_not_served')} subject="Set size" />
            </span>
          ) : null}
        </div>
        <Strips results={results} rows={rows} measures={measures} kept={kept} failed={trials.failed} failedIds={(results.failedVariants ?? []).map((f) => f.variantId)} />
      </Section>
      <Slices results={results} depth={depth} kept={kept} />
    </div>
  )
}

/* ---------- dot strips ---------- */

function Strips({ results, rows, measures, kept, failed, failedIds }: { results: TestResults; rows: readonly Variant[]; measures: readonly Measure[]; kept: string | null; failed: number; failedIds: readonly string[] }) {
  const dims = results.dimensions
  const chance = results.chanceLine ?? null
  const chanceWhy = results.unavailable.chanceLine ?? 'envelope_not_served'
  const scales = measures.map((m) => {
    const values = results.variants.flatMap((v) => {
      const point = v[m.key]
      const range = estimateOf(v, m)?.interval90 ?? null
      return point === null ? [] : [point, ...(range ?? [])]
    })
    const line = m.key === 'sharpe' ? chance?.thesis.expectedBestSharpe ?? null : null
    const jointBar = m.key === 'sharpe' ? results.setResults?.jointBar?.barSharpe ?? null : null
    return domain([...values, ...(line === null ? [] : [line]), ...(jointBar === null ? [] : [jointBar])])
  })
  const noRanges = results.variants.every((v) => !v.intervals)
  const bar = results.setResults?.jointBar ?? null
  const overfit = results.setResults?.overfitProbability ?? null
  const cols = measures.length === 1 ? 'grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)] sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]' : 'grid-cols-[minmax(0,6rem)_minmax(0,1fr)_minmax(0,1fr)] sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_minmax(0,1fr)]'

  return (
    <figure className="space-y-3" data-set-strip="">
      <div className={cn('grid items-end gap-x-3 sm:gap-x-5', cols)}>
        <span className="truncate text-caption text-content-muted" title={dims.map((d) => d.label).join(' · ')}>{dims.map((d) => d.label).join(' · ') || 'Variant'}</span>
        {measures.map((m) => (
          <span key={m.key} className="min-w-0 space-y-0.5 text-caption" data-strip-head={m.key}>
            <span className="block font-medium text-content-primary"><Term term={m.term}>{m.name}</Term></span>
            {m.key === 'sharpe' ? <ChanceHead chance={chance} why={chanceWhy} /> : null}
          </span>
        ))}
      </div>
      <ol className="divide-y divide-[var(--line)] border-y border-[var(--line)]" aria-label="Variants">
        {rows.map((v) => {
          const isKept = v.id === kept
          const after = pickedAfterResults(results.setResults, v.id)
          const isBest = bar !== null && bar.bestVariantId === v.id
          return (
            <li key={v.id} className={cn('grid items-center gap-x-3 sm:gap-x-5', cols)} data-strip-row={v.id} data-kept={isKept ? '' : undefined}>
              <Link
                href={labHref.variant(results.id, v.id)}
                className="flex min-h-8 min-w-0 items-center gap-1.5 text-caption text-content-primary hover:underline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                aria-label={`${v.id}: ${fullLabel(dims, v) || 'this run'}${isKept ? ', kept' : ''}${after ? `, ${PICKED_AFTER_RESULTS.toLowerCase()}` : ''}. ${measures.map((m) => rowWords(v, m)).join('. ')}${isBest ? `. ${bestWords(results)}` : ''}`}
              >
                <span aria-hidden="true" className="shrink-0 font-mono text-[11px] text-content-muted">{v.id}</span>
                <span aria-hidden="true" className="truncate">{valuesLabel(dims, v)}</span>
                {isKept ? <span aria-hidden="true" className="shrink-0 rounded-sm border border-[var(--text)] px-1 text-[11px] leading-4">Kept</span> : null}
                {after ? <span aria-hidden="true" className="hidden shrink-0 text-[11px] leading-4 text-content-muted sm:inline" data-picked-after-row="">{PICKED_AFTER_RESULTS}</span> : null}
              </Link>
              {measures.map((m, i) => (
                <DotCell key={m.key} v={v} m={m} scale={scales[i]} kept={isKept} chance={m.key === 'sharpe' ? chance?.thesis.expectedBestSharpe ?? null : null} bar={isBest && m.key === 'sharpe' ? bar.barSharpe : null} />
              ))}
              {isBest ? (
                <span aria-hidden="true" className="col-span-full pb-1.5 text-[11px] text-content-muted" data-best-row="">
                  Best · Sharpe <span className="font-mono tabular-nums text-content-primary">{formatUnit(bar.bestSharpe, 'ratio')}</span> · joint bar <span className="font-mono tabular-nums text-content-primary">{formatUnit(bar.barSharpe, 'ratio')}</span>
                  {overfit ? <> · fails out of sample <span className="font-mono tabular-nums text-content-primary">{percentText(overfit.probability)}</span></> : null}
                </span>
              ) : null}
            </li>
          )
        })}
        {Array.from({ length: failed }, (_, k) => (
          <li key={`failed-${k}`} className={cn('grid items-center gap-x-3 sm:gap-x-5', cols)} data-strip-row={failedIds[k] ?? ''} data-failed="">
            {/* B2.3 (finance-backend #158) names each failed variant; an older backend only counts them. */}
            <span className="flex min-h-8 items-center gap-2 text-caption text-content-muted">{failedIds[k] ? <span className="font-mono">{failedIds[k]}</span> : null}No result</span>
            {measures.map((m, i) => (
              <span key={m.key} className="relative block h-8" aria-hidden="true">
                <Rules scale={scales[i]} chance={m.key === 'sharpe' ? chance?.thesis.expectedBestSharpe ?? null : null} />
                <i className="absolute left-1 top-1/2 block h-2.5 w-2.5 -translate-y-1/2 rounded-full border-[1.5px] border-dashed border-[var(--text-muted)]" data-failed-dot="" />
              </span>
            ))}
          </li>
        ))}
      </ol>
      <div className={cn('grid gap-x-3 sm:gap-x-5', cols)} aria-hidden="true">
        <span />
        {measures.map((m, i) => <Axis key={m.key} scale={scales[i]} unit={m.unit} />)}
      </div>
      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-content-muted" data-strip-key="">
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="block h-2 w-2 rounded-full bg-[var(--text)]" />Variant</span>
        {noRanges ? (
          <span className="inline-flex items-center gap-1.5">
            90% range <MissingValue variant="label" reason={reasonWord(results.variants[0]?.unavailable.intervals ?? 'envelope_not_served')} detail={reasonText(results.variants[0]?.unavailable.intervals ?? 'envelope_not_served')} subject="90% range" />
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="relative block h-2 w-5 border-x-[1.5px] border-[var(--text-muted)]"><span className="absolute inset-x-0 top-1/2 h-[1.5px] -translate-y-1/2 bg-[var(--text-muted)]" /></i>90% range</span>
        )}
        {kept !== null ? <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="block h-3.5 w-3.5 rounded-full border-2 border-[var(--text)]" />Kept</span> : null}
        {failed ? <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="block h-2.5 w-2.5 rounded-full border-[1.5px] border-dashed border-[var(--text-muted)]" />No result</span> : null}
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="block h-3 border-l border-dotted border-[var(--text-muted)]" />Zero</span>
        {measures.some((m) => m.key === 'sharpe') && chance?.thesis.expectedBestSharpe != null ? (
          <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="block h-3 border-l-2 border-dashed border-[var(--text)]" />By chance</span>
        ) : null}
        {bar && measures.some((m) => m.key === 'sharpe') ? (
          <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="block h-3 border-l-[3px] border-[var(--text)]" />Joint bar</span>
        ) : null}
        {kept === null ? <span data-no-kept="">{reasonText('no_kept_variant')}</span> : null}
      </figcaption>
    </figure>
  )
}

/** The best variant's figures against the joint bar, in words. */
function bestWords(results: TestResults): string {
  const bar = results.setResults?.jointBar
  if (!bar) return ''
  const p = results.setResults?.overfitProbability
  return `Best Sharpe ${formatUnit(bar.bestSharpe, 'ratio')}, joint bar ${formatUnit(bar.barSharpe, 'ratio')}${p ? `, fails out of sample ${percentText(p.probability)}` : ''}`
}

function rowWords(v: Variant, m: Measure): string {
  const point = v[m.key]
  if (point === null) return `${m.name}: ${reasonWord(v.unavailable[m.key])}`
  const range = estimateOf(v, m)?.interval90
  return `${m.name} ${formatUnit(point, m.unit)}${range ? `, 90% range ${formatUnit(range[0], m.unit)} to ${formatUnit(range[1], m.unit)}` : ''}`
}

/** The chance line's words above the Sharpe strip, or its reason. */
function ChanceHead({ chance, why }: { chance: ChanceLine | null; why: string }) {
  const scope = chance?.thesis ?? null
  const line = scope?.expectedBestSharpe ?? null
  if (!chance || !scope || line === null || scope.completedTrials === null) {
    const reason = scope?.reason ?? why
    return <span className="block"><MissingValue variant="label" reason={reasonWord(reason)} detail={reasonText(reason)} subject="Chance line" /></span>
  }
  return (
    <span className="block text-content-muted" data-chance-words="">
      <span className="text-content-primary">best of {scope.completedTrials.toLocaleString('en-US')} by chance ≈ <span className="font-mono tabular-nums">{formatUnit(line, 'ratio')}</span></span>{' '}
      <span>({chance.assumption})</span>
    </span>
  )
}

/** Zero (dotted) and the chance level (dashed), drawn through every row so they read as one line. */
function Rules({ scale, chance }: { scale: Scale; chance: number | null }) {
  return (
    <>
      <span className="absolute inset-y-0 border-l border-dotted border-[var(--text-muted)]" style={{ left: `${pos(scale, 0)}%` }} data-zero="" />
      {chance !== null ? <span className="absolute inset-y-0 border-l-2 border-dashed border-[var(--text)]" style={{ left: `${pos(scale, chance)}%` }} data-chance-mark="" /> : null}
    </>
  )
}

function DotCell({ v, m, scale, kept, chance, bar = null }: { v: Variant; m: Measure; scale: Scale; kept: boolean; chance: number | null; bar?: number | null }) {
  const point = v[m.key]
  const range = estimateOf(v, m)?.interval90 ?? null
  if (point === null) {
    const why = v.unavailable[m.key]
    return (
      <span className="relative flex h-8 items-center">
        <span aria-hidden="true"><Rules scale={scale} chance={chance} /></span>
        <span className="relative bg-[var(--surface)]"><MissingValue reason={reasonWord(why)} detail={reasonText(why, v)} subject={`${v.id}, ${m.name}`} /></span>
      </span>
    )
  }
  return (
    <span className="relative block h-8" aria-hidden="true" data-dot-cell={m.key}>
      <Rules scale={scale} chance={chance} />
      {bar !== null ? <span className="absolute inset-y-1 border-l-[3px] border-[var(--text)]" style={{ left: `${pos(scale, bar)}%` }} data-joint-bar-mark="" /> : null}
      {range ? (
        <i
          className="absolute top-1/2 block h-2 -translate-y-1/2 border-x-[1.5px] border-[var(--text-muted)]"
          style={{ left: `${pos(scale, range[0])}%`, width: `${pos(scale, range[1]) - pos(scale, range[0])}%` }}
          data-whisker=""
        >
          <span className="absolute inset-x-0 top-1/2 block h-[1.5px] -translate-y-1/2 bg-[var(--text-muted)]" />
        </i>
      ) : null}
      <i
        className={cn('absolute top-1/2 block -translate-x-1/2 -translate-y-1/2 rounded-full', kept ? 'h-3.5 w-3.5 border-2 border-[var(--text)] bg-[var(--surface)]' : 'h-2 w-2 bg-[var(--text)]')}
        style={{ left: `${pos(scale, point)}%` }}
        data-dot=""
        data-kept-ring={kept ? '' : undefined}
      >
        {kept ? <span className="absolute left-1/2 top-1/2 block h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text)]" /> : null}
      </i>
    </span>
  )
}

function Axis({ scale, unit }: { scale: Scale; unit: Unit }) {
  const ticks: { x: number; text: string }[] = []
  for (const value of [scale[0], 0, scale[1]]) {
    const x = Math.max(4, Math.min(96, pos(scale, value)))
    if (ticks.every((t) => Math.abs(t.x - x) > 18)) ticks.push({ x, text: value === 0 ? '0' : formatUnit(value, unit) })
  }
  return (
    <span className="relative block h-4 font-mono text-[11px] text-content-muted">
      {ticks.map((t) => (
        <span key={t.x} className="absolute whitespace-nowrap" style={{ left: `${t.x}%`, transform: `translateX(${t.x < 12 ? -10 : t.x > 88 ? -90 : -50}%)` }}>{t.text}</span>
      ))}
    </span>
  )
}

/* ---------- one small chart per varied setting ---------- */

const W = 260
const H = 150
const PAD = { l: 50, r: 26, t: 12, b: 30 }

/** A slice's own range, so a plateau or a peak can be seen; zero is drawn only when it falls inside. */
function spanOf(values: readonly number[]): Scale {
  if (!values.length) return [-1, 1]
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const pad = (hi - lo || Math.abs(hi) || 1) * 0.12
  return [lo - pad, hi + pad]
}

function Slices({ results, depth, kept }: { results: TestResults; depth: Depth; kept: string | null }) {
  const [key, setKey] = useState<'netReturn' | 'sharpe'>('netReturn')
  const m = depth === 'guided' || key === 'netReturn' ? RETURN : SHARPE
  const dims = results.dimensions.filter((d) => d.values.length > 1)
  const keptVariant = results.variants.find((v) => v.id === kept) ?? null
  if (!dims.length) return null
  return (
    <Section title="Each setting" aside={depth === 'guided' ? undefined : (
      <SegmentedControl
        options={['netReturn', 'sharpe'] as const}
        optionDetails={{ netReturn: { label: 'Return', title: 'Return after costs' }, sharpe: { label: 'Sharpe', title: 'Sharpe' } }}
        value={m.key}
        onChange={setKey}
        ariaLabel="Measure on the setting charts"
        analyticsId="model-lab-set-slices-measure"
      />
    )}>
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 xl:grid-cols-3" data-slices="">
        {dims.map((d) => <Slice key={d.id} results={results} dim={d} m={m} kept={keptVariant} />)}
      </div>
      <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-content-muted">
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="block w-5 border-t border-[var(--line-strong)]" />Other settings</span>
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="block w-5 border-t-2 border-[var(--text)]" />Kept variant’s settings</span>
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="block h-3 w-1.5 border-y border-r border-[var(--text)]" />Its neighbours’ range</span>
      </p>
    </Section>
  )
}

function Slice({ results, dim, m, kept }: { results: TestResults; dim: ResultDimension; m: Measure; kept: Variant | null }) {
  const others = results.dimensions.filter((d) => d.id !== dim.id)
  const keyOf = (v: Variant) => others.map((d) => String(v.values[d.id])).join('|')
  const groups = new Map<string, (number | null)[]>()
  for (const v of results.variants) {
    const k = keyOf(v)
    const line = groups.get(k) ?? dim.values.map(() => null)
    const at = dim.values.findIndex((x) => x === v.values[dim.id])
    if (at >= 0) line[at] = v[m.key]
    groups.set(k, line)
  }
  const values = [...groups.values()].flat().filter((x): x is number => x !== null)
  const [lo, hi] = spanOf(values)
  const x = (i: number) => PAD.l + (dim.values.length === 1 ? 0.5 : i / (dim.values.length - 1)) * (W - PAD.l - PAD.r)
  const y = (n: number) => PAD.t + (1 - (n - lo) / (hi - lo)) * (H - PAD.t - PAD.b)
  const path = (line: readonly (number | null)[]) => {
    let d = ''
    let pen = false
    line.forEach((n, i) => {
      if (n === null) { pen = false; return }
      d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(n).toFixed(1)}`
      pen = true
    })
    return d
  }
  const keptLine = kept ? groups.get(keyOf(kept)) ?? null : null
  const keptAt = kept ? dim.values.findIndex((v) => v === kept.values[dim.id]) : -1
  const keptValue = keptLine && keptAt >= 0 ? keptLine[keptAt] : null
  const near = keptLine && keptAt >= 0 ? [keptAt - 1, keptAt, keptAt + 1].flatMap((i) => (keptLine[i] ?? null) === null ? [] : [keptLine[i] as number]) : []
  const bracket = near.length > 1 ? [Math.min(...near), Math.max(...near)] as const : null
  // Setting names share the width: a long one is cut and keeps its full name in its title.
  const room = Math.max(4, Math.floor((W - PAD.l - PAD.r) / Math.max(1, dim.labels.length) / 5.6))
  const fit = (l: string) => (l.length > room ? `${l.slice(0, room - 1)}…` : l)
  const missing = values.length < results.variants.length
  const label = `${m.name} against ${dim.label}: ${groups.size} ${groups.size === 1 ? 'line' : 'lines'}${keptValue !== null ? `, kept ${dim.labels[keptAt]} at ${formatUnit(keptValue, m.unit)}` : ''}${bracket ? `, neighbours ${formatUnit(bracket[0], m.unit)} to ${formatUnit(bracket[1], m.unit)}` : ''}`

  return (
    <figure className="min-w-0 space-y-1.5" data-slice={dim.id}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 text-body-sm font-medium text-content-primary">
        <span>{dim.label}</span>
        {keptValue !== null && bracket ? (
          <span className="font-mono text-caption font-normal tabular-nums text-content-muted" data-neighbours="">
            {formatUnit(bracket[0], m.unit)} to {formatUnit(bracket[1], m.unit)}
          </span>
        ) : null}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={label}>
        <line x1={PAD.l} x2={PAD.l} y1={PAD.t} y2={H - PAD.b} stroke="var(--line)" strokeWidth={1} />
        {lo < 0 && hi > 0 ? <line x1={PAD.l} x2={W - PAD.r} y1={y(0)} y2={y(0)} stroke="var(--text-muted)" strokeDasharray="1 3" strokeWidth={1} data-zero="" /> : null}
        <text x={PAD.l - 6} y={y(hi) + 4} textAnchor="end" fontSize={10} fill="var(--text-muted)" fontFamily="var(--font-mono)">{formatUnit(hi, m.unit)}</text>
        {lo < 0 && hi > 0 && y(0) - y(hi) > 14 && y(lo) - y(0) > 14 ? <text x={PAD.l - 6} y={y(0) + 3} textAnchor="end" fontSize={10} fill="var(--text-muted)" fontFamily="var(--font-mono)">0</text> : null}
        <text x={PAD.l - 6} y={y(lo)} textAnchor="end" fontSize={10} fill="var(--text-muted)" fontFamily="var(--font-mono)">{formatUnit(lo, m.unit)}</text>
        {[...groups.entries()].map(([k, line]) => (
          <path key={k} d={path(line)} fill="none" stroke="var(--line-strong)" strokeWidth={1} data-slice-line="" />
        ))}
        {[...groups.values()].flatMap((line, g) => line.map((n, i) => (n === null ? null : <circle key={`${g}-${i}`} cx={x(i)} cy={y(n)} r={1.6} fill="var(--text-muted)" />)))}
        {keptLine ? <path d={path(keptLine)} fill="none" stroke="var(--text)" strokeWidth={2} data-kept-line="" /> : null}
        {keptValue !== null ? (
          <circle cx={x(keptAt)} cy={y(keptValue)} r={4.5} fill="var(--surface)" stroke="var(--text)" strokeWidth={2} data-chosen="" />
        ) : null}
        {keptValue !== null && bracket ? (
          <path
            d={`M${x(keptAt) + 9},${y(bracket[1])} h4 V${y(bracket[0])} h-4`}
            fill="none"
            stroke="var(--text)"
            strokeWidth={1.25}
            data-bracket=""
          />
        ) : null}
        {dim.labels.map((l, i) => (
          <text key={l} x={dim.labels.length > 1 && i === 0 ? x(i) - 6 : dim.labels.length > 1 && i === dim.labels.length - 1 ? x(i) + 6 : x(i)} y={H - PAD.b + 16} textAnchor={dim.labels.length > 1 && i === 0 ? 'start' : dim.labels.length > 1 && i === dim.labels.length - 1 ? 'end' : 'middle'} fontSize={10} fill={i === keptAt ? 'var(--text)' : 'var(--text-muted)'} fontWeight={i === keptAt ? 600 : 400}><title>{l}</title>{fit(l)}</text>
        ))}
      </svg>
      {missing ? (
        <p className="text-caption text-content-muted">
          <MissingValue variant="label" reason={reasonWord(results.variants.find((v) => v[m.key] === null)?.unavailable[m.key])} detail="Some variants have no value here; their lines break." subject={`${dim.label}, some points`} />
        </p>
      ) : null}
    </figure>
  )
}
