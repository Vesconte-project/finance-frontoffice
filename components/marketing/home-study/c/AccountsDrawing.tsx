'use client'

import type { CSSProperties } from 'react'
import type { FiledYear } from '../apple-accounts'
import { LAST_YEAR, NODE, PART, PARTS, YEARS, flowOf, money, sharesOf, type Part } from './accounts'
import { pointing } from './pointing'
import { rove } from './roving'
import { useGlide } from './use-glide'
import styles from './Drawings.module.css'

const LABEL_ROOM = 138
/** On a phone: the name of sales stands over its bar, and the last names clear the lens below. */
const TALL_HEAD = 32
const TALL_FOOT = 58
const LATEST = sharesOf(YEARS[LAST_YEAR])

/** Which steps a part's money passes through, from sales to its end. */
const PATH: Record<Part, readonly Part[]> = {
  sales: PARTS,
  costOfSales: ['sales', 'costOfSales'],
  grossProfit: ['sales', 'grossProfit', 'research', 'selling', 'operatingIncome', 'incomeTax', 'netIncome'],
  research: ['sales', 'grossProfit', 'research'],
  selling: ['sales', 'grossProfit', 'selling'],
  operatingIncome: ['sales', 'grossProfit', 'operatingIncome', 'incomeTax', 'netIncome'],
  incomeTax: ['sales', 'grossProfit', 'operatingIncome', 'incomeTax'],
  netIncome: ['sales', 'grossProfit', 'operatingIncome', 'netIncome'],
}

/**
 * A year's sales, step by step, down to what was left. The year changes and the same bands move,
 * and the latest year stays as an outline, so any year is read against it.
 */
export default function AccountsDrawing({ year, width, height, tall, rise, chosen, pointed, onChoose, onPoint }: {
  year: FiledYear
  width: number
  height: number
  tall: boolean
  rise: boolean
  chosen: Part
  pointed: Part | null
  onChoose: (part: Part) => void
  onPoint: (part: Part | null) => void
}) {
  const shares = useGlide(sharesOf(year), { rise })
  const start = tall ? TALL_HEAD : 0
  const run = tall ? height - start - NODE - TALL_FOOT : width - NODE - LABEL_ROOM
  const levels = [0, run / 3, (run * 2) / 3, run].map((level) => start + level)
  const room = tall
    ? width < 300 ? { cross: 20, research: 4, selling: 12, step: 62, tax: 62 } : { cross: 20, research: 64, selling: 16, step: 66, tax: 110 }
    : { cross: 74, research: 62, selling: 28, step: 0, tax: 176 }
  const { nodes, bands } = flowOf(shares, { width, height, tall }, levels, room)
  // The latest year's sizes, each from the edge its part grows from.
  const latest = year === YEARS[LAST_YEAR] ? [] : flowOf(LATEST, { width, height, tall }, levels, room).nodes.flatMap((node) => {
    if (node.part === 'sales') return []
    const now = nodes.find((item) => item.part === node.part)!
    return [node.part !== 'selling' ? node : tall ? { ...node, x: now.x } : { ...node, y: now.y }]
  })
  const path = pointed ? PATH[pointed] : null

  const place = (node: (typeof nodes)[number]): CSSProperties => {
    if (!tall && node.part === 'sales') return { left: -7, top: node.y - 48 }
    if (!tall) {
      // A step's name stands in the band that goes on from it, never across the ones that leave.
      const on = nodes.find((item) => item.part === (node.part === 'grossProfit' ? 'operatingIncome' : node.part === 'operatingIncome' ? 'netIncome' : node.part))!
      return { left: node.x + NODE + 4, top: Math.max(20, Math.min(height - 22, on.y + on.height / 2)), transform: 'translateY(-50%)' }
    }
    if (node.part === 'sales') return { left: node.x - 5, top: 0 }
    // Broken over three lines, it stands inside what goes on to net income, clear of the tax that leaves.
    if (node.part === 'operatingIncome') return { left: Math.min(nodes.find((item) => item.part === 'netIncome')!.x + 4, width - 66), top: node.y + NODE + 4 }
    const right = node.part === 'grossProfit' || node.part === 'netIncome'
    return right ? { right: 0, top: node.y + NODE + 3 } : { left: Math.max(0, node.x) - 1, top: node.y + NODE + 3 }
  }

  return (
    <div className={styles.flow} role="group" aria-label={`Where Apple's sales went, fiscal ${year.fiscalYear}`} data-tall={tall || undefined} onKeyDown={rove} onPointerLeave={() => onPoint(null)}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
        {bands.map((band) => (
          <path
            key={`${band.from}-${band.to}`} d={band.d} className={styles.band} data-tone={PART[band.to].role}
            data-off={(path && !(path.includes(band.to) && path.includes(band.from))) || undefined}
            onPointerMove={(event) => { if (pointing(event)) onPoint(band.to) }} onClick={() => onChoose(band.to)}
          />
        ))}
        {nodes.map((node) => (
          <rect
            key={node.part} x={node.x} y={node.y} width={node.width} height={node.height} className={styles.node}
            data-tone={PART[node.part].role} data-chosen={node.part === chosen || undefined} data-off={(path && !path.includes(node.part)) || undefined}
            onPointerMove={(event) => { if (pointing(event)) onPoint(node.part) }} onClick={() => onChoose(node.part)}
          />
        ))}
        {latest.map((node) => (
          <rect key={node.part} className={styles.latest} x={node.x - (tall ? 0 : 3.5)} y={node.y - (tall ? 3.5 : 0)} width={node.width + (tall ? 0 : 7)} height={node.height + (tall ? 7 : 0)} />
        ))}
      </svg>
      {nodes.map((node) => (
        <button
          key={node.part} type="button" data-mark="" className={styles.label} style={place(node)}
          tabIndex={node.part === chosen ? 0 : -1} aria-pressed={node.part === chosen}
          data-line={(tall && node.part === 'sales') || undefined}
          aria-label={`${PART[node.part].label}, ${money(year[node.part])}`}
          onPointerMove={(event) => { if (pointing(event)) onPoint(node.part) }}
          onFocus={() => onPoint(node.part)} onBlur={() => onPoint(null)} onClick={() => onChoose(node.part)}
        >
          {(tall && node.part === 'operatingIncome' ? PART.operatingIncome.label.split(' ') : [PART[node.part].label]).map((line) => <span key={line}>{line}</span>)}
          <strong>{money(year[node.part])}</strong>
        </button>
      ))}
    </div>
  )
}
