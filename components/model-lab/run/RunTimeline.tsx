'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { growthText } from '../EquityChart'
import { formatFullDay, formatMonthYearTick } from '@/lib/format-date'

/** `end`: the served total for the line's end label, so the chart and the headline read one figure. */
export type TimelineLine = Readonly<{ name: string; series: readonly number[]; color: string; dash?: string; width?: number; end?: string }>

type Props = Readonly<{
  dates: readonly string[]
  /** Growth lines from a start of 1: net first, then the others. */
  lines: readonly TimelineLine[]
  /** 0 or negative fractions, one per date; null when not served (its place keeps a dashed note outside). */
  drawdown: readonly number[] | null
  /** The benchmark's fall below its own last high, drawn as an outline over `drawdown`; shape only, no figure. */
  benchmarkDrawdown?: Readonly<{ name: string; series: readonly number[] }> | null
  /** 0 to 1 (or more with leverage), one per date. */
  exposure: readonly number[] | null
  label: string
}>

const T = 10
const EQ = 210
const GAP = 22
const UW = 72
const EX = 30
const B = 24
const MINUS = '−'

const pctText = (fraction: number, digits = 1) => {
  const text = (Math.abs(fraction) * 100).toFixed(digits)
  return `${fraction < 0 && Number(text) !== 0 ? MINUS : ''}${text}%`
}

/**
 * Growth ticks for a log axis: nice percentage steps while the range is narrow (a log
 * axis is then nearly linear), doublings and halvings once the range spans more than 2.5×.
 */
export function logTicks(min: number, max: number): number[] {
  if (max / min <= 2.5) {
    const step = niceStep(Math.max((max - min) * 100, 0.5))
    const out: number[] = []
    for (let p = Math.ceil(((min - 1) * 100) / step) * step; p <= (max - 1) * 100 + 1e-9; p += step) out.push(1 + p / 100)
    return out
  }
  const lo = Math.ceil(Math.log2(min))
  const hi = Math.floor(Math.log2(max))
  const every = Math.max(1, Math.ceil((hi - lo + 1) / 6))
  const out: number[] = []
  for (let k = lo; k <= hi; k++) if (k % every === 0) out.push(Math.pow(2, k))
  return out.length ? out : [1]
}

function niceStep(span: number): number {
  const raw = span / 4
  const pow = Math.pow(10, Math.floor(Math.log10(raw)))
  for (const m of [1, 2, 2.5, 5, 10]) if (m * pow >= raw) return m * pow
  return 10 * pow
}

/**
 * A run's path on one time axis (frame §4.1, P1/P3/P4/D1/D2): growth after costs
 * against the benchmark with the before-costs line, the fall below the last high
 * as an area under it (the benchmark's own fall as an outline), and the share
 * invested as a strip at the foot. Every panel reads the same day under the
 * crosshair, by pointer, touch or arrow keys.
 *
 * Growth sits on a log axis, so equal moves read as equal heights over a long run.
 * Each line is rebased once, at the first day all of them share, so they start
 * together; the ticks and the readout stay in percent from that day. The end
 * labels keep the served totals, so the chart and the headline read one figure.
 */
export default function RunTimeline({ dates, lines: served, drawdown, benchmarkDrawdown = null, exposure, label }: Props) {
  const [hover, setHover] = useState<number | null>(null)
  const [width, setWidth] = useState(760)
  const ref = useRef<HTMLDivElement>(null)
  const descId = useId()
  const n = dates.length

  useEffect(() => {
    const box = ref.current
    if (!box || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))))
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  if (n === 0 || served.length === 0) return null

  const lines = served.map((l) => {
    const base = l.series[0]
    return base > 0 && base !== 1 ? { ...l, series: l.series.map((v) => v / base) } : l
  })
  const narrow = width < 480
  const FLOOR = 0.01
  const all = lines.flatMap((l) => l.series).map((v) => Math.max(FLOOR, v))
  const lo = Math.log(Math.min(1, ...all))
  const hi = Math.log(Math.max(1, ...all))
  const pad = (hi - lo || 0.02) * 0.06
  const min = lo - pad
  const max = hi + pad
  const grid = logTicks(Math.exp(min), Math.exp(max))

  const benchFall = benchmarkDrawdown && benchmarkDrawdown.series.length === n ? benchmarkDrawdown.series : null
  const deepest = drawdown ? Math.min(...drawdown, ...(benchFall ?? []), -0.0001) : -0.0001
  const ddStep = niceStep(Math.abs(deepest) * 100) / 100
  const ddFloor = -Math.ceil(Math.abs(deepest) / ddStep) * ddStep
  const L = Math.max(52, Math.max(...grid.map((v) => growthText(v).length), pctText(ddFloor, 0).length) * 7 + 12)
  const R = Math.max(narrow ? 64 : 80, Math.max(...lines.map((l) => (l.end ?? growthText(l.series[n - 1])).length)) * 7 + 24)
  const x = (i: number) => L + (n > 1 ? i / (n - 1) : 0.5) * (width - L - R)
  const y = (v: number) => T + (1 - (Math.log(Math.max(FLOOR, v)) - min) / (max - min)) * EQ
  const uwTop = T + EQ + GAP
  const yUw = (v: number) => uwTop + (v / ddFloor) * UW
  const exTop = uwTop + (drawdown ? UW + GAP : 0)
  const exMax = exposure ? Math.max(1, ...exposure) : 1
  const yEx = (v: number) => exTop + EX - (v / exMax) * EX
  const height = exTop + (exposure ? EX : 0) + B
  const tickCount = narrow ? 3 : 6
  const ticks = [...new Set(Array.from({ length: tickCount }, (_, k) => Math.round((k / (tickCount - 1)) * (n - 1))))]

  const ends = lines.map((l, index) => ({ index, at: y(l.series[n - 1]) })).sort((a, b) => a.at - b.at)
  for (let k = 1; k < ends.length; k++) if (ends[k].at - ends[k - 1].at < 14) ends[k].at = ends[k - 1].at + 14
  const endAt = new Map(ends.map((e) => [e.index, e.at]))

  const path = (values: readonly number[], fy: (v: number) => number) => values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${fy(v).toFixed(1)}`).join(' ')
  const area = (values: readonly number[], fy: (v: number) => number, base: number) => `${path(values, fy)} L${x(n - 1).toFixed(1)} ${base} L${x(0).toFixed(1)} ${base} Z`

  function pick(clientX: number) {
    const box = ref.current?.getBoundingClientRect()
    if (!box) return
    setHover(Math.max(0, Math.min(n - 1, Math.round(((clientX - box.left - L) / (width - L - R)) * (n - 1)))))
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const at = hover ?? n - 1
    const jump = event.shiftKey ? 20 : 1
    const next = event.key === 'ArrowLeft' ? Math.max(0, at - jump) : event.key === 'ArrowRight' ? Math.min(n - 1, at + jump) : event.key === 'Home' ? 0 : event.key === 'End' ? n - 1 : null
    if (event.key === 'Escape') setHover(null)
    if (next !== null) {
      event.preventDefault()
      setHover(next)
    }
  }

  const left = hover === null ? 0 : x(hover)
  const tipOnLeft = hover !== null && left > width / 2
  const worst = drawdown ? drawdown.indexOf(Math.min(...drawdown)) : -1

  return (
    <div className="space-y-2">
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-caption text-content-secondary" aria-label="Lines">
        {lines.map((l) => (
          <li key={l.name} className="inline-flex items-center gap-2">
            <svg width="26" height="12" aria-hidden="true" className="shrink-0"><line x1="0" x2="26" y1="6" y2="6" stroke={l.color} strokeWidth={l.width ?? 2} strokeDasharray={l.dash} /></svg>
            {l.name}
          </li>
        ))}
        {drawdown ? (
          <li className="inline-flex items-center gap-2">
            <svg width="14" height="12" aria-hidden="true" className="shrink-0"><rect x="0" y="2" width="14" height="8" fill="var(--text-muted)" fillOpacity="0.12" stroke="var(--down)" strokeWidth="1" /></svg>
            Below its last high
          </li>
        ) : null}
        {drawdown && benchFall ? (
          <li className="inline-flex items-center gap-2">
            <svg width="14" height="12" aria-hidden="true" className="shrink-0"><rect x="0.5" y="2.5" width="13" height="7" fill="none" stroke="var(--text-muted)" strokeWidth="1" strokeDasharray="3 2" /></svg>
            {benchmarkDrawdown!.name} below its high
          </li>
        ) : null}
        {exposure ? (
          <li className="inline-flex items-center gap-2">
            <svg width="14" height="12" aria-hidden="true" className="shrink-0"><rect x="0" y="2" width="14" height="8" fill="var(--text-muted)" fillOpacity="0.28" stroke="var(--text-muted)" strokeWidth="1" /></svg>
            Invested
          </li>
        ) : null}
      </ul>
      <div
        ref={ref}
        className="relative touch-pan-y rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        tabIndex={0}
        role="group"
        aria-label={`${label}. Arrow keys read each day.`}
        onPointerDown={(e) => pick(e.clientX)}
        onPointerMove={(e) => pick(e.clientX)}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse') setHover(null) }}
        onKeyDown={onKey}
        onFocus={() => setHover((h) => h ?? n - 1)}
        onBlur={() => setHover(null)}
        data-run-timeline=""
      >
        <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={label} data-axis="log" aria-describedby={descId} className="block max-w-full">
          {grid.map((v) => (
            <g key={v}>
              <line x1={L} x2={width - R} y1={y(v)} y2={y(v)} stroke={Math.abs(v - 1) < 1e-9 ? 'var(--line-strong)' : 'var(--line-soft, var(--line))'} />
              <text x={L - 6} y={y(v) + 4} textAnchor="end" className="fill-[var(--text-muted)] font-mono text-[11px]">{growthText(v)}</text>
            </g>
          ))}
          {lines.map((l, index) => {
            const end = l.series[n - 1]
            const at = endAt.get(index) ?? y(end)
            return (
              <g key={l.name}>
                <path d={path(l.series, y)} fill="none" stroke={l.color} strokeWidth={l.width ?? 2} strokeDasharray={l.dash} strokeLinejoin="round" strokeLinecap="round" />
                <circle cx={x(n - 1)} cy={y(end)} r="3" fill={l.color} stroke="var(--surface)" strokeWidth="1.5" />
                {Math.abs(at - y(end)) > 2 ? <line x1={x(n - 1) + 4} y1={y(end)} x2={width - R + 6} y2={at} stroke={l.color} strokeWidth="1" /> : null}
                <line x1={width - R + 6} x2={width - R + 18} y1={at} y2={at} stroke={l.color} strokeWidth="2" strokeDasharray={l.dash} />
                <text x={width - R + 22} y={at + 4} className="fill-[var(--text)] font-mono text-[11px]">{l.end ?? growthText(end)}</text>
              </g>
            )
          })}

          {drawdown ? (
            <g data-underwater="">
              <line x1={L} x2={width - R} y1={uwTop} y2={uwTop} stroke="var(--line-strong)" />
              <line x1={L} x2={width - R} y1={yUw(ddFloor)} y2={yUw(ddFloor)} stroke="var(--line-soft, var(--line))" />
              <text x={L - 6} y={uwTop + 4} textAnchor="end" className="fill-[var(--text-muted)] font-mono text-[11px]">0%</text>
              <text x={L - 6} y={yUw(ddFloor) + 4} textAnchor="end" className="fill-[var(--text-muted)] font-mono text-[11px]">{pctText(ddFloor, 0)}</text>
              <path d={area(drawdown, yUw, uwTop)} fill="var(--text-muted)" fillOpacity="0.12" stroke="none" />
              <path d={path(drawdown, yUw)} fill="none" stroke="var(--down)" strokeWidth="1" />
              {benchFall ? <path d={path(benchFall, yUw)} fill="none" stroke="var(--text-muted)" strokeWidth="1.2" strokeDasharray="3 2" data-benchmark-underwater="" /> : null}
              {worst >= 0 ? (
                <g>
                  <circle cx={x(worst)} cy={yUw(drawdown[worst])} r="3" fill="var(--down)" stroke="var(--surface)" strokeWidth="1.5" />
                  <text x={width - R + 6} y={yUw(drawdown[worst]) + 4} className="fill-[var(--text)] font-mono text-[11px]">{pctText(drawdown[worst])}</text>
                </g>
              ) : null}
            </g>
          ) : null}

          {exposure ? (
            <g data-exposure="">
              <line x1={L} x2={width - R} y1={exTop + EX} y2={exTop + EX} stroke="var(--line-strong)" />
              <line x1={L} x2={width - R} y1={yEx(1)} y2={yEx(1)} stroke="var(--line-soft, var(--line))" strokeDasharray="2 3" />
              <text x={L - 6} y={yEx(1) + 4} textAnchor="end" className="fill-[var(--text-muted)] font-mono text-[11px]">100%</text>
              <text x={L - 6} y={exTop + EX + 3} textAnchor="end" className="fill-[var(--text-muted)] font-mono text-[11px]">0%</text>
              <path d={area(exposure, yEx, exTop + EX)} fill="var(--text-muted)" fillOpacity="0.28" stroke="none" />
              <path d={exposure.map((v, i) => `${i ? 'H' + x(i).toFixed(1) + ' V' : 'M' + x(0).toFixed(1) + ' '}${yEx(v).toFixed(1)}`).join(' ')} fill="none" stroke="var(--text-muted)" strokeWidth="1" />
            </g>
          ) : null}

          {ticks.map((i) => (
            <text key={i} x={x(i)} y={height - 6} textAnchor={i === 0 && n > 1 ? 'start' : i === n - 1 && n > 1 ? 'end' : 'middle'} className="fill-[var(--text-muted)] text-[11px]">
              {formatMonthYearTick(dates[i]) ?? ''}
            </text>
          ))}
          {hover !== null ? <line x1={x(hover)} x2={x(hover)} y1={T} y2={height - B} stroke="var(--text-muted)" strokeDasharray="2 2" /> : null}
        </svg>
        {hover !== null ? (
          <div
            className="pointer-events-none absolute top-2 z-10 min-w-[12rem] max-w-[17rem] rounded-md border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-caption text-content-primary"
            style={tipOnLeft ? { right: `${Math.max(0, width - left + 8)}px` } : { left: `${left + 8}px` }}
            aria-live="polite"
          >
            <div className="mb-1 text-content-muted">{formatFullDay(dates[hover]) ?? ''}</div>
            {lines.map((l) => (
              <div key={l.name} className="flex justify-between gap-4 tabular-nums">
                <span className="truncate">{l.name}</span>
                <span className="font-mono">{growthText(l.series[hover])}</span>
              </div>
            ))}
            {drawdown ? (
              <div className="flex justify-between gap-4 tabular-nums"><span>Below its last high</span><span className="font-mono">{pctText(drawdown[hover])}</span></div>
            ) : null}
            {exposure ? (
              <div className="flex justify-between gap-4 tabular-nums"><span>Invested</span><span className="font-mono">{pctText(exposure[hover], 0)}</span></div>
            ) : null}
          </div>
        ) : null}
      </div>
      <p id={descId} className="sr-only">
        {lines.map((l) => `${l.name} ended at ${l.end ?? growthText(l.series[n - 1])}`).join('. ')}.
        {drawdown && worst >= 0 ? ` Deepest fall below its last high ${pctText(drawdown[worst])} on ${formatFullDay(dates[worst]) ?? ''}.` : ''}
      </p>
    </div>
  )
}
