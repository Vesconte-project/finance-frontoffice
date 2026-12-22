'use client'

import { useState } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import MirrorBars from '@/components/charts/MirrorBars'
import { ChartLegend, Reading } from '@/components/charts/chartKit'
import { riverScale } from '@/lib/instruments/parts'
import { formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import styles from './MatchedColumns.module.css'

const PERCENT = { kind: 'percent' } as const
const POINTS = { kind: 'points', decimals: 1 } as const
const NODE = 12
/** Two shares this close, in points, are as good as equal: neither side's colour. */
const CLOSE = 2
const sideOf = (part: MatchedPart) => (Math.abs(part.gap) < CLOSE ? 'same' : part.gap > 0 ? 'left' : 'right')
const gapText = (part: MatchedPart) => formatSignedInstrumentValue(part.gap, POINTS)

export type MatchedPart = { key: string; name: string; /** Share of each whole, in percent. */ left: number; right: number; /** Left less right, as sent. */ gap: number }

/**
 * Two wholes made of the same parts, side by side: each part's band runs from its share of
 * one to its share of the other, so a band that narrows or widens is the answer. Bands wider
 * on the left take the measure's colour, wider ones on the right are ink, and nearly equal
 * ones neither. The difference is written at the band's end.
 *
 * Phone: mirrored bars, one row a part, the widest differences first, in the same colours. Bands 100 px long could not show a slope.
 *
 * Usage: `<MatchedColumns ariaLabel="Market and economy by sector" left="Stock market" right="Economy" parts={parts} />`
 */
export default function MatchedColumns({ parts, left, right, ariaLabel, height = 'clamp(25rem, 22rem + 6vw, 30rem)' }: {
  /** In drawing order, the same on both sides; the largest gaps at the two ends read best. */
  parts: readonly MatchedPart[]
  left: string
  right: string
  ariaLabel: string
  height?: string
}) {
  const [active, setActive] = useState<string | null>(null)
  const text = (value: number) => formatInstrumentValue(value, PERCENT)
  return (
    <div className={styles.root}>
      <div className={styles.wide} style={{ height }} role="img" aria-label={`${ariaLabel}. ${parts.map((part) => `${part.name}: ${text(part.left)} and ${text(part.right)}`).join('; ')}`} onPointerLeave={() => setActive(null)}>
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height: tall }) => {
            const top = 26, gap = 5, pitch = 19
            const scale = riverScale([parts.map((part) => part.left), parts.map((part) => part.right)], tall - top - 4, gap, pitch)
            const label = Math.min(270, width * 0.34), x0 = label, x1 = width - label - NODE
            const place = (side: 'left' | 'right') => {
              const slots = parts.map((part) => Math.max(part[side] * scale + gap, pitch))
              let y = top + (tall - top - 4 - slots.reduce((sum, slot) => sum + slot, 0)) / 2
              return parts.map((part, index) => {
                const size = part[side] * scale, at = y + (slots[index] - size) / 2
                y += slots[index]
                return { y: at, size }
              })
            }
            const from = place('left'), to = place('right'), middle = (x0 + NODE + x1) / 2
            const read = parts.findIndex((part) => part.key === active)
            return (
              <>
                <svg width={width} height={tall} className={styles.svg} aria-hidden="true" data-lit={active ? '' : undefined}>
                  <text x={x0 + NODE} y={14} textAnchor="end" className={styles.head}>{left}</text>
                  <text x={x1} y={14} className={styles.head}>{right}</text>
                  {parts.map((part, index) => {
                    const a = from[index], b = to[index]
                    // A part with nothing on one side still leaves from a line.
                    const as = Math.max(1, a.size), bs = Math.max(1, b.size)
                    return (
                      <g key={part.key} className={styles.part} data-side={sideOf(part)} data-on={active === part.key ? '' : undefined} onPointerEnter={() => setActive(part.key)} onPointerDown={() => setActive(part.key)}>
                        <path className={styles.band} d={`M${x0 + NODE} ${a.y}C${middle} ${a.y} ${middle} ${b.y} ${x1} ${b.y}V${b.y + bs}C${middle} ${b.y + bs} ${middle} ${a.y + as} ${x0 + NODE} ${a.y + as}Z`} />
                        <rect x={x0} y={a.y} width={NODE} height={as} className={styles.node} />
                        <rect x={x1} y={b.y} width={NODE} height={bs} className={styles.node} />
                        <text x={x0 - 8} y={a.y + a.size / 2 + 4} textAnchor="end" className={styles.name}>{part.name} <tspan className={styles.value}>{text(part.left)}</tspan></text>
                        <text x={x1 + NODE + 8} y={b.y + b.size / 2 + 4} className={styles.name}><tspan className={styles.value}>{text(part.right)}</tspan> {part.name} {sideOf(part) === 'same' ? null : <tspan className={styles.gap}>{gapText(part)}</tspan>}</text>
                      </g>
                    )
                  })}
                </svg>
                {read >= 0 ? (
                  <Reading
                    at={{ x: middle, y: (from[read].y + to[read].y) / 2 }}
                    bounds={{ width, height: tall }}
                    title={parts[read].name}
                    rows={[{ key: 'l', label: left, value: text(parts[read].left) }, { key: 'r', label: right, value: text(parts[read].right) }, { key: 'g', label: 'Difference', value: gapText(parts[read]) }]}
                  />
                ) : null}
              </>
            )
          }}
        </ChartContainer>
      </div>
      <div className={styles.legend}>
        <ChartLegend label="Bands" items={[{ key: 'l', label: `Larger in the ${left.toLowerCase()}`, look: 'band' }, { key: 'r', label: `Larger in the ${right.toLowerCase()}`, look: 'inkBand' }, ...(parts.some((part) => sideOf(part) === 'same') ? [{ key: 's', label: 'Within 2 points', look: 'outline' as const }] : [])]} />
      </div>
      <div className={styles.narrow}>
        <MirrorBars ariaLabel={ariaLabel} unit={PERCENT} leads="left" series={[{ key: 'l', name: left, side: 'left' }, { key: 'r', name: right, side: 'right' }]} rows={[...parts].sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap)).map((part) => ({ key: part.key, name: part.name, basis: gapText(part), values: [part.left, part.right] }))} />
      </div>
    </div>
  )
}
