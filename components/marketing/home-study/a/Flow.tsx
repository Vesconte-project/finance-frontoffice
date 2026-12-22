'use client'

import { useState, type CSSProperties } from 'react'
import { AMOUNT, LAST, SHAPES, SHARE, YEARS, flowOf, heightsOf, lineOf, type FlowNode, type LineId, type Unit } from './record'
import styles from './Record.module.css'

type Props = {
  heights: readonly number[]
  line: LineId
  /** The latest year stays drawn in outline, so a small year is read against it. */
  outlined: boolean
  unit: Unit
  write: (id: LineId) => string
  /** What closes the sum between operating and net income, in words. */
  other: string
  onLine: (id: LineId) => void
}
type Variant = keyof typeof SHAPES

const LATEST = heightsOf(YEARS[LAST], AMOUNT)
const VARIANTS = Object.keys(SHAPES) as Variant[]

/** One filed year, from sales to net income, in the drawing and colours of our Financials tab. */
export default function Flow(props: Props) {
  return (
    <div className={styles.flow}>
      {VARIANTS.map((variant) => <Drawing key={variant} {...props} variant={variant} />)}
      <p className={styles.closing}>{props.other}</p>
    </div>
  )
}

function placeOf({ x, name }: FlowNode, width: number, bar: number): CSSProperties {
  const along = (at: number) => `${((at / width) * 100).toFixed(3)}%`
  // The last bar stands at the drawing's edge, and its name ends there with it.
  if (name.side === 'over' || name.side === 'under') return x + bar < width ? { left: along(x) } : { right: 0, textAlign: 'right', justifyItems: 'end' }
  if (name.side === 'right') return { left: along(x + bar), top: name.at }
  return { right: along(width - x - (name.side === 'on' ? bar : 0)), top: name.at }
}

function Drawing({ heights, line, outlined, unit, write, other, onLine, variant }: Props & { variant: Variant }) {
  const [hot, setHot] = useState<LineId | null>(null)
  const shape = SHAPES[variant]
  const { box, bar } = shape
  const { nodes, bands } = flowOf(heights, shape)
  const latest = flowOf(LATEST, shape)
  const lit = (id: LineId) => (id === line ? 'chosen' : id === hot ? 'hot' : undefined)
  const press = (id: LineId) => ({ onClick: () => onLine(id), onPointerEnter: () => setHot(id), onPointerLeave: () => setHot(null) })

  return (
    <div className={styles.drawing} data-variant={variant} style={{ height: box.height }} role="group" aria-label="From sales to net income">
      <svg viewBox={`0 0 ${box.width} ${box.height}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <g className={styles.outline} data-off={outlined ? undefined : ''}>
          {latest.bands.map((band) => <path key={band.to} d={band.d} />)}
          {latest.nodes.map((node) => <rect key={node.id} x={node.x} y={node.y} width={bar} height={node.height} />)}
        </g>
        {bands.map((band) => <path key={band.to} d={band.d} className={styles.band} data-role={band.role} data-lit={lit(band.to)} {...press(band.to)} />)}
        {nodes.map((node) => <rect key={node.id} x={node.x} y={node.y} width={bar} height={Math.max(node.height, 1)} className={styles.node} data-role={node.role} {...press(node.id)} />)}
      </svg>
      {outlined ? <span className={styles.outlineYear} style={{ '--bar': `${(shape.x.sales / box.width) * 100}%`, top: latest.nodes[0].y } as CSSProperties}>{YEARS[LAST].fiscalYear}</span> : null}
      {nodes.map((node) => {
        const { label, short } = lineOf(node.id)
        const compact = variant === 'compact'
        return (
          <button
            key={node.id}
            type="button"
            className={styles.label}
            data-side={node.name.side}
            data-hot={hot === node.id ? '' : undefined}
            disabled={unit === SHARE && node.id === 'sales'}
            aria-pressed={line === node.id}
            aria-label={compact && short ? `${label} ${write(node.id)}` : undefined}
            style={placeOf(node, box.width, bar)}
            {...press(node.id)}
          >
            <span className={styles.name}>{compact ? short ?? label : label}</span>
            <span className={styles.value}>{write(node.id)}</span>
            {node.id === 'netIncome' ? <span className={styles.other}>{other}</span> : null}
          </button>
        )
      })}
    </div>
  )
}
