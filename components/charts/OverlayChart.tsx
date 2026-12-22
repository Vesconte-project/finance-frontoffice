'use client'

import { useCallback, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import ChartTable from '@/components/charts/ChartTable'
import { ChartLegend, Reading, stepKey, useDismiss, type MarkLook } from '@/components/charts/chartKit'
import type { OverlayLine } from '@/lib/instruments/charts-time'
import { domainOf, keepClear, nearestPlace, niceTicks, pathOf, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './FallsChart.module.css'

/**
 * Past cases laid over each other from their first day: falls from their peak, prices after
 * a release, every start of a recession. The one still running, or the one chosen, is the
 * subject; the others stay as context. Two named groups take two line styles.
 *
 * Reading: the line nearest the pointer, or the arrow keys: up and down change the case,
 * left and right move along it.
 *
 * Usage: `<OverlayChart ariaLabel="Falls from their peak" unit={{ kind: 'percent' }} stepName="month" lines={falls} />`
 */
export default function OverlayChart({ lines, unit, ariaLabel, stepName, startLabel, chosen, onChoose, groups, toned = false, counts = 'change' }: {
  lines: readonly OverlayLine[]
  unit: InstrumentUnit
  ariaLabel: string
  /** One step, singular: "month", "trading day". */
  stepName: string
  /** What step 0 is: "peak", "release". */
  startLabel: string
  /** The line lit at rest; the one still running by default. */
  chosen?: string | null
  onChoose?: (key: string | null) => void
  /** Names of groups 0 and 1. */
  groups?: readonly [string, string]
  /** Tells the groups apart by colour as well as by dash, for many crossing lines. */
  toned?: boolean
  /** `change` since the start: signed, on a scale with zero. `level`: a yearly output or a forecast of one, written plainly on a scale of its own. */
  counts?: 'change' | 'level'
}) {
  const [place, setPlace] = useState<{ line: number; point: number } | null>(null)
  const clear = useCallback(() => setPlace(null), [])
  const ref = useDismiss<HTMLDivElement>(place !== null, clear)
  const longest = useMemo(() => Math.max(1, ...lines.map((line) => line.path.at(-1)?.step ?? 0)), [lines])
  const written = counts === 'change' ? formatSignedInstrumentValue : formatInstrumentValue
  const [floor, ceiling] = useMemo(() => domainOf([...(counts === 'change' ? [0] : []), ...lines.flatMap((line) => line.path.map((point) => point.value))], 0.06), [lines, counts])
  const lit = place ? lines[place.line]?.key : chosen ?? lines.find((line) => line.current)?.key
  const steps = (count: number) => {
    const whole = Math.round(count)
    return `${whole} ${stepName}${whole === 1 ? '' : 's'}`
  }
  const spoken = place
    ? `${lines[place.line].label}, ${steps(lines[place.line].path[place.point].step)} after the ${startLabel}: ${written(lines[place.line].path[place.point].value, unit)}`
    : `${lines.length} cases, the longest ${steps(longest)}`

  const onKeyDown = (event: KeyboardEvent) => {
    const first = Math.max(0, lines.findIndex((line) => line.key === lit))
    const line = place?.line ?? first
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault()
      const next = (line + (place ? (event.key === 'ArrowDown' ? 1 : -1) : 0) + lines.length) % lines.length
      const point = Math.min(place?.point ?? Infinity, lines[next].path.length - 1)
      return setPlace({ line: next, point })
    }
    if (event.key === 'Enter') return onChoose?.(lines[line].key)
    const next = stepKey(event, place?.point ?? null, lines[line].path.length)
    if (next !== undefined) setPlace(next === null ? null : { line, point: next })
  }

  const look = (line: OverlayLine): MarkLook => (line.group === 1 ? 'reference' : 'faint')
  return (
    <div className={styles.overlay}>
      {groups ? <ChartLegend items={[{ key: '0', label: groups[0], look: toned ? 'measure' : 'faint' }, { key: '1', label: groups[1], look: 'reference' }]} /> : null}
      <div
        ref={ref}
        className={styles.plot}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={Math.round(longest)}
        aria-valuenow={Math.round(place ? lines[place.line].path[place.point].step : 0)}
        aria-valuetext={spoken}
        onKeyDown={onKeyDown}
        onBlur={clear}
        data-swipe-ignore=""
      >
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height }) => {
            const compact = width <= 519
            const ticks = niceTicks(floor, ceiling, compact ? 4 : 5)
            const right = Math.max(...ticks.map((tick) => formatAxisValue(tick, unit).length)) * (compact ? 7.9 : 7.3) + 12
            const box = { left: 4, right: width - right, top: 8, bottom: height - 26 }
            const x = scaleOf(0, longest, box.left, box.right - 8), y = scaleOf(floor, ceiling, box.bottom, box.top)
            const drawn = lines.map((line) => line.path.map((point) => ({ x: x(point.step), y: y(point.value) })))
            const stepTicks = niceTicks(0, longest, compact ? 4 : 8)
            // Each line is named at its farthest point, the lit one first; where another name stands there, at the
            // farthest point where its own line is the nearest one. Past eight lines only the lit one is: the rest wait for the pointer.
            const nameAt = (index: number, at: number) => {
              const line = lines[index], place = drawn[index][at], under = line.path[at].value <= 0
              const wide = line.label.length * 6.8 + 8
              const left = Math.max(box.left, Math.min(box.right - wide, place.x - wide / 2))
              return { key: line.key, label: line.label, x: left + wide / 2, y: place.y + (under ? 15 : -7), left, right: left + wide, top: place.y + (under ? 3 : -19), bottom: place.y + (under ? 19 : -3) }
            }
            const names: ReturnType<typeof nameAt>[] = []
            const order = lines.map((_, index) => index).filter((index) => lines[index].path.length > 0 && (lines.length <= 8 || lines[index].key === lit)).sort((a, b) => Number(lines[b].key === lit) - Number(lines[a].key === lit))
            const clearOf = (name: ReturnType<typeof nameAt>) => keepClear([name], names, { left: 0, right: width, top: 0, bottom: height - 12 }).length > 0
            const farthest = order.map((index) => ({ index, steps: lines[index].path.map((_, at) => at).sort((a, b) => Math.abs(lines[index].path[b].value) - Math.abs(lines[index].path[a].value)) }))
            const left = farthest.filter(({ index, steps }) => { const name = nameAt(index, steps[0]); return clearOf(name) ? !names.push(name) : true })
            for (const { index, steps } of left) {
              const found = steps.map((at) => ({ at, name: nameAt(index, at) })).find(({ at, name }) => {
                const middle = (name.top + name.bottom) / 2, own = Math.abs(drawn[index][at].y - middle)
                return clearOf(name) && drawn.every((points, other) => other === index || points.every((point) => Math.abs(point.x - drawn[index][at].x) > 2 || Math.abs(point.y - middle) >= own))
              })
              if (found) names.push(found.name)
            }
            const read = (event: PointerEvent<SVGRectElement>) => {
              const frame = event.currentTarget.getBoundingClientRect()
              const px = event.clientX - frame.left, py = event.clientY - frame.top
              const all = drawn.flatMap((points, line) => points.map((point, index) => ({ ...point, line, point: index })))
              const nearest = all[nearestPlace(all, px, py)]
              if (nearest) setPlace({ line: nearest.line, point: nearest.point })
            }
            const at = place ? drawn[place.line][place.point] : null
            return (
              <div className={styles.canvas} data-chart-variant={compact ? 'compact' : 'wide'}>
                <svg width={width} height={height} className={styles.svg} aria-hidden="true">
                  {ticks.map((tick) => (
                    <g key={tick}>
                      <line x1={box.left} x2={box.right} y1={y(tick)} y2={y(tick)} className={tick === 0 ? styles.zero : temporal.gridLine} />
                      <text x={width - 2} y={y(tick) + 4} textAnchor="end" className={temporal.axisValue}>{formatAxisValue(tick, unit)}</text>
                    </g>
                  ))}
                  {lines.map((line, index) => ({ line, index })).sort((a, b) => Number(a.line.key === lit) - Number(b.line.key === lit) || Number(a.line.middle ?? false) - Number(b.line.middle ?? false)).map(({ line, index }) => (
                    <path key={line.key} d={pathOf(drawn[index])} className={styles.case} data-look={look(line)} data-middle={line.middle ? 'true' : undefined} data-group={toned ? line.group : undefined} data-lit={line.key === lit ? 'true' : undefined} />
                  ))}
                  {names.map((name) => <text key={name.key} x={name.x} y={name.y} textAnchor="middle" className={styles.name} data-lit={name.key === lit ? 'true' : undefined}>{name.label}</text>)}
                  {stepTicks.map((tick) => (
                    <text key={tick} x={Math.max(10, x(tick))} y={height - 6} textAnchor="middle" className={temporal.axisLabel}>{tick}</text>
                  ))}
                  {at ? <circle cx={at.x} cy={at.y} r="5" className={styles.dot} /> : null}
                  <rect
                    x={0}
                    y={0}
                    width={width}
                    height={height}
                    fill="transparent"
                    onPointerDown={read}
                    onPointerMove={read}
                    onClick={() => { if (place) onChoose?.(lines[place.line].key) }}
                    onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }}
                  />
                </svg>
                {at && place ? (
                  <Reading
                    at={at}
                    bounds={{ width, height }}
                    title={lines[place.line].label}
                    rows={[{ key: 'value', label: `${steps(lines[place.line].path[place.point].step)} in`, value: written(lines[place.line].path[place.point].value, unit) }]}
                  />
                ) : null}
              </div>
            )
          }}
        </ChartContainer>
      </div>
      <p className={styles.axis}>{`${stepName[0].toUpperCase()}${stepName.slice(1)}s since the ${startLabel}`}</p>
      <ChartTable
        caption={ariaLabel}
        head={['Case', 'Last', 'Lowest', 'Highest', `${stepName[0].toUpperCase()}${stepName.slice(1)}s`]}
        rows={() => lines.filter((line) => line.path.length > 0).map((line) => {
          const values = line.path.map((point) => point.value)
          return { key: line.key, cells: [line.label, ...[values[values.length - 1], Math.min(...values), Math.max(...values)].map((value) => written(value, unit)), line.path[line.path.length - 1].step] }
        })}
      />
    </div>
  )
}
