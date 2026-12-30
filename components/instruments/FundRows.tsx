import type { CSSProperties, ReactNode } from 'react'
import Link from 'next/link'
import ShowAll from '@/components/instruments/ShowAll'
import { lateRows } from '@/lib/instruments/rows'
import styles from './FundRows.module.css'

type Row = { key: string; name: string; href?: string | null; /** What tells it apart from the others, or what its figures leave to say, under its name. */ says?: ReactNode }
export type FundFigure<Fund> = { label: string; cell: (fund: Fund) => ReactNode; /** Its column on a wide screen, for one that is not a short number. */ width?: string }

/**
 * Funds, or companies, one under the other, in the order given: each with a drawing, all on one scale, and then its figures. Narrow, the
 * drawing and the figures stand under the name. Without a drawing the names take its room.
 *
 * Usage: `<FundRows ariaLabel="Bond funds" funds={funds} drawing={{ head: <YearsScale scale={scale} />, of: (fund) => <YearsTrack scale={scale} … /> }} figures={[{ label: 'Yearly cost', cell: (fund) => … }]} />`
 */
export default function FundRows<Fund extends Row>({ ariaLabel, of = 'Fund', funds, drawing, figures, wide }: {
  ariaLabel: string
  /** What each row is, over the names. */
  of?: string
  funds: readonly Fund[]
  drawing?: { /** Over the drawings: what they are of, or their scale. */ head: ReactNode; of: (fund: Fund) => ReactNode }
  figures: readonly FundFigure<Fund>[]
  /** Rows it opens with on a wide screen; all of them without it. */
  wide?: number
}) {
  const late = lateRows(funds.length, { wide }), columns = { '--figures': figures.map(({ width = '5.5rem' }) => width).join(' '), '--count': figures.length } as CSSProperties
  return (
    <div className={styles.root} style={columns} data-drawn={drawing ? '' : undefined} data-pairs={figures.some(({ width }) => width) ? figures.length : undefined}>
      <div className={styles.head} aria-hidden="true">
        <span>{of}</span>{drawing ? <div>{drawing.head}</div> : null}{figures.map(({ label }) => <span key={label}>{label}</span>)}
      </div>
      <ShowAll late={late}>
        <ul className={styles.list} aria-label={ariaLabel}>
          {funds.map((fund, index) => (
            <li key={fund.key} data-late={late[index]}>
              <div className={styles.row}>
                <div className={styles.fund}>
                  {fund.href ? <Link prefetch={false} href={fund.href} className={styles.name}>{fund.name}</Link> : <span className={styles.name}>{fund.name}</span>}
                  {fund.says ? <span className={styles.says}>{fund.says}</span> : null}
                </div>
                {drawing ? <div className={styles.drawn}>{drawing.of(fund)}</div> : null}
                {figures.map(({ label, cell }) => <div key={label} className={styles.figure}><b>{label}</b>{cell(fund)}</div>)}
              </div>
            </li>
          ))}
        </ul>
      </ShowAll>
    </div>
  )
}
