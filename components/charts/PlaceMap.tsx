'use client'

import { useCallback, useState, type KeyboardEvent, type PointerEvent } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import { Reading, stepKey, useDismiss } from '@/components/charts/chartKit'
import type { MapPlace } from '@/lib/instruments/charts-market'
import { namesBeside, nearestPlace, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatInstrumentValue } from '@/lib/instruments/format'
import { LAND } from '@/lib/instruments/land'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './PlaceMap.module.css'

/** The Pacific is left out: no country here sits in it. */
const WEST = -128, EAST = 156, NORTH = 76, SOUTH = -48
/** A degree of latitude is drawn this much longer than one of longitude, as on most maps: true at 45 degrees, where most of these countries are. */
const TALL = Math.SQRT2

/**
 * Where something is: one circle a country, its area the value, over the world in dots. It
 * says where, never how much exactly, so a list with the figures always stands beside it.
 *
 * Reading: hover, tap, or the arrow keys, largest first. Each name stands inside its own circle or
 * beside it; where circles crowd, the largest are named.
 *
 * Usage: `<PlaceMap ariaLabel="Oil output by country" unit={{ kind: 'percent' }} valueLabel="Share of output" places={places} />`
 */
export default function PlaceMap({ places, unit, ariaLabel, valueLabel }: {
  /** Largest first. */
  places: readonly MapPlace[]
  unit: InstrumentUnit
  ariaLabel: string
  valueLabel: string
}) {
  const [index, setIndex] = useState<number | null>(null)
  const clear = useCallback(() => setIndex(null), [])
  const ref = useDismiss<HTMLDivElement>(index !== null, clear)
  const most = Math.max(...places.map((place) => place.value), 1e-9)
  const spoken = (at: number) => (places[at] ? `${places[at].name}: ${valueLabel} ${formatInstrumentValue(places[at].value, unit)}` : '')
  return (
    <div
      ref={ref}
      className={styles.plot}
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={Math.max(0, places.length - 1)}
      aria-valuenow={index ?? 0}
      aria-valuetext={spoken(index ?? 0)}
      onKeyDown={(event: KeyboardEvent) => {
        const next = stepKey(event, index, places.length, 0)
        if (next !== undefined) setIndex(next)
      }}
      onBlur={clear}
      data-swipe-ignore=""
    >
      <ChartContainer className={styles.container} loadingText="">
        {({ width, height }) => {
          // One scale both ways: the map keeps its shape and sits in the middle.
          const scale = Math.min(width / (EAST - WEST), height / ((NORTH - SOUTH) * TALL))
          const wide = scale * (EAST - WEST), tall = scale * (NORTH - SOUTH) * TALL
          const left = (width - wide) / 2, top = (height - tall) / 2
          const x = scaleOf(WEST, EAST, left, left + wide), y = scaleOf(NORTH, SOUTH, top, top + tall)
          const dot = scale * 1.15
          const land = LAND.flatMap(([longitude, latitude]) => (longitude > WEST && longitude < EAST && latitude < NORTH && latitude > SOUTH
            ? [`M${(x(longitude) - dot / 2).toFixed(1)} ${(y(latitude) - (dot * TALL) / 2).toFixed(1)}h${dot.toFixed(1)}v${(dot * TALL).toFixed(1)}h-${dot.toFixed(1)}z`] : [])).join('')
          const largest = Math.min(46, Math.max(18, tall * 0.13))
          const drawn = places.map((place) => ({ ...place, x: x(place.longitude), y: y(place.latitude), r: Math.max(3, Math.sqrt(place.value / most) * largest) }))
          const wideOf = (name: string) => name.length * 6.6 + 4
          const inside = drawn.filter((place) => place.r * 2 > wideOf(place.name))
          const names = [
            ...inside.map((place) => ({ key: place.key, label: place.name, x: place.x, y: place.y + 4 })),
            ...namesBeside(
              drawn.filter((place) => !inside.includes(place)).map((place) => ({ key: place.key, label: place.name, x: place.x, y: place.y, reach: place.r, wide: wideOf(place.name) })),
              drawn, [], { left: 0, right: width, top: 0, bottom: height },
            ).map((name) => ({ key: name.key, label: name.label, x: (name.left + name.right) / 2, y: name.bottom - 3 })),
          ]
          const lit = index === null ? null : drawn[index] ?? null
          const read = (event: PointerEvent<SVGSVGElement>) => {
            const frame = event.currentTarget.getBoundingClientRect()
            const nearest = nearestPlace(drawn, event.clientX - frame.left, event.clientY - frame.top, 48)
            setIndex(nearest === -1 ? null : nearest)
          }
          return (
            <div className={styles.canvas}>
              <svg width={width} height={height} className={styles.svg} aria-hidden="true" onPointerDown={read} onPointerMove={read} onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }}>
                <path d={land} className={styles.land} />
                {drawn.map((place, order) => <circle key={place.key} cx={place.x} cy={place.y} r={place.r} className={styles.place} data-lit={order === index ? 'true' : undefined} />)}
                {names.map((place) => <text key={place.key} x={place.x} y={place.y} textAnchor="middle" className={styles.name}>{place.label}</text>)}
              </svg>
              {lit ? <Reading at={{ x: lit.x, y: lit.y - lit.r }} bounds={{ width, height }} title={lit.name} rows={[{ key: 'value', label: valueLabel, value: formatInstrumentValue(lit.value, unit) }]} /> : null}
            </div>
          )
        }}
      </ChartContainer>
    </div>
  )
}
