'use client'

import { useCallback, useState, type KeyboardEvent, type PointerEvent } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import ChartTable from '@/components/charts/ChartTable'
import { ChartLegend, Reading, stepKey, useDismiss } from '@/components/charts/chartKit'
import MissingValue from '@/components/ui/MissingValue'
import { domainOf, niceTicks, scaleOf } from '@/lib/instruments/charts-time-geometry'
import type { ReleaseHistory } from '@/lib/instruments/country'
import { changeTone, formatAxisValue, formatInstrumentChange, formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { formatMonthYearTick } from '@/lib/format-date'
import styles from './Country.module.css'

/**
 * A release's last twelve times: what was expected and what came out as a pair of dots, and
 * under each pair how the market closed that day.
 *
 * Usage: `<PastReleases history={inflation} market="Lisbon index" />`
 */
export default function PastReleases({ history, market }: { history: ReleaseHistory; market: string }) {
  const [active, setActive] = useState<number | null>(null)
  const clear = useCallback(() => setActive(null), [])
  const ref = useDismiss<HTMLDivElement>(active !== null, clear)
  const { items, unit } = history
  if (items.length === 0) return <MissingValue variant="label" subject={history.label} reason="Not known" />
  const text = (value: number) => formatInstrumentValue(value, unit)
  const spoken = (index: number) => {
    const item = items[index]
    return `${formatInstrumentDate(item.date)}: published ${text(item.published)}${item.expected === null ? '' : `, expected ${text(item.expected)}`}, ${market} ${formatInstrumentChange({ value: item.move, unit: 'percent' })}`
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const next = stepKey(event, active, items.length)
    if (next !== undefined) setActive(next)
  }
  return (
    <>
      <ChartLegend label="Marks" items={[{ key: 'published', label: 'Published', look: 'measureDot' }, { key: 'expected', label: 'Expected', look: 'inkRing' }]} />
      <div ref={ref} className={styles.releases} role="slider" tabIndex={0} aria-label={`${history.label}, last ${items.length} releases`} aria-valuemin={1} aria-valuemax={items.length} aria-valuenow={(active ?? items.length - 1) + 1} aria-valuetext={spoken(active ?? items.length - 1)} onKeyDown={onKeyDown} onBlur={clear} onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }} data-swipe-ignore="">
        <ChartContainer className="h-full w-full" loadingText="">
          {({ width, height }) => {
            const split = height * 0.62, right = 46, step = (width - right) / items.length
            const x = (index: number) => step * (index + 0.5)
            const [low, high] = domainOf(items.flatMap((item) => [item.published, ...(item.expected === null ? [] : [item.expected])]), 0.14)
            const y = scaleOf(low, high, split - 14, 12)
            const most = Math.max(...items.map((item) => Math.abs(item.move)), 0.1)
            // As many decimals as the finest line needs, the same on each: 2.40%, 2.20%, 2.00%.
            const ticks = niceTicks(low, high, 4), finest = Math.max(...ticks.map((tick) => String(Number(tick.toFixed(4))).split('.')[1]?.length ?? 0))
            const tickUnit = unit.kind === 'percent' ? { ...unit, decimals: Math.max(finest, unit.decimals ?? 0) } : unit
            const top = split + 26, foot = height - 24, zero = (top + foot) / 2, reach = (foot - top) / 2
            const every = step < 44 ? 3 : step < 70 ? 2 : 1
            const read = (event: PointerEvent<SVGSVGElement>) => {
              const box = event.currentTarget.getBoundingClientRect()
              setActive(Math.max(0, Math.min(items.length - 1, Math.floor((event.clientX - box.left) / step))))
            }
            const lit = active === null ? null : items[active]
            return (
              <>
                <svg width={width} height={height} aria-hidden="true" onPointerMove={read} onPointerDown={read}>
                  {active === null ? null : <rect x={x(active) - step / 2} y={0} width={step} height={height - 18} className={styles.lit} />}
                  {ticks.map((tick) => (
                    <g key={tick}>
                      <line x1={0} x2={width - right} y1={y(tick)} y2={y(tick)} className={styles.grid} />
                      <text x={width - 2} y={y(tick) + 4} textAnchor="end" className={styles.tick}>{formatInstrumentValue(tick, tickUnit)}</text>
                    </g>
                  ))}
                  <text x={0} y={split + 14} className={styles.caption}>{market} that day</text>
                  <line x1={0} x2={width - right} y1={zero} y2={zero} className={styles.zero} />
                  {[most, -most].map((tick) => <text key={tick} x={width - 2} y={zero - (tick / most) * reach + 4} textAnchor="end" className={styles.tick}>{formatAxisValue(Number(tick.toFixed(1)), { kind: 'percent' })}</text>)}
                  {items.map((item, index) => {
                    const size = (Math.abs(item.move) / most) * reach, wide = Math.min(26, step * 0.55)
                    return (
                      <g key={item.date}>
                        {item.expected === null ? null : <line x1={x(index)} x2={x(index)} y1={y(item.expected)} y2={y(item.published)} className={styles.stem} />}
                        {item.expected === null ? null : <circle cx={x(index)} cy={y(item.expected)} r={6.5} className={styles.expected} />}
                        <circle cx={x(index)} cy={y(item.published)} r={4.5} className={styles.published} />
                        <rect x={x(index) - wide / 2} y={item.move >= 0 ? zero - size : zero} width={wide} height={Math.max(1, size)} rx={2} className={styles.moved} data-tone={changeTone(formatInstrumentChange({ value: item.move, unit: 'percent' }), 'price')} />
                        {(items.length - 1 - index) % every === 0 ? <text x={x(index)} y={height - 4} textAnchor="middle" className={styles.tick}>{formatMonthYearTick(item.period)}</text> : null}
                      </g>
                    )
                  })}
                </svg>
                {lit && active !== null ? (
                  <Reading
                    at={{ x: x(active), y: y(lit.published) }}
                    bounds={{ width, height }}
                    title={formatInstrumentDate(lit.date)}
                    rows={[
                      { key: 'p', label: 'Published', value: text(lit.published) },
                      ...(lit.expected === null ? [] : [{ key: 'e', label: 'Expected', value: text(lit.expected) }]),
                      { key: 'm', label: 'Market that day', value: formatInstrumentChange({ value: lit.move, unit: 'percent' }) },
                    ]}
                  />
                ) : null}
              </>
            )
          }}
        </ChartContainer>
      </div>
      <ChartTable caption={`${history.label}, last releases`} head={['Released', 'Published', 'Expected', 'Market that day']} rows={() => [...items].reverse().map((item) => ({ key: item.date, cells: [formatInstrumentDate(item.date), text(item.published), item.expected === null ? <MissingValue key="e" reason="No forecasts" /> : text(item.expected), formatInstrumentChange({ value: item.move, unit: 'percent' })] }))} />
    </>
  )
}
