'use client'

import { useCallback, useState } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import { Reading, useDismiss } from '@/components/charts/chartKit'
import shades from '@/components/charts/PartShades.module.css'
import { formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { RegionShapes } from '@/lib/instruments/regions'
import type { InstrumentUnit } from '@/lib/instruments/view'
import { cn } from '@/lib/utils'
import styles from './RegionMap.module.css'

/** Light to strong, in equal steps from the lowest value to the highest. */
const STEPS = ['s0', 's1', 's3', 's4', 's6'] as const

/**
 * A country cut into its regions, each as dark as its value. It says where; the list with the figures stands beside it
 * and is the one read by keyboard and aloud: a press here chooses the same row.
 *
 * `CountryMap` and `PlaceMap` draw a circle at a point of the world. This one draws the outlines it is given, so another
 * country, or the municipalities of this one, is another file of shapes.
 *
 * Usage: `<RegionMap shapes={shapes} regions={rows} unit={unit} valueLabel="Price" selected={key} onSelect={choose} />`
 */
export default function RegionMap({ shapes, regions, unit, signed, valueLabel, selected, onSelect }: {
  shapes: RegionShapes
  regions: readonly { key: string; name: string; value: number | null }[]
  unit: InstrumentUnit
  /** Values are changes, written with their sign. */
  signed?: boolean
  valueLabel: string
  selected?: string
  onSelect: (key: string) => void
}) {
  const [lit, setLit] = useState<{ key: string; x: number; y: number } | null>(null)
  const clear = useCallback(() => setLit(null), []), ref = useDismiss<HTMLDivElement>(lit !== null, clear)
  const write = signed ? formatSignedInstrumentValue : formatInstrumentValue
  const values = regions.flatMap(({ value }) => (value === null ? [] : [value])), low = Math.min(...values), high = Math.max(...values)
  const shadeOf = (value: number | null) => (value === null ? 'rest' : STEPS[Math.min(STEPS.length - 1, Math.floor(((value - low) / (high - low || 1)) * STEPS.length))])
  // The chosen outline is drawn last, so that no neighbour covers its edge.
  const drawn = [...regions].sort((a, b) => Number(a.key === selected) - Number(b.key === selected)), read = regions.find(({ key }) => key === lit?.key)
  return (
    <div>
      <div ref={ref} className={styles.plot} style={{ aspectRatio: `${shapes.width} / ${shapes.height}` }} data-swipe-ignore="">
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height }) => {
            const scale = width / shapes.width
            return (
              <div className={styles.canvas}>
                <svg width={width} height={height} className={styles.svg} aria-hidden="true" onPointerLeave={clear}>
                  {shapes.insets.map(({ key, x, y, width: wide, height: tall }) => <rect key={key} className={styles.inset} x={(x - 6) * scale} y={(y - 28) * scale} width={(wide + 12) * scale} height={(tall + 52) * scale} rx="4" />)}
                  {drawn.map(({ key, value }) => (
                    <path
                      key={key} d={shapes.shapes[key]} transform={`scale(${scale})`} vectorEffect="non-scaling-stroke" className={cn(shades.shade, styles.region)} data-shade={shadeOf(value)}
                      data-lit={lit?.key === key || undefined} data-chosen={key === selected || undefined} onClick={() => onSelect(key)}
                      onPointerMove={(event) => { const frame = event.currentTarget.ownerSVGElement!.getBoundingClientRect(); setLit({ key, x: event.clientX - frame.left, y: event.clientY - frame.top }) }}
                    />
                  ))}
                  {regions.map(({ key, name }) => { const at = shapes.names[key]; return at ? <text key={key} x={at.x * scale} y={at.y * scale} textAnchor={at.at} className={styles.name} data-chosen={key === selected || undefined}>{at.short ?? name}</text> : null })}
                </svg>
                {lit && read && read.value !== null ? <Reading at={lit} bounds={{ width, height }} title={read.name} rows={[{ key: 'value', label: valueLabel, value: write(read.value, unit) }]} /> : null}
              </div>
            )
          }}
        </ChartContainer>
      </div>
      <p className={styles.scale} aria-hidden="true">
        {write(low, unit)}
        <span>{STEPS.map((step) => <i key={step} className={cn(shades.shade, shades.swatch)} data-shade={step} />)}</span>
        {write(high, unit)}
      </p>
    </div>
  )
}
