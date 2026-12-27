import { Fragment } from 'react'
import type { PredictionFold, PredictionImportanceRange, PredictionReliability } from '@/lib/model-lab/contract'
import MissingValue from '@/components/ui/MissingValue'
import { formatDayRange } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import { inputName, inputWords } from '@/lib/model-lab/input-words'
import { reliabilityCounts } from '@/lib/model-lab/results-view'
import { periodLeftOut, periodNotScored } from '@/lib/model-lab/test-periods'
import { cn } from '@/lib/utils'
import { INK_BAR, Legend, OUTLINE_BAR } from './charts'

/*
 * The served prediction block (finance-backend #153, `app/model_lab_prediction.py`):
 * folds with their in- and out-of-sample pairs (S4/K4), importance ranges across
 * folds (A2) and reliability bins (P7). Every figure is a served value; nothing is
 * recomputed here. Ink and position only: no colour for magnitude.
 */

const METRIC_NAMES: Readonly<Record<string, string>> = {
  roc_auc: 'AUC', accuracy: 'Accuracy', balanced_accuracy: 'Balanced accuracy', log_loss: 'Log loss', brier_score: 'Brier score',
  rank_ic: 'Rank IC', ic: 'IC', correlation: 'Correlation', directional_accuracy: 'Direction right', precision: 'Precision', recall: 'Recall', f1: 'F1',
}
const PREFERRED = ['roc_auc', 'accuracy', 'balanced_accuracy', 'directional_accuracy']
/** Where chance sits for a score, when that is a fixed number. */
const COIN = new Set(['roc_auc', 'balanced_accuracy'])

export const metricName = (m: string) => METRIC_NAMES[m] ?? m
const n2 = (x: number) => x.toFixed(2)
const n3 = (x: number) => x.toFixed(3)
const signed2 = (x: number) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x).toFixed(2)}`
const count = (x: number) => x.toLocaleString('en-US')

/** The metric the chart draws: the first preferred one served on both sides in some fold, else the first served. */
export function leadMetric(folds: readonly PredictionFold[]): string | null {
  const both = new Set(folds.flatMap((f) => f.metrics.filter((m) => m.inSample !== null && m.outOfSample !== null).map((m) => m.metricName)))
  return PREFERRED.find((m) => both.has(m)) ?? [...both].sort()[0] ?? folds.flatMap((f) => f.metrics.map((m) => m.metricName))[0] ?? null
}

/** The mark of a period without a score, in the place of its score: left out for its reason (ENG-1570), or a score the run did not keep. */
function NotScored({ fold, otherwise, subject }: { fold: PredictionFold; otherwise: string; subject: string }) {
  const why = periodNotScored(fold)
  return <MissingValue variant="label" tip reason={why?.word ?? MISSING_REASON.notRecorded} detail={why?.detail ?? otherwise} subject={subject} />
}

/**
 * S4/K4: each fold's train and test windows as bars on one date axis; its score in and out of sample as paired dots,
 * joined. A fold that was left out has its mark there, and no part in the scale, whatever numbers the run kept of it.
 */
export function FoldPairs({ folds }: { folds: readonly PredictionFold[] }) {
  const scored = folds.filter((f) => !periodNotScored(f))
  const metric = leadMetric(scored)
  const pairOf = (f: PredictionFold) => (scored.includes(f) ? f.metrics.find((m) => m.metricName === metric) ?? null : null)
  const t0 = Math.min(...folds.map((f) => Date.parse(f.trainStart)))
  const t1 = Math.max(...folds.map((f) => Date.parse(f.testEnd)))
  const at = (iso: string) => ((Date.parse(iso) - t0) / Math.max(1, t1 - t0)) * 100
  const coin = metric !== null && COIN.has(metric)
  // Accuracy is read against the base rate; the base rate is drawn only where it shares the scale.
  const withBase = metric === 'accuracy' || metric === 'directional_accuracy'
  const values = scored.flatMap((f) => {
    const p = pairOf(f)
    return [p?.inSample ?? null, p?.outOfSample ?? null, withBase ? f.baseRateOutOfSample : null]
  }).filter((v): v is number => v !== null)
  const lo = Math.min(...values, ...(coin ? [0.5] : []))
  const hi = Math.max(...values, ...(coin ? [0.5] : []))
  const pad = Math.max(0.02, (hi - lo) * 0.08)
  const [a, b] = [lo - pad, hi + pad]
  const pos = (v: number) => ((v - a) / Math.max(1e-9, b - a)) * 100
  return (
    <figure data-fold-pairs="" data-metric={metric ?? undefined}>
      <div aria-hidden="true" className="mb-1 hidden grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,1.2fr)_7.5rem] gap-x-4 text-caption text-content-muted md:grid">
        <span>Fold</span>
        <span>Learned, then tested</span>
        <span>{metric ? `${metricName(metric)}, in then out of sample` : 'Score'}</span>
        <span className="text-right">In → out · gap</span>
      </div>
      <ul className="space-y-2.5">
        {folds.map((f) => {
          const p = pairOf(f)
          const name = `Fold ${f.foldIndex + 1}`
          return (
            <li key={f.foldIndex} data-fold={f.foldIndex} className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-1.5 md:grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,1.2fr)_7.5rem]">
              <span className="font-mono text-caption text-content-primary">{f.foldIndex + 1}</span>
              <span className="relative block h-2.5" role="img" aria-label={`${name}: learned ${formatDayRange(f.trainStart, f.trainEnd)}, tested ${formatDayRange(f.testStart, f.testEnd)}`}>
                <i aria-hidden="true" className="absolute inset-y-0.5 block rounded-[1px] border border-[var(--text-muted)]" style={{ left: `${at(f.trainStart)}%`, width: `${Math.max(0.5, at(f.trainEnd) - at(f.trainStart))}%` }} />
                <i aria-hidden="true" className="absolute inset-y-0 block rounded-[1px] bg-[var(--text)]" style={{ left: `${at(f.testStart)}%`, width: `${Math.max(0.8, at(f.testEnd) - at(f.testStart))}%` }} />
              </span>
              {p && p.inSample !== null && p.outOfSample !== null ? (
                <>
                  <span className="relative col-start-2 block h-3 border-b border-[var(--line-strong)] md:col-start-auto" role="img" aria-label={`${name}: ${n3(p.inSample)} in sample, ${n3(p.outOfSample)} out of sample`}>
                    {coin ? <i aria-hidden="true" data-coin="" className="absolute -top-0.5 bottom-0 border-l border-dashed border-[var(--text-muted)]" style={{ left: `${pos(0.5)}%` }} /> : null}
                    {withBase && f.baseRateOutOfSample !== null ? <i aria-hidden="true" data-base-rate="" className="absolute -top-1 bottom-0 border-l-2 border-[var(--text-muted)]" style={{ left: `${pos(f.baseRateOutOfSample)}%` }} /> : null}
                    <i aria-hidden="true" className="absolute top-1/2 block h-px bg-[var(--text-muted)]" style={{ left: `${Math.min(pos(p.inSample), pos(p.outOfSample))}%`, width: `${Math.abs(pos(p.inSample) - pos(p.outOfSample))}%` }} />
                    <i aria-hidden="true" className="absolute top-1/2 block h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-[var(--text-muted)] bg-[var(--surface)]" style={{ left: `${pos(p.inSample)}%` }} />
                    <i aria-hidden="true" className="absolute top-1/2 block h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text)]" style={{ left: `${pos(p.outOfSample)}%` }} />
                  </span>
                  <span className="col-start-2 font-mono text-caption tabular-nums text-content-primary md:col-start-auto md:text-right">
                    {n2(p.inSample)} → {n2(p.outOfSample)}
                    {p.gap !== null ? <span className="ml-2 text-content-muted" data-gap="">{signed2(p.gap)}</span> : null}
                  </span>
                </>
              ) : (
                <span className="col-start-2 md:col-span-2 md:col-start-auto">
                  <NotScored fold={f} otherwise={p ? 'One side of this fold has no score.' : 'This fold has no score.'} subject={`${name} score`} />
                </span>
              )}
            </li>
          )
        })}
      </ul>
      <Legend
        items={[
          [OUTLINE_BAR, 'Learned from'],
          [INK_BAR, 'Tested on'],
          [<i key="h" aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full border-[1.5px] border-[var(--text-muted)]" />, 'In sample'],
          [<i key="s" aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--text)]" />, 'Out of sample'],
          ...(coin ? [[<span key="c" aria-hidden="true" className="inline-block h-3 border-l border-dashed border-[var(--text-muted)]" />, '0.5, a coin toss'] as const] : []),
          ...(withBase ? [[<span key="b" aria-hidden="true" className="inline-block h-3 border-l-2 border-[var(--text-muted)]" />, 'Base rate out of sample'] as const] : []),
          [<span key="g" aria-hidden="true" className="font-mono">gap</span>, 'in minus out'],
        ]}
      />
    </figure>
  )
}

/** Base rates as served: the share of up outcomes in each fold's training and test rows. A fold that was left out has one mark for both. */
export function BaseRates({ folds }: { folds: readonly PredictionFold[] }) {
  const pair = (f: PredictionFold, name: string) => {
    const why = periodNotScored(f)
    if (why && periodLeftOut(f)) return <MissingValue reason={why.word} detail={why.detail} subject={`${name} base rate`} />
    return (
      <>
        {f.baseRateInSample === null ? <MissingValue reason={MISSING_REASON.notRecorded} subject={`${name} base rate in sample`} /> : n2(f.baseRateInSample)} →{' '}
        {f.baseRateOutOfSample === null ? <MissingValue reason={why?.word ?? MISSING_REASON.notRecorded} detail={why?.detail} subject={`${name} base rate out of sample`} /> : n2(f.baseRateOutOfSample)}
      </>
    )
  }
  return (
    <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 font-mono text-caption tabular-nums text-content-muted" data-base-rates="">
      <span className="font-sans">Base rate, in → out</span>
      {folds.map((f) => (
        // On touch a line that holds a mark is as high as the mark's target, so it never opens the mark of the line under it.
        <span key={f.foldIndex} className={cn('text-content-primary', periodNotScored(f) && 'pointer-coarse:leading-11')}>
          <span className="text-content-muted">{f.foldIndex + 1}:</span> {pair(f, `Fold ${f.foldIndex + 1}`)}
        </span>
      ))}
    </p>
  )
}

/** A fold's windows and row counts: the first cells of its rows. */
function FoldCells({ fold: f }: { fold: PredictionFold }) {
  return (
    <>
      <td className="py-1">{f.foldIndex + 1}</td>
      <td>{formatDayRange(f.trainStart, f.trainEnd)}</td>
      <td>{formatDayRange(f.testStart, f.testEnd)}</td>
      <td className="text-right">
        {f.trainRows === null && f.testRows === null ? (
          <MissingValue reason={MISSING_REASON.notRecorded} subject="Training and test rows" />
        ) : (
          <>
            {f.trainRows === null ? <MissingValue reason={MISSING_REASON.notRecorded} subject="Training rows" /> : count(f.trainRows)} / {f.testRows === null ? <MissingValue reason={MISSING_REASON.notRecorded} subject="Test rows" /> : count(f.testRows)}
          </>
        )}
      </td>
    </>
  )
}

/**
 * Full: every served pair of every fold, with the windows and row counts. A fold that was left out is one row with one
 * mark in the place of its numbers; one whose outcomes are still to come keeps its numbers in sample, with one mark for
 * all the others.
 */
export function FoldTable({ folds }: { folds: readonly PredictionFold[] }) {
  const v = (x: number | null, subject: string) => (x === null ? <MissingValue reason={MISSING_REASON.notRecorded} subject={subject} /> : n3(x))
  return (
    <div className="overflow-x-auto" data-fold-table="">
      <table className="w-full min-w-[40rem] text-left text-caption">
        <thead className="text-content-muted">
          <tr>
            <th className="py-1 font-normal">Fold</th>
            <th className="font-normal">Learned</th>
            <th className="font-normal">Tested</th>
            <th className="text-right font-normal">Rows</th>
            <th className="pl-4 font-normal">Measure</th>
            <th className="text-right font-normal">In</th>
            <th className="text-right font-normal">Out</th>
            <th className="text-right font-normal">Gap</th>
          </tr>
        </thead>
        <tbody className="font-mono tabular-nums text-content-primary">
          {folds.flatMap((f) => {
            const name = `Fold ${f.foldIndex + 1}`
            if (periodLeftOut(f)) {
              return [
                // As high as the mark's target on touch, so a tap never opens the reason of the next row.
                <tr key={f.foldIndex} className="border-t border-[var(--line)] pointer-coarse:h-11" data-fold-not-scored={f.foldIndex}>
                  <FoldCells fold={f} />
                  <td colSpan={4} className="pl-4 font-sans"><NotScored fold={f} otherwise="This fold has no score." subject={`${name} scores`} /></td>
                </tr>,
              ]
            }
            const rows = [...f.metrics.map((m) => ({ key: m.metricName, label: metricName(m.metricName), a: m.inSample, b: m.outOfSample, gap: m.gap })), { key: 'base_rate', label: 'Base rate', a: f.baseRateInSample, b: f.baseRateOutOfSample, gap: null as number | null }]
            const pending = periodNotScored(f) !== null && rows.every((r) => r.b === null)
            return rows.map((r, k) => (
              <tr key={`${f.foldIndex}:${r.key}`} className={k === 0 ? 'border-t border-[var(--line)]' : ''}>
                {k === 0 ? <FoldCells fold={f} /> : <><td className="py-1" /><td /><td /><td /></>}
                <td className="pl-4 font-sans">{r.label}</td>
                <td className="text-right">{v(r.a, `${name} ${r.label} in sample`)}</td>
                {!pending ? (
                  <>
                    <td className="text-right">{v(r.b, `${name} ${r.label} out of sample`)}</td>
                    <td className="text-right">{r.key === 'base_rate' ? '' : r.gap === null ? <MissingValue reason={MISSING_REASON.notCalculated} subject={`${name} ${r.label} gap`} /> : signed2(r.gap)}</td>
                  </>
                ) : k === 0 ? (
                  <td rowSpan={rows.length} colSpan={2} className="pl-4 text-right font-sans" data-fold-pending={f.foldIndex}><NotScored fold={f} otherwise="This fold has no score." subject={`${name} scores out of sample`} /></td>
                ) : null}
              </tr>
            ))
          })}
        </tbody>
      </table>
    </div>
  )
}

const SOURCE_NAMES: Readonly<Record<string, string>> = { feature_importances_: 'tree importance', coef: 'size of coefficient', abs_coef: 'size of coefficient', permutation: 'permutation importance', gain: 'gain' }
export const sourceName = (s: string) => SOURCE_NAMES[s] ?? s

/** A2: each input's median weight as a dot, its range across folds as a line, in the served order. */
export function Drivers({ rows, folds, limit }: { rows: readonly PredictionImportanceRange[]; folds: number | null; limit?: number }) {
  const shown = limit ? rows.slice(0, limit) : rows
  const top = Math.max(1e-9, ...rows.map((r) => r.max))
  const at = (v: number) => `${(v / top) * 100}%`
  return (
    <figure data-drivers="">
      <ul className="space-y-2">
        {shown.map((r) => (
          <li key={r.feature} data-driver={r.feature} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_5.5rem] items-center gap-x-4">
            <span className={cn('text-caption text-content-primary', !inputWords(r.feature) && 'break-all font-mono')} title={r.feature}>{inputName(r.feature)}</span>
            <span className="relative block h-3 border-b border-[var(--line-strong)]" role="img" aria-label={`${inputName(r.feature)}: median ${n3(r.median)}, from ${n3(r.min)} to ${n3(r.max)} across ${r.foldsReported} folds`}>
              <i aria-hidden="true" className="absolute top-1/2 block h-px bg-[var(--text-muted)]" style={{ left: at(r.min), width: `${((r.max - r.min) / top) * 100}%` }} />
              <i aria-hidden="true" className="absolute top-1/2 block h-3 w-px -translate-y-1/2 bg-[var(--text-muted)]" style={{ left: at(r.min) }} />
              <i aria-hidden="true" className="absolute top-1/2 block h-3 w-px -translate-y-1/2 bg-[var(--text-muted)]" style={{ left: at(r.max) }} />
              <i aria-hidden="true" className="absolute top-1/2 block h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text)]" style={{ left: at(r.median) }} />
            </span>
            <span className="text-right font-mono text-caption tabular-nums text-content-muted" data-folds-reported="">
              {folds === null ? `${r.foldsReported} folds` : `${r.foldsReported} of ${folds}`}
            </span>
          </li>
        ))}
      </ul>
      {limit && rows.length > limit ? <p className="mt-2 text-caption text-content-muted">{limit} of {rows.length} inputs shown</p> : null}
      <Legend
        items={[
          [<i key="d" aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--text)]" />, 'Median across folds'],
          [<span key="l" aria-hidden="true" className="inline-block h-px w-3 bg-[var(--text-muted)]" />, 'Lowest to highest'],
          [<span key="k" aria-hidden="true" className="font-mono">k of n</span>, 'folds that reported it'],
        ]}
      />
    </figure>
  )
}

/** Full: the served ranges as numbers. */
export function DriverTable({ rows }: { rows: readonly PredictionImportanceRange[] }) {
  return (
    <div className="overflow-x-auto" data-driver-table="">
      <table className="w-full min-w-[28rem] text-left text-caption">
        <thead className="text-content-muted">
          <tr><th className="py-1 font-normal">Input</th><th className="pl-3 text-right font-normal">Median</th><th className="pl-3 text-right font-normal">Lowest</th><th className="pl-3 text-right font-normal">Highest</th><th className="pl-3 text-right font-normal">Folds</th></tr>
        </thead>
        <tbody className="font-mono tabular-nums text-content-primary">
          {rows.map((r) => (
            <tr key={r.feature} className="border-t border-[var(--line)]">
              <td className="py-1">{r.feature}{inputWords(r.feature) ? <span className="block max-w-[13rem] font-sans text-content-muted sm:max-w-none">{inputWords(r.feature)}</span> : null}</td>
              <td className="pl-3 text-right">{n3(r.median)}</td>
              <td className="pl-3 text-right">{n3(r.min)}</td>
              <td className="pl-3 text-right">{n3(r.max)}</td>
              <td className="pl-3 text-right">{r.foldsReported}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** P7: the mean predicted probability of each bin against how often it happened, the diagonal drawn, point area by count. */
export function Calibration({ data }: { data: PredictionReliability }) {
  const W = 240
  const H = 240
  const m = { l: 34, r: 10, t: 10, b: 30 }
  const x = (v: number) => m.l + v * (W - m.l - m.r)
  const y = (v: number) => H - m.b - v * (H - m.t - m.b)
  const filled = data.bins.filter((b) => b.count > 0 && b.meanPredicted !== null && b.observedFrequency !== null)
  const most = Math.max(1, ...filled.map((b) => b.count))
  const radius = (c: number) => 2 + Math.sqrt(c / most) * 9
  return (
    <figure data-calibration="" className="flex flex-wrap items-start gap-x-8 gap-y-4">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[280px] shrink-0" role="img" aria-label={`Predicted against what happened in ${filled.length} bins of ${count(data.count)} predictions; the diagonal is a perfect match`}>
        {[0, 0.5, 1].map((t) => (
          <g key={t} aria-hidden="true">
            <line x1={x(t)} x2={x(t)} y1={y(0)} y2={y(1)} stroke="var(--line)" strokeWidth={1} />
            <line x1={x(0)} x2={x(1)} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth={1} />
            <text x={x(t)} y={H - m.b + 13} textAnchor="middle" fontSize={12} fill="var(--text-muted)">{t}</text>
            <text x={m.l - 6} y={y(t) + 3} textAnchor="end" fontSize={12} fill="var(--text-muted)">{t}</text>
          </g>
        ))}
        <text x={x(0.5)} y={H - 2} textAnchor="middle" fontSize={12} fill="var(--text-muted)" aria-hidden="true">Predicted</text>
        <text x={9} y={y(0.5)} textAnchor="middle" fontSize={12} fill="var(--text-muted)" transform={`rotate(-90 9 ${y(0.5)})`} aria-hidden="true">Happened</text>
        <line data-diagonal="" x1={x(0)} y1={y(0)} x2={x(1)} y2={y(1)} stroke="var(--text-muted)" strokeDasharray="3 3" strokeWidth={1} aria-hidden="true" />
        <line data-base-rate="" x1={x(0)} x2={x(1)} y1={y(data.baseRate)} y2={y(data.baseRate)} stroke="var(--text-muted)" strokeWidth={1.5} strokeDasharray="1 3" aria-hidden="true" />
        {filled.map((b) => (
          <circle key={b.lower} data-bin={b.lower} cx={x(b.meanPredicted!)} cy={y(b.observedFrequency!)} r={radius(b.count)} fill="var(--text)" fillOpacity={0.18} stroke="var(--text)" strokeWidth={1.25}>
            <title>{`${n2(b.lower)}–${n2(b.upper)}: ${count(b.count)} predictions, predicted ${n2(b.meanPredicted!)}, happened ${n2(b.observedFrequency!)}`}</title>
          </circle>
        ))}
      </svg>
      <div className="min-w-[12rem] flex-1 space-y-3">
        <dl className="grid grid-cols-[auto_auto] justify-start gap-x-6 gap-y-1 text-caption">
          <dt className="text-content-muted">Predictions</dt><dd className="font-mono tabular-nums text-content-primary">{count(data.count)}</dd>
          <dt className="text-content-muted">Folds</dt><dd className="font-mono tabular-nums text-content-primary">{data.folds}</dd>
          <dt className="text-content-muted">Base rate</dt><dd className="font-mono tabular-nums text-content-primary">{n2(data.baseRate)}</dd>
          {reliabilityCounts(data).map(([label, n]) => (
            <Fragment key={label}><dt className="text-content-muted">{label}</dt><dd className="font-mono tabular-nums text-content-primary">{count(n)}</dd></Fragment>
          ))}
        </dl>
        <Legend
          items={[
            [<span key="d" aria-hidden="true" className="inline-block w-3 border-t border-dashed border-[var(--text-muted)]" />, 'Perfect match'],
            [<span key="b" aria-hidden="true" className="inline-block w-3 border-t-2 border-dotted border-[var(--text-muted)]" />, 'Base rate'],
            [<i key="c" aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full border border-[var(--text)] bg-[color-mix(in_srgb,var(--text)_18%,transparent)]" />, 'Area by count'],
          ]}
        />
      </div>
    </figure>
  )
}

/** Full: the ten bins as served, counts included; an empty bin has no means. */
export function BinTable({ data }: { data: PredictionReliability }) {
  return (
    <div className="overflow-x-auto" data-bin-table="">
      <table className="w-full min-w-[24rem] text-left text-caption">
        <thead className="text-content-muted">
          <tr><th className="py-1 font-normal">Probability</th><th className="text-right font-normal">Predictions</th><th className="text-right font-normal">Predicted</th><th className="text-right font-normal">Happened</th></tr>
        </thead>
        <tbody className="font-mono tabular-nums text-content-primary">
          {data.bins.map((b) => (
            <tr key={b.lower} className="border-t border-[var(--line)]">
              <td className="py-1">{`${n2(b.lower)} to ${n2(b.upper)}`}</td>
              <td className="text-right">{count(b.count)}</td>
              <td className="text-right">{b.meanPredicted === null ? <MissingValue reason={MISSING_REASON.notCalculated} detail="No predictions in this bin." subject="Mean predicted" /> : n3(b.meanPredicted)}</td>
              <td className="text-right">{b.observedFrequency === null ? <MissingValue reason={MISSING_REASON.notCalculated} detail="No predictions in this bin." subject="Share that happened" /> : n3(b.observedFrequency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
