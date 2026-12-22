'use client'

import { useCallback, useState, type ReactNode } from 'react'
import series from '@/components/charts/SeriesChart.module.css'
import { placeReading } from '@/lib/chart-measure'

/**
 * The value at the mark under the pointer or the keyboard, drawn as `SeriesChart` draws its
 * own. The plot around it is positioned; the same words are in the mark's accessible name.
 *
 * Usage: `<ChartReading at={{ x, y }} bounds={{ width, height }} title="Qa Rail" rows={[{ label: 'Weight', value: '1.3%' }]} />`
 */
export default function ChartReading({ at, bounds, title, rows }: {
  at: { x: number; y: number }
  bounds: { width: number; height: number }
  title: string
  rows: readonly { label: string; value: ReactNode }[]
}) {
  const [size, setSize] = useState({ width: 170, height: 72 })
  const measure = useCallback((element: HTMLDivElement | null) => {
    if (!element) return
    const { offsetWidth: width, offsetHeight: height } = element
    setSize((current) => (current.width === width && current.height === height ? current : { width, height }))
  }, [])
  return (
    <div ref={measure} className={series.reading} style={placeReading(at, size, bounds, null)} aria-hidden="true" data-chart-reading="">
      <p className={series.readingDate}>{title}</p>
      {rows.map((row) => (
        <p key={row.label} className={series.readingRow}><span>{row.label}</span><strong>{row.value}</strong></p>
      ))}
    </div>
  )
}
