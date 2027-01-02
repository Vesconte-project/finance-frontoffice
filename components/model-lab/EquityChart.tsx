'use client'

import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { formatFullDay, formatMonthYearTick } from '@/lib/format-date'

export type ChartItem = Readonly<{
  name: string
  series: readonly number[]
  color: string
  dash?: string
  /** A short tag drawn in the line's end mark ("1"), so a line is told apart without its colour. */
  tag?: string
}>

type Props = Readonly<{
  dates: readonly string[]
  items: readonly ChartItem[]
  label: string
  height?: number
}>

const T = 12
const B = 26
/** The chart's height below 480 px of width. */
export const PHONE_HEIGHT = 150
const MINUS = '−'

/** Growth of 1 as a signed percent: 1.142 → "+14.2%", 0.93 → "−7.0%". */
export function growthText(v: number): string {
  const p = (v - 1) * 100
  const text = Math.abs(p).toFixed(1)
  return `${p > 0.05 ? '+' : p < -0.05 ? MINUS : ''}${text}%`
}

function niceStep(span: number): number {
  const raw = span / 4
  const pow = Math.pow(10, Math.floor(Math.log10(raw)))
  for (const m of [1, 2, 2.5, 5, 10]) if (m * pow >= raw) return m * pow
  return 10 * pow
}

/** Gridlines at round percentages that cover the data, 0% always among them when in range. */
function gridValues(lo: number, hi: number): number[] {
  const a = (lo - 1) * 100
  const b = (hi - 1) * 100
  const step = niceStep(Math.max(b - a, 0.5))
  const out: number[] = []
  for (let p = Math.ceil(a / step) * step; p <= b + 1e-9; p += step) out.push(1 + p / 100)
  return out
}

/**
 * Lines drawn on one scale from a start of 1 (0%): the end of each line carries its
 * value, so the reading needs no hover. A crosshair reads every line on any day, by
 * pointer, touch or the arrow keys. The drawing is sized to its box, so its labels
 * keep their size on a phone. How tall the box is follows its width in the style
 * sheet, so that it is right before the page's script has measured anything.
 */
export default function EquityChart({ dates, items, label, height: fullHeight = 260 }: Props) {
  const [hover, setHover] = useState<number | null>(null)
  const [width, setWidth] = useState(760)
  const ref = useRef<HTMLDivElement>(null)
  const descId = useId()
  const n = dates.length
  const all = items.flatMap((i) => i.series)

  useEffect(() => {
    const box = ref.current
    if (!box || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))))
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  if (n === 0 || all.length === 0) return null

  const narrow = width < 480
  // A phone draws the chart shorter (FV-35 length); the dates, the ends and the grid stay.
  const height = narrow ? Math.min(fullHeight, PHONE_HEIGHT) : fullHeight
  const lo = Math.min(1, ...all)
  const hi = Math.max(1, ...all)
  const pad = (hi - lo || 0.02) * 0.06
  const min = lo - pad
  const max = hi + pad
  const grid = gridValues(min, max)
  // Margins fit the longest label at 12 px mono (about 7.5 px a character), so a sign is never cut.
  const L = Math.max(48, Math.ceil(Math.max(...grid.map((v) => growthText(v).length)) * 7.5) + 12)
  const R = Math.max(narrow ? 76 : 88, Math.ceil(Math.max(...items.map((i) => growthText(i.series[n - 1]).length)) * 7.5) + 32)
  // A single day has no width to spread over; it sits in the middle.
  const x = (i: number) => L + (n > 1 ? i / (n - 1) : 0.5) * (width - L - R)
  const y = (v: number) => T + (1 - (v - min) / (max - min)) * (height - T - B)
  const tickCount = narrow ? 3 : 6
  const ticks = [...new Set(Array.from({ length: tickCount }, (_, k) => Math.round((k / (tickCount - 1)) * (n - 1))))]

  // End labels, pushed apart so two lines that finish close together stay readable.
  const ends = items
    .map((item, index) => ({ index, value: item.series[n - 1], at: y(item.series[n - 1]) }))
    .sort((a, b) => a.at - b.at)
  for (let k = 1; k < ends.length; k++) if (ends[k].at - ends[k - 1].at < 15) ends[k].at = ends[k - 1].at + 15
  const endAt = new Map(ends.map((e) => [e.index, e.at]))

  function pick(clientX: number) {
    const box = ref.current?.getBoundingClientRect()
    if (!box) return
    const rel = clientX - box.left
    setHover(Math.max(0, Math.min(n - 1, Math.round(((rel - L) / (width - L - R)) * (n - 1)))))
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 20 : 1
    const at = hover ?? n - 1
    let next: number | null = null
    if (event.key === 'ArrowLeft') next = Math.max(0, at - step)
    else if (event.key === 'ArrowRight') next = Math.min(n - 1, at + step)
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = n - 1
    else if (event.key === 'Escape') setHover(null)
    if (next !== null) {
      event.preventDefault()
      setHover(next)
    }
  }

  const left = hover === null ? 0 : x(hover)
  const tipOnLeft = hover !== null && left > width / 2

  return (
    <div className="@container space-y-2">
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-caption text-content-secondary" aria-label="Lines">
        {items.map((item) => (
          <li key={item.name} className="inline-flex items-center gap-2">
            <svg width="28" height="16" aria-hidden="true" className="shrink-0">
              <line x1="0" x2="28" y1="8" y2="8" stroke={item.color} strokeWidth="2" strokeDasharray={item.dash} />
              {item.tag ? (
                <>
                  <circle cx="20" cy="8" r="7.5" fill="var(--surface)" stroke={item.color} strokeWidth="1.5" />
                  <text x="20" y="12" textAnchor="middle" className="fill-[var(--text)] font-mono text-xs">{item.tag}</text>
                </>
              ) : null}
            </svg>
            {item.name}
          </li>
        ))}
      </ul>
      <div
        ref={ref}
        // The width is measured in whole pixels: 479.5 is 480 there. Paper has another width and the drawing stays as it is: there the box has its height.
        className="relative mb-0 h-(--chart-height) touch-pan-y rounded-sm @max-[479.5px]:h-(--chart-phone-height) print:h-(--chart-drawn-height) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        style={{ '--chart-height': `${fullHeight}px`, '--chart-phone-height': `${Math.min(fullHeight, PHONE_HEIGHT)}px`, '--chart-drawn-height': `${height}px` } as CSSProperties}
        tabIndex={0}
        role="group"
        aria-label={`${label}. Arrow keys read each day.`}
        onPointerDown={(e) => pick(e.clientX)}
        onPointerMove={(e) => pick(e.clientX)}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse') setHover(null) }}
        onKeyDown={onKey}
        onFocus={() => setHover((h) => h ?? n - 1)}
        onBlur={() => setHover(null)}
      >
        <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={label} aria-describedby={descId} className="block h-full max-w-full">
          {grid.map((v) => (
            <g key={v}>
              <line x1={L} x2={width - R} y1={y(v)} y2={y(v)} stroke={Math.abs(v - 1) < 1e-9 ? 'var(--line-strong)' : 'var(--line-soft, var(--line))'} />
              <text x={L - 6} y={y(v) + 4} textAnchor="end" className="fill-[var(--text-muted)] font-mono text-xs">{growthText(v)}</text>
            </g>
          ))}
          {ticks.map((i) => (
            <text key={i} x={x(i)} y={height - 6} textAnchor={i === 0 && n > 1 ? 'start' : i === n - 1 && n > 1 ? 'end' : 'middle'} className="fill-[var(--text-muted)] text-xs">
              {formatMonthYearTick(dates[i]) ?? ''}
            </text>
          ))}
          {items.map((item, index) => {
            const end = item.series[n - 1]
            const at = endAt.get(index) ?? y(end)
            return (
              <g key={item.name}>
                <path
                  d={item.series.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')}
                  fill="none"
                  stroke={item.color}
                  strokeWidth={item.dash ? 1.6 : 2.2}
                  strokeDasharray={item.dash}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                <circle cx={x(n - 1)} cy={y(end)} r="3.5" fill={item.color} stroke="var(--surface)" strokeWidth="2" />
                {Math.abs(at - y(end)) > 2 ? (
                  <line x1={x(n - 1) + 4} y1={y(end)} x2={width - R + 8} y2={at} stroke={item.color} strokeWidth="1" />
                ) : null}
                {/* The key sits with the value, so a value pushed away from its line still names it. */}
                {item.tag ? (
                  <g>
                    <circle cx={width - R + 13} cy={at} r="7.5" fill="var(--surface)" stroke={item.color} strokeWidth="1.5" />
                    <text x={width - R + 13} y={at + 4} textAnchor="middle" className="fill-[var(--text)] font-mono text-xs">{item.tag}</text>
                  </g>
                ) : (
                  <line x1={width - R + 6} x2={width - R + 19} y1={at} y2={at} stroke={item.color} strokeWidth="2" strokeDasharray={item.dash} />
                )}
                <text x={width - R + 24} y={at + 4} className="fill-[var(--text)] font-mono text-xs">{growthText(end)}</text>
              </g>
            )
          })}
          {hover !== null ? <line x1={x(hover)} x2={x(hover)} y1={T} y2={height - B} stroke="var(--text-muted)" strokeDasharray="2 2" /> : null}
        </svg>
        {hover !== null ? (
          <div
            className="pointer-events-none absolute top-2 z-10 min-w-[11rem] max-w-[16rem] rounded-md border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-caption text-content-primary"
            style={tipOnLeft ? { right: `${Math.max(0, width - left + 8)}px` } : { left: `${left + 8}px` }}
            aria-live="polite"
          >
            <div className="mb-1 text-content-muted">{formatFullDay(dates[hover]) ?? ''}</div>
            {items.map((item) => (
              <div key={item.name} className="flex justify-between gap-4 tabular-nums">
                <span className="truncate">{item.tag ? `${item.tag} · ` : ''}{item.name}</span>
                <span className="font-mono">{growthText(item.series[hover])}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
      <p id={descId} className="sr-only">
        {items.map((i) => `${i.name} ended at ${growthText(i.series[n - 1])}`).join('. ')}.
      </p>
    </div>
  )
}
