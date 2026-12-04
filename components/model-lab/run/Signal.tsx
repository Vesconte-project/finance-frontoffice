import { Fragment } from 'react'
import { Term } from '../Glossary'
import { Legend } from './charts'
import MissingValue from '@/components/ui/MissingValue'
import type { SignalHorizon, SignalStair, SignalTest } from '@/lib/model-lab/contract'
import type { Depth } from '@/lib/model-lab/params'
import { reasonText, reasonWord } from '@/lib/model-lab/results'
import { horizonWords, icScale, methodFacts, signalKeys, signalTickers, signalWhy, stairScale, type SignalDataFact } from '@/lib/model-lab/signal-view'
import { formatDayRange } from '@/lib/format-date'
import { cn } from '@/lib/utils'

/*
 * The signal test (kind K1, finance-backend B4.3 `SignalTestBlock`) in block 5: a staircase
 * per horizon, rank IC by horizon and by stock, top minus bottom and step order. Served
 * values only, in ink: position says the sign, never a colour, and nothing here is a check
 * state (checks are judged in Phase 2). Every null keeps its place as the dashed mark with
 * the engine's reason in words; a range is drawn only where one is served.
 */

const n = (x: number) => x.toLocaleString('en-US')
const signed = (x: number, digits = 2) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x).toFixed(digits)}`
const ic = (x: number) => signed(x, 3)

/**
 * A missing value: the labelled mark with the engine's reason written beside it, or, where
 * only a figure fits (under a bar), the mark alone with its reason on hover, focus and tap.
 */
function Missing({ reason, subject, label = true }: { reason: string; subject: string; label?: boolean }) {
  if (!label) return <MissingValue reason={reasonWord(reason)} detail={reasonText(reason)} subject={subject} />
  const detail = reasonText(reason)
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-left">
      <MissingValue variant="label" reason={reasonWord(reason)} subject={subject} />
      {detail.startsWith(reasonWord(reason)) ? null : <span className="font-sans text-[11px] leading-tight text-content-muted" data-missing-detail="">{detail}</span>}
    </span>
  )
}

/** A served value, or its dashed mark and reason. */
function Value({ value, reason, subject, children }: { value: number | null; reason: string; subject: string; children: (v: number) => React.ReactNode }) {
  return value === null ? <Missing reason={reason} subject={subject} /> : <>{children(value)}</>
}

/* ---------- the staircase ---------- */

function Staircase({ stair, horizon, scale, block }: { stair: SignalStair; horizon: SignalHorizon | null; scale: { lo: number; hi: number }; block: SignalTest }) {
  const h = stair.horizonDays
  const y = (v: number) => ((scale.hi - v) / (scale.hi - scale.lo)) * 100
  const zero = y(0)
  const why = (bucket: number) => signalWhy(block, signalKeys.stats(h, bucket))
  const label = stair.bars.map((b) => `step ${b.bucket} ${b.meanForwardReturn === null ? reasonWord(why(b.bucket)).toLowerCase() : `${signed(b.meanForwardReturn)}%`}`).join(', ')
  const horizonWhy = (name: 'top_minus_bottom' | 'monotonicity') => (horizon ? signalWhy(block, signalKeys.horizon(h, name)) : signalWhy(block, 'horizons'))
  return (
    <figure className="@container min-w-0" data-staircase={h}>
      <figcaption>
        <span className="block text-body-sm font-medium text-content-primary">{horizonWords(h)} later</span>
        <dl className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 text-caption text-content-muted">
          <dt data-top-minus-bottom-label=""><Term term="Top minus bottom step">Top − bottom</Term></dt>
          <dd className="min-w-0" data-top-minus-bottom="">
            <Value value={horizon?.topMinusBottom ?? null} reason={horizonWhy('top_minus_bottom')} subject={`Top minus bottom, ${horizonWords(h)}`}>
              {(v) => (
                <span className="font-mono tabular-nums text-content-primary">
                  {signed(v)} pts
                  {horizon?.topMinusBottomInterval ? <span className="text-content-muted"> ({signed(horizon.topMinusBottomInterval[0])} to {signed(horizon.topMinusBottomInterval[1])})</span> : null}
                </span>
              )}
            </Value>
          </dd>
          <dt><Term term="Step order">Step order</Term></dt>
          <dd className="min-w-0" data-step-order="">
            <Value value={horizon?.monotonicity ?? null} reason={horizonWhy('monotonicity')} subject={`Step order, ${horizonWords(h)}`}>
              {(v) => <span className="font-mono tabular-nums text-content-primary">{signed(v)}</span>}
            </Value>
          </dd>
        </dl>
      </figcaption>
      <div className="relative mt-3 h-28" role="img" aria-label={`Average return ${horizonWords(h)} after each tenth of the input, lowest to highest: ${label}`}>
        <span aria-hidden="true" className="absolute inset-x-0 border-t border-[var(--line-strong)]" style={{ top: `${zero}%` }} data-zero-line="" />
        <span aria-hidden="true" className="absolute inset-0 grid grid-cols-10 gap-[3px]">
          {stair.bars.map((b) => (
            <span key={b.bucket} className="relative block" data-bar={b.bucket} data-served={b.meanForwardReturn === null ? undefined : ''}>
              {b.meanForwardReturn !== null ? (
                <i className="absolute inset-x-[12%] block rounded-[1px] bg-[var(--text)]" style={{ top: `${Math.min(zero, y(b.meanForwardReturn))}%`, height: `max(1px, ${Math.abs(y(b.meanForwardReturn) - zero)}%)` }} />
              ) : null}
              {b.meanForwardReturnInterval ? (
                <i className="absolute left-1/2 block w-0 border-l border-[var(--text-muted)]" style={{ top: `${y(b.meanForwardReturnInterval[1])}%`, height: `${y(b.meanForwardReturnInterval[0]) - y(b.meanForwardReturnInterval[1])}%` }} data-bar-range="" />
              ) : null}
            </span>
          ))}
        </span>
      </div>
      {/*
        * The served values under their bars; an empty step keeps its place with the mark and its reason (FV-19).
        * Where a staircase is narrower than 28rem a value is wider than its bar, so even steps drop to a
        * second row: each value centred under its own bar, with two bars' width to itself.
        */}
      <div className="mt-1 grid grid-cols-10 gap-x-[3px] text-center font-mono text-[10px] leading-4 tabular-nums" data-bar-values="">
        {stair.bars.map((b) => (
          <span key={b.bucket} className={cn('flex min-w-0 justify-center whitespace-nowrap text-content-primary', b.bucket % 2 === 0 ? 'row-start-2 @min-[28rem]:row-start-1' : 'row-start-1')} style={{ gridColumn: b.bucket }} data-bar-value={b.bucket}>
            {b.meanForwardReturn !== null ? signed(b.meanForwardReturn) : <Missing reason={why(b.bucket)} subject={`Step ${b.bucket}, ${horizonWords(h)}`} label={false} />}
          </span>
        ))}
      </div>
      <div aria-hidden="true" className="grid grid-cols-10 gap-[3px] text-center font-mono text-[10px] text-content-muted">
        {stair.bars.map((b) => <span key={b.bucket}>{b.bucket}</span>)}
      </div>
      <p aria-hidden="true" className="mt-0.5 flex justify-between text-[11px] text-content-muted">
        <span>Lowest tenth</span>
        <span>Highest tenth</span>
      </p>
    </figure>
  )
}

/** Every horizon's staircase on one scale, so a step reads the same height at every horizon. */
export function Staircases({ block, stairs }: { block: SignalTest; stairs: readonly SignalStair[] }) {
  const scale = stairScale(stairs)
  return (
    <div data-staircases="">
      <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
        {stairs.map((s) => (
          <Staircase key={s.horizonDays} stair={s} horizon={block.horizons?.find((x) => x.horizonDays === s.horizonDays) ?? null} scale={scale} block={block} />
        ))}
      </div>
      <Legend
        items={[
          [<span key="b" aria-hidden="true" className="inline-block h-2 w-3 rounded-[1px] bg-[var(--text)]" />, 'Average return after, in %'],
          [<span key="z" aria-hidden="true" className="inline-block w-3 border-t border-[var(--line-strong)]" />, '0%'],
          ...(stairs.some((s) => s.bars.some((b) => b.meanForwardReturnInterval)) ? ([[<span key="r" aria-hidden="true" className="inline-block h-3 border-l border-[var(--text-muted)]" />, 'Range']] as const) : []),
        ]}
      />
    </div>
  )
}

/* ---------- rank IC by horizon ---------- */

/**
 * One row per horizon on a symmetric axis around zero: the mean of the stocks' own rank IC
 * as a filled dot, each stock as a ring (Advanced and Full), and the sample beside it,
 * in rows and in separate windows.
 */
export function IcByHorizon({ block, horizons, depth }: { block: SignalTest; horizons: readonly SignalHorizon[]; depth: Depth }) {
  const stocks = depth !== 'guided'
  const top = icScale(horizons, stocks)
  const x = (v: number) => `${((v + top) / (2 * top)) * 100}%`
  return (
    <figure data-ic-horizons="">
      {/*
        * One grid for every row and the axis: each row is a subgrid, so the plot column has the same
        * width in every row even where the value column is sized by its content (below sm, 320–390 px).
        */}
      <div className="grid grid-cols-[4rem_minmax(0,1fr)_auto] gap-x-3 sm:grid-cols-[5rem_minmax(0,1fr)_9rem]" data-ic-grid="">
        <ul className="col-span-3 grid grid-cols-subgrid gap-y-3">
          {horizons.map((hz) => {
            const reason = signalWhy(block, signalKeys.horizon(hz.horizonDays, 'rank_ic'))
            const ringed = stocks ? hz.tickers.filter((t) => t.rankIc !== null) : []
            return (
              <li key={hz.horizonDays} className="col-span-3 grid grid-cols-subgrid items-center gap-y-0.5" data-ic-horizon={hz.horizonDays}>
                <span className="font-mono text-caption text-content-primary">{horizonWords(hz.horizonDays)}</span>
                <span className="relative block h-6" data-ic-plot="" role="img" aria-label={`${horizonWords(hz.horizonDays)}: ${hz.rankIc === null ? reasonWord(reason).toLowerCase() : `rank IC ${ic(hz.rankIc)}`}${ringed.length ? `; ${ringed.map((t) => `${t.ticker} ${ic(t.rankIc!)}`).join(', ')}` : ''}`}>
                  <span aria-hidden="true" className="absolute inset-x-0 top-1/2 border-t border-[var(--line)]" />
                  <span aria-hidden="true" className="absolute inset-y-0 left-1/2 border-l border-dashed border-[var(--line-strong)]" />
                  {ringed.map((t) => (
                    <i key={t.ticker} aria-hidden="true" className="absolute top-1/2 block h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[var(--text-muted)] bg-[var(--surface)]" style={{ left: x(t.rankIc!) }} data-ticker-ic={t.ticker} />
                  ))}
                  {hz.rankIcInterval ? (
                    <i aria-hidden="true" className="absolute top-1/2 block h-px bg-[var(--text)]" style={{ left: x(hz.rankIcInterval[0]), width: `calc(${x(hz.rankIcInterval[1])} - ${x(hz.rankIcInterval[0])})` }} data-ic-range="" />
                  ) : null}
                  {hz.rankIc !== null ? (
                    <i aria-hidden="true" className="absolute top-1/2 block h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text)]" style={{ left: x(hz.rankIc) }} data-ic-dot="" />
                  ) : null}
                </span>
                <span className="text-right font-mono text-caption tabular-nums text-content-primary">
                  {hz.rankIc !== null ? ic(hz.rankIc) : <Missing reason={reason} subject={`Rank IC, ${horizonWords(hz.horizonDays)}`} />}
                </span>
                <span className="col-span-3 text-[11px] text-content-muted sm:col-span-1 sm:col-start-2" data-ic-sample="">
                  {n(hz.observations)} rows · {n(hz.independentWindows)} separate {hz.independentWindows === 1 ? 'window' : 'windows'}
                  {depth === 'lab' && hz.firstDate && hz.lastDate ? ` · ${formatDayRange(hz.firstDate, hz.lastDate)}` : ''}
                </span>
              </li>
            )
          })}
        </ul>
        <div aria-hidden="true" className="col-span-3 mt-1 grid grid-cols-subgrid">
          <span className="relative col-start-2 block h-4 font-mono text-[11px] text-content-muted" data-ic-axis="">
            <span className="absolute left-0">{signed(-top)}</span>
            <span className="absolute left-1/2 -translate-x-1/2">0</span>
            <span className="absolute right-0">{signed(top)}</span>
          </span>
        </div>
      </div>
      <Legend
        items={[
          [<i key="d" aria-hidden="true" className="inline-block h-3 w-3 rounded-full bg-[var(--text)]" />, 'Mean of the stocks'],
          ...(stocks ? ([[<i key="r" aria-hidden="true" className="inline-block h-2 w-2 rounded-full border border-[var(--text-muted)]" />, 'One stock']] as const) : []),
          [<span key="z" aria-hidden="true" className="inline-block h-3 border-l border-dashed border-[var(--line-strong)]" />, 'No relationship'],
        ]}
      />
    </figure>
  )
}

/* ---------- rank IC by stock ---------- */

/** Every stock at every horizon: its own rank IC, or the mark with the engine's reason (no rows, too few windows…). */
export function IcByStock({ block, horizons, depth }: { block: SignalTest; horizons: readonly SignalHorizon[]; depth: Depth }) {
  const tickers = signalTickers(horizons)
  return (
    <div className="overflow-x-auto" data-ic-stocks="">
      <table className="w-full min-w-[18rem] text-caption">
        <thead>
          <tr className="text-left text-content-muted">
            <th scope="col" className="py-1 pr-3 font-normal">Stock</th>
            {horizons.map((h) => <th key={h.horizonDays} scope="col" className="py-1 pr-3 text-right font-normal">{horizonWords(h.horizonDays)}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--line)]">
          {tickers.map((ticker) => (
            <tr key={ticker} data-ticker={ticker}>
              <th scope="row" className="py-1.5 pr-3 text-left font-mono font-normal text-content-primary">{ticker}</th>
              {horizons.map((h) => {
                const t = h.tickers.find((x) => x.ticker === ticker)
                return (
                  <td key={h.horizonDays} className="py-1.5 pr-3 text-right align-top font-mono tabular-nums text-content-primary">
                    {t?.rankIc != null ? ic(t.rankIc) : <Missing reason={t ? signalWhy(block, signalKeys.ticker(h.horizonDays, ticker)) : 'not_recorded'} subject={`${ticker}, ${horizonWords(h.horizonDays)}`} />}
                    {depth === 'lab' && t ? (
                      <span className="block text-[11px] text-content-muted">
                        {n(t.observations)} rows · {n(t.independentWindows)} win.
                      </span>
                    ) : null}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/* ---------- Full: every step, and how it was measured ---------- */

export function StepTables({ block, stairs }: { block: SignalTest; stairs: readonly SignalStair[] }) {
  return (
    <div className="grid gap-x-8 gap-y-5 lg:grid-cols-2 2xl:grid-cols-3" data-step-tables="">
      {stairs.map((s) => (
        <div key={s.horizonDays} className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[18rem] font-mono text-[11px] tabular-nums">
            <caption className="pb-1 text-left font-sans text-caption text-content-muted">{horizonWords(s.horizonDays)} later</caption>
            <thead>
              <tr className="text-right font-sans text-content-muted">
                <th scope="col" className="pr-2 text-left font-normal">Step</th>
                <th scope="col" className="pr-2 font-normal">Rows</th>
                <th scope="col" className="pr-2 font-normal">Days</th>
                <th scope="col" className="pr-2 font-normal">Mean %</th>
                <th scope="col" className="pr-2 font-normal">Median %</th>
                <th scope="col" className="font-normal">Share up</th>
              </tr>
            </thead>
            <tbody>
              {s.bars.map((b) => (
                <tr key={b.bucket} className="text-right text-content-primary" data-step={b.bucket}>
                  <th scope="row" className="pr-2 text-left font-normal">{b.bucket}</th>
                  <td className="pr-2">{n(b.observations)}</td>
                  <td className="pr-2">{n(b.dates)}</td>
                  {b.meanForwardReturn !== null && b.medianForwardReturn !== null && b.hitRate !== null ? (
                    <>
                      <td className="pr-2">{signed(b.meanForwardReturn)}</td>
                      <td className="pr-2">{signed(b.medianForwardReturn)}</td>
                      <td>{Math.round(b.hitRate * 100)}%</td>
                    </>
                  ) : (
                    // One reason covers the step's three statistics together.
                    <td colSpan={3} className="font-sans"><Missing reason={signalWhy(block, signalKeys.stats(s.horizonDays, b.bucket))} subject={`Step ${b.bucket}, ${horizonWords(s.horizonDays)}`} /></td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  )
}

export function SignalMethod({ method }: { method: Readonly<Record<string, string | number>> }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4" data-signal-method="">
      {methodFacts(method).map((f) => (
        <div key={f.key} className="min-w-0 space-y-1">
          <dt className="text-caption text-content-muted">{f.label}</dt>
          <dd className="text-body-sm text-content-primary">{f.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * Block 7 of a signal test: the lag used, the percentile from past values only and the
 * separate windows per horizon (decision 6, condition 1 of ENG-339). Served values only;
 * a missing one is the dashed mark with its reason written beside it.
 */
export function SignalDataFacts({ facts }: { facts: readonly SignalDataFact[] }) {
  return (
    <dl className="flex flex-wrap gap-x-8 gap-y-4" data-signal-data-facts="">
      {facts.map((f) => (
        <div key={f.key} className="min-w-0 space-y-1" data-signal-data-fact={f.key}>
          <dt className="text-caption text-content-muted">{f.key === 'windows' ? <Term term="Separate windows">{f.label}</Term> : f.label}</dt>
          <dd className="text-body-sm text-content-primary">
            {f.value !== null ? <span className={cn(f.key === 'windows' && 'font-mono text-[13px]')}>{f.value}</span> : <Missing reason={f.reason ?? 'not_recorded'} subject={f.label} />}
            {f.note ? <span className="block text-caption text-content-muted" data-signal-data-note="">{f.note}</span> : null}
            {f.horizons ? (
              <span className="mt-1 block space-y-0.5 font-mono text-caption text-content-secondary" data-signal-data-rows="">
                {f.horizons.map((h) => (
                  <span key={h.horizonDays} className="block">
                    {horizonWords(h.horizonDays)}: {n(h.windows)} {h.windows === 1 ? 'window' : 'windows'}{h.observations !== null ? ` from ${n(h.observations)} rows` : ''}
                  </span>
                ))}
              </span>
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** The ranges the block names as not served, one mark per reason, never a whisker drawn from nothing. */
export function SignalRanges({ block }: { block: SignalTest }) {
  const named = [[signalKeys.barInterval, 'the steps'], [signalKeys.icInterval, 'the rank IC'], [signalKeys.spreadInterval, 'top − bottom']] as const
  const byReason = new Map<string, string[]>()
  for (const [key, what] of named) {
    const reason = block.unavailable[key]
    if (reason) byReason.set(reason, [...(byReason.get(reason) ?? []), what])
  }
  if (!byReason.size) return null
  return (
    <div className="space-y-1" data-signal-ranges="">
      {[...byReason].map(([reason, what]) => (
        <p key={reason} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-content-muted">
          <MissingValue variant="label" reason={reasonWord(reason)} detail={reasonText(reason)} subject={`Ranges around ${what.join(', ')}`} />
          <span>
            Ranges around{' '}
            {what.map((w, k) => (
              <Fragment key={w}>
                {k ? (k === what.length - 1 ? ' and ' : ', ') : ''}
                {w}
              </Fragment>
            ))}
          </span>
        </p>
      ))}
    </div>
  )
}

/** A layer this run did not exercise: one plain line in the place of its parts (plan §2, row 16). */
export function NotExercised({ layer, words }: { layer: string; words: string }) {
  return (
    <p className="text-body-sm text-content-secondary" data-does-not-apply={layer}>
      {words}
    </p>
  )
}
