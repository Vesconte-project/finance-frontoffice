'use client'

import { useCallback, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react'
import Link from 'next/link'
import ChartContainer from '@/components/charts/ChartContainer'
import ChartTable from '@/components/charts/ChartTable'
import temporal from '@/components/charts/TemporalLineChart.module.css'
import { ChartLegend, Reading, stepKey, useDismiss } from '@/components/charts/chartKit'
import type { CostBlock } from '@/lib/instruments/charts-market'
import { niceTicks, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatAxisValue, formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './CostCurve.module.css'

/**
 * Who earns money at today's price: one block for each producer, as wide as its output and as
 * high as its cost for one unit, cheapest first, with the price across them. What stands
 * under the line earns; the part of the output that costs more is written.
 *
 * Narrow (under 36rem): the same blocks as rows with the price down through them, since a
 * block a few pixels wide could carry no name.
 *
 * Usage: `<CostCurve ariaLabel="Cost of a barrel" unit={usd} outputLabel="Million barrels a day" blocks={blocks} price={{ value: 68.4, label: 'WTI, Dec 18, 2026' }} />`
 */
export default function CostCurve({ blocks, unit, price, outputLabel, ariaLabel }: {
  /** Cheapest first. */
  blocks: readonly CostBlock[]
  unit: InstrumentUnit
  price: { value: number; label: string }
  /** What the width measures, with its unit. */
  outputLabel: string
  ariaLabel: string
}) {
  const [index, setIndex] = useState<number | null>(null)
  const clear = useCallback(() => setIndex(null), [])
  const ref = useDismiss<HTMLDivElement>(index !== null, clear)
  const { placed, total, most } = useMemo(() => {
    const placed = blocks.reduce<(CostBlock & { from: number; to: number })[]>((before, block) => {
      const from = before.at(-1)?.to ?? 0
      return [...before, { ...block, from, to: from + block.output }]
    }, [])
    return { placed, total: placed.at(-1)?.to ?? 1, most: Math.max(price.value, ...blocks.map((block) => block.cost)) * 1.08 }
  }, [blocks, price.value])
  const written = (output: number) => output.toLocaleString('en-US', { maximumFractionDigits: 1 })
  const spoken = (at: number) => (placed[at] ? `${placed[at].name}: ${formatInstrumentValue(placed[at].cost, unit)}, ${outputLabel} ${written(placed[at].output)}` : '')
  return (
    <div className={styles.root}>
      <ChartLegend label="Marks" items={[
        { key: 'named', label: 'Earns at this price', look: 'box' },
        { key: 'above', label: 'Costs more', look: 'quietBox' },
        { key: 'price', label: `${price.label}, ${formatInstrumentValue(price.value, unit)}`, look: 'reference' },
      ]} />
      <div
        ref={ref}
        className={styles.plot}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={Math.max(0, placed.length - 1)}
        aria-valuenow={index ?? 0}
        aria-valuetext={spoken(index ?? 0)}
        onKeyDown={(event: KeyboardEvent) => {
          const next = stepKey(event, index, placed.length, 0)
          if (next !== undefined) setIndex(next)
        }}
        onBlur={clear}
        data-swipe-ignore=""
      >
        <ChartContainer className={styles.container} loadingText="">
          {({ width, height }) => {
            const ticks = niceTicks(0, most, 5)
            const right = Math.max(...ticks.map((tick) => formatAxisValue(tick, unit).length)) * 7.3 + 12
            const box = { left: 4, right: width - right, top: 8, bottom: height - 24 }
            const x = scaleOf(0, total, box.left, box.right), y = scaleOf(0, most, box.bottom, box.top)
            const lit = index === null ? null : placed[index] ?? null
            const read = (event: PointerEvent<SVGRectElement>) => {
              const frame = event.currentTarget.getBoundingClientRect()
              const output = ((event.clientX - frame.left) / frame.width) * total
              setIndex(Math.max(0, placed.findIndex((block) => output <= block.to)))
            }
            return (
              <div className={styles.canvas}>
                <svg width={width} height={height} className={styles.svg} aria-hidden="true">
                  {ticks.map((tick) => (
                    <g key={tick}>
                      <line x1={box.left} x2={box.right} y1={y(tick)} y2={y(tick)} className={temporal.gridLine} />
                      <text x={width - 2} y={y(tick) + 4} textAnchor="end" className={temporal.axisValue}>{formatAxisValue(tick, unit)}</text>
                    </g>
                  ))}
                  {placed.map((block, order) => {
                    const left = x(block.from), wide = Math.max(1, x(block.to) - left - 1.5), tall = box.bottom - y(block.cost)
                    const length = block.name.length * 6.7
                    // A name lies across its block, or stands up in it.
                    const across = wide >= length + 12 && tall > 22, up = !across && wide >= 16 && tall >= length + 14
                    return (
                      <g key={block.key}>
                        <rect x={left} y={y(block.cost)} width={wide} height={tall} rx="2" className={styles.block} data-above={block.cost > price.value ? 'true' : undefined} data-lit={order === index ? 'true' : undefined} />
                        {across ? <text x={left + wide / 2} y={box.bottom - 10} textAnchor="middle" className={styles.name} data-above={block.cost > price.value ? 'true' : undefined}>{block.name}</text> : null}
                        {up ? <text transform={`translate(${(left + wide / 2 + 4).toFixed(1)} ${box.bottom - 8}) rotate(-90)`} className={styles.name} data-above={block.cost > price.value ? 'true' : undefined}>{block.name}</text> : null}
                      </g>
                    )
                  })}
                  <line x1={box.left} x2={box.right} y1={y(price.value)} y2={y(price.value)} className={styles.price} />
                  {niceTicks(0, total, 6).map((tick) => <text key={tick} x={Math.max(6, x(tick))} y={height - 5} textAnchor="middle" className={temporal.axisLabel}>{tick}</text>)}
                  <rect x={box.left} y={0} width={Math.max(1, box.right - box.left)} height={height} fill="transparent" onPointerDown={read} onPointerMove={read} onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }} />
                </svg>
                {lit ? <Reading at={{ x: (x(lit.from) + x(lit.to)) / 2, y: y(lit.cost) }} bounds={{ width, height }} title={lit.name} rows={[{ key: 'cost', label: 'Cost', value: formatInstrumentValue(lit.cost, unit) }, { key: 'output', label: outputLabel, value: written(lit.output) }]} /> : null}
              </div>
            )
          }}
        </ChartContainer>
      </div>
      <p className={styles.axisName}>{outputLabel}, added up</p>
      <ol className={styles.rows} aria-label={ariaLabel}>
        {blocks.map((block) => {
          const body = (
            <>
              <span className={styles.rowName}>{block.name}<small>{written(block.output)}</small></span>
              <span className={styles.rowValue}>{formatInstrumentValue(block.cost, unit)}</span>
              <span className={styles.track} aria-hidden="true">
                <i className={styles.bar} data-above={block.cost > price.value ? 'true' : undefined} style={{ width: `${(block.cost / most) * 100}%` }} />
                <i className={styles.mark} style={{ left: `${(price.value / most) * 100}%` }} />
              </span>
            </>
          )
          return <li key={block.key}>{block.href ? <Link prefetch={false} href={block.href} className={styles.row}>{body}</Link> : <div className={styles.row}>{body}</div>}</li>
        })}
      </ol>
      <div className={styles.table}>
        <ChartTable
          caption={ariaLabel}
          head={['Producer', 'Cost', outputLabel]}
          rows={() => blocks.map((block) => ({ key: block.key, cells: [block.href ? <Link key="name" prefetch={false} href={block.href}>{block.name}</Link> : block.name, formatInstrumentValue(block.cost, unit), written(block.output)] }))}
        />
      </div>
    </div>
  )
}
