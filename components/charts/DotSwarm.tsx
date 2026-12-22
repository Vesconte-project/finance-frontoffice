'use client'

import { useCallback, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import ChartTable from '@/components/charts/ChartTable'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import { Reading, stepKey, useDismiss } from '@/components/charts/chartKit'
import type { SwarmItem } from '@/lib/instruments/charts-rows'
import { domainOf, keepClear, nearestPlace, niceTicks, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './DotSwarm.module.css'

/** Dots of one width along a line, each as near to the line as the ones before it allow. */
function swarm(xs: readonly number[], size: number): number[] {
  const placed: { x: number; y: number }[] = []
  return xs.map((x) => {
    for (let step = 0; ; step += 1) {
      const y = (step % 2 ? -1 : 1) * Math.ceil(step / 2) * size * 0.5
      if (placed.every((other) => Math.hypot(other.x - x, other.y - y) >= size)) {
        placed.push({ x, y })
        return y
      }
    }
  })
}

/**
 * Where one stands among its peers: every one a dot on a single axis, ours marked. A map
 * shows area and a ranked list of thirty is a page long; one line shows who is near.
 *
 * Reading: the nearest dot to the pointer, or the arrow keys from low to high. A press or
 * Enter chooses one, for a chart beside it.
 *
 * Usage: `<DotSwarm ariaLabel="Inflation by country" unit={{ kind: 'percent' }} items={countries} own="us" chosen={key} onChoose={setKey} />`
 */
export default function DotSwarm({ items, unit, ariaLabel, own, chosen, onChoose, itemName = 'Name', reference }: {
  items: readonly SwarmItem[]
  unit: InstrumentUnit
  ariaLabel: string
  own: string
  chosen?: string
  onChoose?: (key: string) => void
  itemName?: string
  reference?: { value: number; label: string }
}) {
  const [index, setIndex] = useState<number | null>(null)
  const clear = useCallback(() => setIndex(null), [])
  const ref = useDismiss<HTMLDivElement>(index !== null, clear)
  const sorted = useMemo(() => [...items].sort((a, b) => a.value - b.value), [items])
  const [low, high] = useMemo(() => domainOf([...sorted.map((item) => item.value), ...(reference ? [reference.value] : [])], 0.05), [sorted, reference])
  const lit = index === null ? null : sorted[index]
  const rest = Math.max(0, sorted.findIndex((item) => item.key === (chosen ?? own)))
  const spoken = (at: number) => (sorted[at] ? `${sorted[at].name} ${formatInstrumentValue(sorted[at].value, unit)}, ${at + 1} of ${sorted.length} from the lowest` : '')
  return (
    <div className={styles.root}>
      <div
        ref={ref}
        className={styles.plot}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={sorted.length - 1}
        aria-valuenow={index ?? rest}
        aria-valuetext={spoken(index ?? rest)}
        onKeyDown={(event: KeyboardEvent) => {
          if (event.key === 'Enter' && lit) return onChoose?.(lit.key)
          const next = stepKey(event, index, sorted.length, rest)
          if (next !== undefined) setIndex(next)
        }}
        onBlur={clear}
        data-swipe-ignore=""
      >
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height }) => {
            const compact = width <= 519
            const size = compact ? 12 : 16
            const left = 12, right = width - 12, middle = (height - 26) / 2 + 8
            const x = scaleOf(low, high, left, right)
            const ticks = niceTicks(low, high, compact ? 4 : 7)
            const xs = sorted.map((item) => x(item.value))
            const ys = swarm(xs, size)
            const places = xs.map((at, order) => ({ x: at, y: middle + ys[order] }))
            const radius = size / 2 - 1
            const dots = places.map((place) => ({ left: place.x - radius - 1, right: place.x + radius + 1, top: place.y - radius - 1, bottom: place.y + radius + 1 }))
            // The page's own and the chosen one first, then the others that asked for a name, above or below where there is room.
            const wanted = sorted.map((item, order) => ({ item, order })).filter(({ item }) => item.named || item.key === own || item.key === chosen)
              .sort((a, b) => Number(b.item.key === own) - Number(a.item.key === own) || Number(b.item.key === chosen) - Number(a.item.key === chosen))
            const names = wanted.reduce<{ key: string; label: string; x: number; y: number; left: number; right: number; top: number; bottom: number }[]>((kept, { item, order }) => {
              const wide = item.name.length * 6.8 + 6
              const from = Math.max(0, Math.min(width - wide, places[order].x - wide / 2))
              for (const away of [-22, 30, -38, 46, -54, 62]) {
                const y = places[order].y + away
                const box = { key: item.key, label: item.name, x: from + wide / 2, y, left: from, right: from + wide, top: y - 11, bottom: y + 4 }
                if (box.top < 0 || box.bottom > height - 20) continue
                if (keepClear([box], [...dots, ...kept]).length) return [...kept, box]
              }
              return kept
            }, [])
            const read = (event: PointerEvent<SVGSVGElement>) => {
              const frame = event.currentTarget.getBoundingClientRect()
              const nearest = nearestPlace(places, event.clientX - frame.left, event.clientY - frame.top, 60)
              setIndex(nearest === -1 ? null : nearest)
            }
            return (
              <div className={styles.canvas}>
                <svg
                  width={width}
                  height={height}
                  className={styles.svg}
                  aria-hidden="true"
                  onPointerDown={read}
                  onPointerMove={read}
                  onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }}
                  onClick={() => { if (lit) onChoose?.(lit.key) }}
                >
                  {ticks.map((tick) => (
                    <g key={tick}>
                      <line x1={x(tick)} x2={x(tick)} y1={4} y2={height - 22} className={tick === 0 ? styles.zero : temporal.gridLine} />
                      <text x={Math.max(14, Math.min(width - 14, x(tick)))} y={height - 5} textAnchor="middle" className={temporal.axisLabel}>{formatAxisValue(tick, unit)}</text>
                    </g>
                  ))}
                  {reference ? <line x1={x(reference.value)} x2={x(reference.value)} y1={4} y2={height - 22} className={styles.reference} /> : null}
                  {sorted.map((item, order) => (
                    <circle key={item.key} cx={places[order].x} cy={places[order].y} r={radius} className={styles.dot} data-own={item.key === own ? 'true' : undefined} data-chosen={item.key === chosen && item.key !== own ? 'true' : undefined} data-lit={order === index ? 'true' : undefined} />
                  ))}
                  {names.map((name) => <text key={name.key} x={name.x} y={name.y} textAnchor="middle" className={styles.name} data-own={name.key === own ? 'true' : undefined}>{name.label}</text>)}
                </svg>
                {lit && index !== null ? (
                  <Reading at={places[index]} bounds={{ width, height }} title={lit.name} rows={[{ key: 'value', label: `${index + 1} of ${sorted.length} from the lowest`, value: formatInstrumentValue(lit.value, unit) }]} />
                ) : null}
              </div>
            )
          }}
        </ChartContainer>
      </div>
      <ChartTable caption={ariaLabel} head={[itemName, 'Value']} rows={() => [...sorted].reverse().map((item) => ({ key: item.key, cells: [item.name, formatInstrumentValue(item.value, unit)] }))} />
    </div>
  )
}
