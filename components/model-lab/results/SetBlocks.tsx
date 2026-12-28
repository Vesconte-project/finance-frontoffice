import Link from 'next/link'
import BlockFrame from '@/components/model-lab/frame/BlockFrame'
import BeingBuilt, { BeingBuiltCell } from '@/components/ui/BeingBuilt'
import MissingValue from '@/components/ui/MissingValue'
import { MISSING_REASON } from '@/lib/missing-value'
import type { SetResults, TestResults, Variant } from '@/lib/model-lab/contract'
import { boardElement } from '@/lib/model-lab/board-elements'
import { inCalendarDays } from '@/lib/model-lab/calendar-days'
import { familyColor } from '@/lib/model-lab/frame'
import { formatDay } from '@/lib/format-date'
import { reasonText, reasonWord, shortVariant } from '@/lib/model-lab/results'
import { fallText, percentText, periodsView, type PeriodsView, pointsBySetting, pointsText, servedFall, signTone, symmetricScale, variantScatter, why, type SettingGrid } from '@/lib/model-lab/results-view'
import { countText, periodCountText } from '@/lib/model-lab/test-periods'
import { cn } from '@/lib/utils'
import { GlyphMark, KeptRing, toneClass } from './marks'

/*
 * The round-3 RunSet parts: the kept variant's card, the grid by setting (one cell per
 * variant, its points and Sharpe as served), every variant against its worst fall, what each
 * setting changed and whether the pick could be luck. Each variant's worst fall is the served
 * `variants[].worst_fall` (ENG-374), never derived; the luck numbers are internal-plan only.
 */

/** Which settings a variant ran with, in words: "Buy ≥ 55% · Smoothing 5 days". */
export function variantSettings(results: Pick<TestResults, 'dimensions'>, v: Variant): string {
  return results.dimensions.map((dim) => {
    const i = dim.values.findIndex((x) => x === v.values[dim.id])
    return `${dim.label} ${dim.labels[i] ?? String(v.values[dim.id] ?? '')}`.trim()
  }).join(' · ')
}

/** The kept (or leading) variant, its settings and served points, and its worst fall when served. */
export function KeptCard({ results, variant, kept, keptAt, pickedAfter }: {
  results: TestResults
  variant: Variant
  kept: boolean
  keptAt: string | null
  pickedAfter: boolean | null
}) {
  const p = variant.excessPoints
  const fall = servedFall(variant)
  return (
    <section aria-label="Kept variant" className="grid gap-5 rounded-md border border-[var(--line)] bg-[var(--surface)] px-6 py-5 md:grid-cols-[minmax(0,1fr)_auto_auto_10.5rem] md:items-center" data-kept-card="" {...boardElement('variants.kept-card')}>
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-caption text-content-secondary">
          {kept ? <><KeptRing />{`Kept${keptAt ? ` ${formatDay(keptAt) ?? ''}` : ''}`}</> : 'Not kept yet'}
        </p>
        <h2 className="mt-1.5 text-xl text-content-primary">{`Variant ${variant.id.replace(/^v0*/, '')}`}</h2>
        <p className="mt-1 text-body-sm text-content-secondary">{variantSettings(results, variant)}</p>
      </div>
      <p className={cn('font-mono text-[2rem] leading-none tabular-nums', toneClass(signTone(p)))} data-kept-points="">
        {p === null ? <MissingValue variant="label" reason={reasonWord(variant.unavailable.excessPoints)} detail={reasonText(variant.unavailable.excessPoints, variant)} subject="Points ahead" /> : pointsText(p)}
      </p>
      <p className="text-caption text-content-secondary">
        Worst fall
        <span className="mt-0.5 block font-mono text-body-sm tabular-nums text-content-primary">{fall.kind === 'being-built' ? <BeingBuiltCell subject="Worst fall" width={64} height={18} /> : fall.kind === 'missing' ? <MissingValue variant="label" reason={fall.word} detail={fall.detail} subject="Worst fall" /> : <span data-kept-fall="">{fallText(fall.value)}</span>}</span>
      </p>
      <ul className="space-y-2 text-body-sm text-content-primary">
        <li className="flex items-center gap-2"><BeingBuiltCell subject="Rank among the variants" width={150} height={20} /></li>
        <li className="flex items-center gap-2"><BeingBuiltCell subject="Its nearest neighbour" width={150} height={20} /></li>
        {pickedAfter === null ? null : (
          <li className="flex items-center gap-2" data-picked-after={pickedAfter ? 'yes' : 'no'}>
            <GlyphMark glyph={pickedAfter ? 'unclear' : 'holds'} />
            {pickedAfter ? 'Picked after results' : 'Picked before results'}
          </li>
        )}
      </ul>
    </section>
  )
}

/**
 * The test periods a variant was scored on, for its cell only when some were left out (ENG-1570): the
 * cells are read against each other. `counted`: the set has counts, so a variant without one says why.
 */
function cellPeriods(v: Variant, counted: boolean): PeriodsView | null {
  const view = counted ? periodsView(v) : null
  return view?.kind === 'value' && !view.periods.leftOut ? null : view
}

/** `compact`: a narrow cell holds the two numbers alone, able to break between them so they never widen the grid; the grid's caption names them. */
function CellPeriods({ variant: v, counted, compact }: { variant: Variant; counted: boolean; compact: boolean }) {
  const view = cellPeriods(v, counted)
  if (!view) return null
  if (compact) {
    return (
      <span className="mt-1 block font-mono text-[12px] leading-4 text-content-secondary" data-grid-periods="">
        {view.kind === 'missing' ? <MissingValue reason={view.why.word} detail={view.why.detail} subject={`${v.id} test periods`} /> : (
          <>
            <span aria-hidden="true">{countText(view.periods.scored)}/<wbr />{countText(view.periods.planned)}</span>
            <span className="sr-only">{`${periodCountText(view.periods)} test periods scored`}</span>
          </>
        )}
      </span>
    )
  }
  return (
    <span className="mt-1 block text-[12px] leading-4 text-content-secondary" data-grid-periods="">
      {view.kind === 'value' ? <><span className="whitespace-nowrap font-mono">{periodCountText(view.periods)}</span> periods</> : <>Periods <MissingValue variant="label" reason={view.why.word} detail={view.why.detail} subject={`${v.id} test periods`} /></>}
    </span>
  )
}

/** "By setting": rows the first setting's values, columns the others'; each cell one variant. */
export function SettingGridView({ grid, results, keptId, benchmark, family, href }: {
  grid: SettingGrid | null
  results: TestResults
  keptId: string | null
  benchmark: string
  family: string | null
  href: (variantId: string) => string
}) {
  if (!grid) return <BeingBuilt size="block" height={420} label="By setting" headingLevel="h2" element="variants.by-setting">Each variant’s points ahead, laid out by its settings.</BeingBuilt>
  const scale = symmetricScale(results.variants.map((v) => v.excessPoints), 5)
  const compact = grid.columns.length > 4
  const counted = results.variants.some((v) => v.testPeriods)
  // Many columns: each header names only its values, and one caption names the settings.
  const others = results.dimensions.filter((dim) => dim.id !== grid.rows.dim.id)
  const valueLines = (values: Readonly<Record<string, unknown>>) => others.map((dim) => dim.labels[dim.values.findIndex((x) => x === values[dim.id])] ?? String(values[dim.id]))
  return (
    <section aria-label="By setting" className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-6 py-5" data-setting-grid="" {...boardElement('variants.by-setting')}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-card-title text-content-primary">By setting</h2>
        <p className="text-caption text-content-secondary">{`pts ahead of ${benchmark} after costs · bars −${scale} to +${scale}`}</p>
      </div>
      {compact ? (
        <p className="mt-1 text-caption text-content-secondary" data-grid-columns="">
          {`Columns: ${others.map((dim) => dim.label).join(' · ')}`}
          {results.variants.some((v) => cellPeriods(v, counted)) ? <span className="block" data-grid-periods-key="">Last line: test periods scored / planned</span> : null}
        </p>
      ) : null}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full border-separate border-spacing-2 text-body-sm">
          <thead>
            <tr>
              <th scope="col" className="text-left align-bottom text-caption font-normal text-content-secondary">{compact ? grid.rows.dim.label : <span className="sr-only">{grid.rows.dim.label}</span>}</th>
              {grid.columns.map((c) => (
                <th key={c.key} scope="col" className="text-left align-bottom text-caption font-normal text-content-secondary">
                  {compact ? valueLines(c.values).map((l, i) => <span key={i} className="block w-max max-w-[9rem] font-mono text-[12px]">{l}</span>) : c.lines.map((l) => <span key={l} className="block">{l}</span>)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.cells.map((row, i) => (
              <tr key={grid.rows.labels[i] ?? i}>
                <th scope="row" className={cn('pr-2 text-left font-normal text-content-primary', compact && inCalendarDays(grid.rows.dim.id) && 'min-w-[7rem]')}>{compact ? grid.rows.labels[i] : `${grid.rows.dim.label} ${grid.rows.labels[i] ?? ''}`}</th>
                {row.map((cell) => {
                  const v = cell.variant
                  if (!v) {
                    return (
                      <td key={cell.key} className={cn('rounded-md border border-dashed border-[var(--line)] align-top text-caption text-content-muted', compact ? 'px-2 py-2' : 'px-3 py-2.5')} data-grid-cell="empty">
                        {cell.failed ? <MissingValue variant="label" tip reason={MISSING_REASON.notCalculated} detail={cell.why ?? 'This variant has no result.'} subject="Variant" /> : 'Not asked'}
                      </td>
                    )
                  }
                  const kept = v.id === keptId
                  const share = v.excessPoints === null ? 0 : Math.min(1, Math.abs(v.excessPoints) / scale)
                  return (
                    <td key={cell.key} className={cn('rounded-md border align-top', compact ? 'px-2 py-2' : 'px-3 py-2.5', kept ? 'border-[var(--accent)]' : 'border-[var(--line)]')} data-grid-cell={v.id}>
                      <Link href={href(v.id)} className="block min-w-0">
                        <span className="flex items-center justify-between gap-1 text-caption text-content-secondary">
                          <span className="font-mono">{v.id}</span>
                          {kept ? <span className="inline-flex items-center gap-1"><KeptRing size={8} />{compact ? <span className="sr-only">Kept</span> : 'Kept'}</span> : null}
                        </span>
                        <span className={cn('mt-1 block font-mono tabular-nums', compact ? 'text-[13px]' : 'text-base', toneClass(signTone(v.excessPoints)))} data-grid-points="">
                          {v.excessPoints === null ? <MissingValue reason={reasonWord(v.unavailable.excessPoints)} detail={reasonText(v.unavailable.excessPoints, v)} subject={`${v.id} points ahead`} /> : compact ? pointsText(v.excessPoints).replace(' pts', '') : pointsText(v.excessPoints)}
                        </span>
                        <span aria-hidden="true" className="mt-1.5 block h-[3px] rounded-[1px]" style={{ width: `${share * 100}%`, background: v.excessPoints !== null && v.excessPoints < 0 ? 'var(--down)' : familyColor(family) }} />
                        {compact ? null : <span className="mt-2 block font-mono text-[12px] text-content-secondary" data-grid-sharpe="">{v.sharpe === null ? <>Sharpe <MissingValue reason={reasonWord(v.unavailable.sharpe)} detail={reasonText(v.unavailable.sharpe, v)} subject={`${v.id} Sharpe`} /></> : `Sharpe ${v.sharpe.toFixed(2)}`}</span>}
                        <CellPeriods variant={v} counted={counted} compact={compact} />
                      </Link>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/**
 * "Every variant" (round-3 RunSet): each variant's served points ahead (up) against its served
 * worst fall (right is milder), the kept one ringed, each dot a link to its variant. When the
 * last compared setting has two values, one is a filled dot and the other an open one, keyed
 * below. A variant without either value stays off the plot, listed with its reason.
 */
export function EveryVariant({ results, keptId, family, href }: { results: TestResults; keptId: string | null; family: string | null; href: (variantId: string) => string }) {
  const s = variantScatter(results)
  if (s.notServed) return <BeingBuilt size="chart" height={340} label="Every variant" headingLevel="h2" element="variants.scatter">Each variant’s points ahead against its worst fall.</BeingBuilt>
  const short = shortVariant
  const split = results.dimensions.at(-1)
  const pair = split && split.values.length === 2 ? split : null
  const open = (v: Variant) => !!pair && v.values[pair.id] === pair.values[0]
  /** The setting the filled or open dot shows, in the legend's words, for the dot's name. */
  const setting = (v: Variant) => {
    if (!pair) return ''
    const at = pair.values.indexOf(v.values[pair.id] as never)
    return `, ${pair.label} ${at >= 0 ? (pair.labels[at] ?? String(pair.values[at])) : String(v.values[pair.id])}`
  }
  const [f0, f1] = [s.fallTicks[0], s.fallTicks[s.fallTicks.length - 1]]
  const [p0, p1] = [s.pointsTicks[0], s.pointsTicks[s.pointsTicks.length - 1]]
  const xOf = (f: number) => `${((f - f0) / (f1 - f0)) * 100}%`
  const yOf = (p: number) => `${(1 - (p - p0) / (p1 - p0)) * 100}%`
  return (
    <section aria-label="Every variant" className="h-full rounded-md border border-[var(--line)] bg-[var(--surface)] px-6 py-5" data-every-variant="" {...boardElement('variants.scatter')}>
      <h2 className="text-card-title text-content-primary">Every variant</h2>
      <p aria-hidden="true" className="mt-3 font-mono text-[12px] text-content-secondary">pts</p>
      <div className="mt-1 grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-2">
        <div aria-hidden="true" className="relative h-[220px] font-mono text-[12px] text-content-secondary">
          {s.pointsTicks.map((t) => <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: yOf(t) }}>{t > 0 ? `+${t}` : t < 0 ? `−${Math.abs(t)}` : '0'}</span>)}
        </div>
        <div className="relative h-[220px] border-b border-l border-[var(--line)]" role="group" aria-label={`Points ahead against worst fall, ${s.dots.length} variants`}>
          {s.pointsTicks.map((t) => <span key={t} aria-hidden="true" className={cn('absolute inset-x-0 border-t', t === 0 ? 'border-[var(--line-strong)]' : 'border-[var(--line-soft,var(--line))]')} style={{ top: yOf(t) }} />)}
          {s.dots.map((d) => {
            const kept = d.variant.id === keptId
            const color = d.points < 0 ? 'var(--down)' : familyColor(family)
            return (
              <Link
                key={d.variant.id}
                href={href(d.variant.id)}
                aria-label={`${short(d.variant.id)}${kept ? ', kept' : ''}${setting(d.variant)}: ${pointsText(d.points)}, worst fall ${fallText(d.fall)}`}
                title={`${short(d.variant.id)}: ${pointsText(d.points)}, worst fall ${fallText(d.fall)}`}
                className="absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                style={{ left: xOf(d.fall), top: yOf(d.points) }}
                data-scatter-dot={d.variant.id}
              >
                <span aria-hidden="true" className={cn('block rounded-full', kept ? 'h-3.5 w-3.5 border-2 border-[var(--accent)] p-[1px]' : 'h-2.5 w-2.5')}>
                  <span className="block h-full w-full rounded-full border" style={{ borderColor: color, background: open(d.variant) ? 'transparent' : color }} />
                </span>
              </Link>
            )
          })}
        </div>
        <span />
        <div aria-hidden="true" className="relative mt-1 h-4 font-mono text-[12px] text-content-secondary">
          {s.fallTicks.map((t, i) => <span key={t} className={cn('absolute', i === 0 ? '' : i === s.fallTicks.length - 1 ? '-translate-x-full' : '-translate-x-1/2')} style={{ left: xOf(t) }}>{t < 0 ? fallText(t, s.fallDigits) : '0%'}</span>)}
        </div>
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-content-secondary">
        <span>Worst fall · right is milder</span>
        {pair ? (
          <>
            <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: familyColor(family) }} />{`${pair.label} ${pair.labels[1] ?? String(pair.values[1])}`}</span>
            <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full border" style={{ borderColor: familyColor(family) }} />{pair.labels[0] ?? String(pair.values[0])}</span>
          </>
        ) : null}
        {keptId ? <span className="inline-flex items-center gap-1.5"><KeptRing size={10} />Kept</span> : null}
      </p>
      {s.missing.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-caption text-content-secondary" aria-label="Not placed" data-scatter-missing="">
          {s.missing.map((m) => (
            <li key={m.variant.id} className="inline-flex items-center gap-1.5" data-scatter-missing-variant={m.variant.id}>
              <span className="font-mono">{short(m.variant.id)}</span>
              <MissingValue variant="label" reason={m.word} detail={m.detail} subject={`${short(m.variant.id)} ${m.part === 'fall' ? 'worst fall' : 'points ahead'}`} />
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

/** "What each setting changed": each setting value's served points, one dot per variant, on one scale. */
export function SettingDots({ results, family }: { results: TestResults; family: string | null }) {
  const groups = pointsBySetting(results)
  const all = groups.flatMap((g) => g.values.flatMap((x) => x.points))
  const scale = symmetricScale(all, 5)
  return (
    <section aria-label="What each setting changed" className="h-full rounded-md border border-[var(--line)] bg-[var(--surface)] px-6 py-5" data-setting-dots="" {...boardElement('variants.setting-changed')}>
      <h2 className="text-card-title text-content-primary">What each setting changed</h2>
      <div className="mt-3 space-y-3">
        {groups.map((g) => (
          <div key={g.dim.id}>
            <p className="text-body-sm text-content-primary">{g.dim.label}</p>
            <ul className="mt-1 space-y-1">
              {g.values.map((x) => (
                <li key={x.label} className="grid grid-cols-[5.5rem_minmax(0,1fr)] md:grid-cols-[8rem_minmax(0,1fr)] items-center gap-3 text-caption text-content-secondary" data-setting-value={x.label}>
                  <span className="min-w-0 break-words">{x.label}</span>
                  <span aria-label={`${x.points.length} variants: ${x.points.map((p) => pointsText(p)).join(', ')}`} role="img" className="relative block h-3">
                    <span aria-hidden="true" className="absolute inset-y-0 left-1/2 border-l border-[var(--line-strong)]" />
                    <span aria-hidden="true" className="absolute inset-x-0 top-1/2 border-t border-[var(--line)]" />
                    {x.points.map((p, i) => (
                      <span key={i} aria-hidden="true" className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${50 + (p / scale) * 50}%`, background: p < 0 ? 'var(--down)' : familyColor(family) }} />
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-4 text-caption text-content-secondary">{`Each dot is one variant’s pts · −${scale} to +${scale}`}</p>
    </section>
  )
}

/** "Could the pick be luck?": fluke chance, the joint bar and picking as you go; internal plan only. */
export function PickLuck({ set, locked, reason, setReason = null }: { set: SetResults | null; locked: boolean; reason: string | null; setReason?: string | null }) {
  const fluke = set?.overfitProbability ?? null
  const bar = set?.jointBar ?? null
  const forward = set?.pickedForward?.netReturn.point ?? null
  // Each part's served reason in its own words (the set's, or the whole set results' when absent); "Not run" only with none.
  const missing = (key: 'overfitProbability' | 'jointBar' | 'pickedForward') => why(set ? set.unavailable[key] : setReason, 'Not run')
  // Picking as you go ran but served no point: no reason is served for that, so it is not known.
  const forwardMissing = set?.pickedForward ? { word: MISSING_REASON.notKnown, detail: undefined } : missing('pickedForward')
  return (
    <div {...boardElement('variants.pick-luck')} data-result-block="honesty.set_results">
      <BlockFrame title="Could the pick be luck?" state={locked ? 'locked' : 'ok'} reason={reason} plan="internal" structure={{ columns: ['Fluke chance', 'Luck line, best Sharpe', 'Picking as you go'] }} level={2}>
        <dl className="grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-caption text-content-secondary">Fluke chance</dt>
            <dd className="mt-1 font-mono text-xl tabular-nums text-content-primary">{fluke ? `${Math.round(fluke.probability * 100)}%` : <MissingValue variant="label" reason={missing('overfitProbability').word} detail={missing('overfitProbability').detail} subject="Fluke chance" />}</dd>
          </div>
          <div>
            <dt className="text-caption text-content-secondary">Luck line, best Sharpe</dt>
            <dd className="mt-1 font-mono text-xl tabular-nums text-content-primary">{bar ? `${bar.bestSharpe.toFixed(2)} vs ${bar.barSharpe.toFixed(2)}` : <MissingValue variant="label" reason={missing('jointBar').word} detail={missing('jointBar').detail} subject="Luck line" />}</dd>
          </div>
          <div>
            <dt className="text-caption text-content-secondary">Picking as you go</dt>
            <dd className={cn('mt-1 font-mono text-xl tabular-nums', toneClass(signTone(forward)))}>{forward === null ? <MissingValue variant="label" reason={forwardMissing.word} detail={forwardMissing.detail} subject="Picking as you go" /> : percentText(forward)}</dd>
          </div>
        </dl>
      </BlockFrame>
    </div>
  )
}
