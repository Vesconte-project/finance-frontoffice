'use client'

import { useCallback, useState, type KeyboardEvent, type PointerEvent } from 'react'
import Link from 'next/link'
import ChartTable from '@/components/charts/ChartTable'
import { ChartLegend, stepKey, useDismiss } from '@/components/charts/chartKit'
import type { MarginPanel } from '@/lib/instruments/charts-market'
import { domainOf, pathOf, scaleOf } from '@/lib/instruments/charts-time-geometry'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit, SeriesPoint } from '@/lib/instruments/view'
import styles from './MarginPanels.module.css'

const WIDE = 300, TALL = 56
const PERCENT: InstrumentUnit = { kind: 'percent' }

/**
 * One small panel a company: the price over its operating margin, quarter by quarter, each on
 * its own scale and never on one axis. The margins share a scale from panel to panel, so a
 * producer's swing and an airline's can be compared.
 *
 * Reading: hover, tap or the arrow keys read the same quarter in every panel.
 *
 * Usage: `<MarginPanels ariaLabel="Margin and oil price" priceLabel="Oil price" priceUnit={usd} panels={panels} />`
 */
export default function MarginPanels({ panels, priceLabel, priceUnit, ariaLabel }: {
  /** Same quarters in every one. */
  panels: readonly MarginPanel[]
  priceLabel: string
  priceUnit: InstrumentUnit
  ariaLabel: string
}) {
  const [index, setIndex] = useState<number | null>(null)
  const clear = useCallback(() => setIndex(null), [])
  const ref = useDismiss<HTMLDivElement>(index !== null, clear)
  const quarters = panels[0]?.margin.map((point) => point.date) ?? []
  const last = quarters.length - 1
  const at = index ?? last
  const x = scaleOf(0, Math.max(1, last), 3, WIDE - 3)
  const place = (points: readonly SeriesPoint[], [low, high]: readonly [number, number]) => points.map((point, order) => ({ x: x(order), y: scaleOf(low, high, TALL - 3, 3)(point.value) }))
  const margins = domainOf([0, ...panels.flatMap((panel) => panel.margin.map((point) => point.value))], 0.04)
  const prices = domainOf(panels[0]?.price.map((point) => point.value) ?? [], 0.04)
  const spoken = (order: number) => `${formatInstrumentDate(quarters[order] ?? '')}: ${panels.map((panel) => `${panel.name} ${formatInstrumentValue(panel.margin[order].value, PERCENT)}`).join(', ')}`
  const read = (event: PointerEvent<HTMLElement>) => {
    const frame = event.currentTarget.getBoundingClientRect()
    setIndex(Math.max(0, Math.min(last, Math.round(((event.clientX - frame.left) / frame.width) * last))))
  }
  return (
    <div className={styles.root}>
      <ChartLegend items={[{ key: 'price', label: priceLabel, look: 'ink' }, { key: 'margin', label: 'Operating margin', look: 'measure' }]} />
      <div
        ref={ref}
        className={styles.grid}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={Math.max(0, last)}
        aria-valuenow={at}
        aria-valuetext={spoken(at)}
        onKeyDown={(event: KeyboardEvent) => {
          const next = stepKey(event, index, quarters.length)
          if (next !== undefined) setIndex(next)
        }}
        onBlur={clear}
        data-swipe-ignore=""
      >
        {panels.map((panel) => (
          <article key={panel.key} className={styles.panel}>
            <p className={styles.name}>
              {panel.href ? <Link prefetch={false} href={panel.href}>{panel.name}</Link> : <strong>{panel.name}</strong>}
              <small>{panel.role}</small>
            </p>
            <div className={styles.plots} onPointerDown={read} onPointerMove={read} onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }}>
              {([['price', panel.price, prices], ['margin', panel.margin, margins]] as const).map(([kind, points, domain]) => {
                const placed = place(points, domain)
                const zero = scaleOf(domain[0], domain[1], TALL - 3, 3)(0)
                return (
                  <div key={kind} className={styles.line} data-kind={kind}>
                    <svg viewBox={`0 0 ${WIDE} ${TALL}`} preserveAspectRatio="none" aria-hidden="true">
                      {kind === 'margin' ? <path d={`${pathOf(placed)}L${WIDE - 3} ${zero}L3 ${zero}Z`} className={styles.area} /> : null}
                      {kind === 'margin' ? <line x1={0} x2={WIDE} y1={zero} y2={zero} className={styles.zero} /> : null}
                      <path d={pathOf(placed)} className={styles.path} />
                    </svg>
                    <i className={styles.dot} style={{ left: `${(placed[at].x / WIDE) * 100}%`, top: `${(placed[at].y / TALL) * 100}%` }} />
                  </div>
                )
              })}
            </div>
            <p className={styles.said} aria-hidden="true">
              <span>{formatInstrumentDate(quarters[at] ?? '')}</span>
              <span>{formatInstrumentValue(panel.price[at].value, priceUnit)}</span>
              <strong>{formatInstrumentValue(panel.margin[at].value, PERCENT)}</strong>
            </p>
          </article>
        ))}
      </div>
      <ChartTable
        caption={ariaLabel}
        head={['Quarter to', priceLabel, ...panels.map((panel) => panel.name)]}
        rows={() => quarters.map((date, order) => ({ key: date, cells: [formatInstrumentDate(date), formatInstrumentValue(panels[0].price[order].value, priceUnit), ...panels.map((panel) => formatInstrumentValue(panel.margin[order].value, PERCENT))] })).reverse()}
      />
    </div>
  )
}
