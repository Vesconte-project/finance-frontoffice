import type { CSSProperties } from 'react'
import { hue } from '@/components/companies/FigureTile'
import { valueOf, type Company } from '@/lib/companies/contract'
import { leavesAt, type Stem } from '@/lib/watched/branch'
import { BRANCH_Y, type Shape } from '@/lib/watched/columns'
import type { Column } from './columns'
import styles from './List.module.css'

/** Under the top edge of an open card, which hides the rest. */
const UNDER_CARD = 16

/** Where the line leaves for the value of a company, down its row. */
function leaves({ key, cloud, stem }: Column, company: Company, shape: Shape): number | null {
  const value = valueOf(company, key)
  return value === null ? null : leavesAt({ stem, at: cloud.xOf(value), y: BRANCH_Y[shape] })
}

/** The falling lines behind one row: each goes on under it, or ends at the branch of the last company with a value. */
export default function Stems({ columns, stems, shape, company, open }: {
  columns: readonly Column[]
  stems: readonly Stem[]
  shape: Shape
  company: Company | null
  open: boolean
}) {
  const ends = columns.map((column, index) => {
    if (stems[index] === 'none') return null
    if (stems[index] === 'through' || !company) return 'under'
    return open ? UNDER_CARD : leaves(column, company, shape)
  })
  return <Lines columns={columns} ends={ends} fromTop={open} />
}

/** On an open card, over its surface: each line comes from its top to the company's branch. */
export function CardStems({ columns, shape, company }: { columns: readonly Column[]; shape: Shape; company: Company }) {
  return <Lines columns={columns} ends={columns.map((column) => leaves(column, company, shape))} />
}

/** A line goes on under the row, ends so far down its cells, or is not there. */
function Lines({ columns, ends, fromTop = false }: { columns: readonly Column[]; ends: readonly (number | 'under' | null)[]; fromTop?: boolean }) {
  if (ends.every((end) => end === null)) return null
  return (
    <div className={styles.stems} data-from-top={fromTop ? '' : undefined} aria-hidden="true">
      {columns.map((column, index) => {
        const end = ends[index]
        return (
          <span key={column.key} style={hue(column)}>
            {end === null || end === undefined ? null : (
              <svg style={{ left: column.nudge, ...(end !== 'under' && { '--end': `${end}px` }) } as CSSProperties} data-ends={end === 'under' ? undefined : ''}>
                <line x1={column.stem} x2={column.stem} y1="0" y2="100%" />
              </svg>
            )}
          </span>
        )
      })}
    </div>
  )
}
