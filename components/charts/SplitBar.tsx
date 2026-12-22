'use client'

import ChartContainer from '@/components/charts/ChartContainer'
import shades from '@/components/charts/PartShades.module.css'
import MissingValue from '@/components/ui/MissingValue'
import type { InstrumentUnit, SplitPart, SplitTotal } from '@/lib/instruments/charts'
import { formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { checkedParts, partShades, splitSpans, spreadLabels } from '@/lib/instruments/parts'
import styles from './SplitBar.module.css'

/**
 * A total as one bar of signed parts: what added stands right of zero, what took away left
 * of it, and a marker stands on the sum. Two to six parts; more is a `Waterfall`.
 *
 * Phone: the same bar without labels, and under it one line per part with its swatch, ending
 * in the total. Labels beside the bar would sit on top of each other at that width.
 *
 * Usage: `<SplitBar ariaLabel="Yearly return" unit={{ kind: 'percent' }} parts={parts} total={{ name: 'My return', value: 6.3 }} />`
 */
export default function SplitBar({ parts, total, unit, ariaLabel, signed = true }: {
  parts: readonly SplitPart[]
  total: SplitTotal
  unit: InstrumentUnit
  ariaLabel: string
  /** Off for a plain sum, such as a yield and the parts it is made of. */
  signed?: boolean
}) {
  if (parts.length === 0) return <MissingValue variant="label" subject={ariaLabel} reason="Not known" />
  const drawn = checkedParts(parts, total.value, unit.kind)
  const shade = partShades(drawn)
  const { spans, low, high } = splitSpans(drawn.map((part) => part.value))
  const text = (value: number) => (signed ? formatSignedInstrumentValue(value, unit) : formatInstrumentValue(value, unit))
  const min = Math.min(low, total.value), max = Math.max(high, total.value)
  const span = max - min || 1
  const share = (value: number) => (value - min) / span
  return (
    <div className={styles.root} data-split-bar="">
      <div className={styles.plot} aria-hidden="true">
        <ChartContainer className={styles.container} loadingText="">
          {({ width }) => {
            const edge = 6
            const xOf = (value: number) => edge + share(value) * (width - edge * 2)
            const wide = width >= 560
            const barY = wide ? 62 : 8
            const labels = drawn.map((part, index) => ({ at: (xOf(spans[index].from) + xOf(spans[index].to)) / 2, width: Math.max(part.name.length * 6.9, text(part.value).length * 8.4) }))
            const centres = spreadLabels(labels, 0, width, 18)
            return (
              <svg width={width} height={wide ? 142 : 60} className={styles.svg}>
                <defs>
                  <pattern id="split-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <rect width="6" height="6" className={styles.hatchBack} /><line x1="0" x2="0" y1="0" y2="6" className={styles.hatchLine} />
                  </pattern>
                </defs>
                {drawn.map((part, index) => {
                  const x = xOf(spans[index].from), wide1 = xOf(spans[index].to) - x
                  return (
                    <g key={part.key} className={shades.shade} data-shade={shade[index]}>
                      <rect x={x + 1} y={barY} width={Math.max(1.5, wide1 - 2)} height={34} rx={2} className={styles.part} data-kind={part.kind} />
                      {wide ? (
                        <>
                          <polyline points={`${centres[index]},42 ${centres[index]},48 ${labels[index].at},56 ${labels[index].at},${barY}`} className={styles.leader} />
                          <text x={centres[index]} y={14} textAnchor="middle" className={styles.name}>{part.name}</text>
                          <text x={centres[index]} y={34} textAnchor="middle" className={styles.value}>{text(part.value)}</text>
                        </>
                      ) : null}
                    </g>
                  )
                })}
                {min < 0 ? <line x1={xOf(0)} x2={xOf(0)} y1={barY - 6} y2={barY + 40} className={styles.zero} /> : null}
                <path d={`M${xOf(total.value)} ${barY + 37}l5 8h-10Z`} className={styles.marker} />
                <line x1={xOf(total.value)} x2={xOf(total.value)} y1={barY - 3} y2={barY + 38} className={styles.sum} />
                {wide ? (
                  <text x={Math.max(70, Math.min(width - 70, xOf(total.value)))} y={barY + 66} textAnchor="middle" className={styles.total}>{total.name} {text(total.value)}</text>
                ) : null}
              </svg>
            )
          }}
        </ChartContainer>
      </div>
      <dl className={styles.list} aria-label={ariaLabel}>
        {drawn.map((part, index) => (
          <div key={part.key}>
            <dt><i className={`${shades.shade} ${shades.swatch}`} data-shade={shade[index]} aria-hidden="true" />{part.name}</dt>
            <dd>{text(part.value)}</dd>
          </div>
        ))}
        <div className={styles.listTotal}>
          <dt>{total.name}</dt>
          <dd>{text(total.value)}</dd>
        </div>
      </dl>
    </div>
  )
}
