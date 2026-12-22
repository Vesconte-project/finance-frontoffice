import type { CSSProperties } from 'react'
import Link from 'next/link'
import { ChartLegend } from '@/components/charts/chartKit'
import MissingValue from '@/components/ui/MissingValue'
import type { StateRow } from '@/lib/instruments/country'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import styles from './Country.module.css'

/**
 * Each figure of a country on its own 20 years: the whole reach, the middle half of it, where
 * it stands now and where the country beside stands. A row opens the figure's page.
 *
 * Usage: `<StateRows name="Portugal" rows={rows} />`
 */
export default function StateRows({ name, rows }: { name: string; rows: readonly StateRow[] }) {
  const other = rows.find((row) => row.beside)?.beside?.name
  return (
    <>
      <ChartLegend label="Marks" items={[{ key: 'now', label: name, look: 'measureDot' }, ...(other ? [{ key: 'beside', label: other, look: 'inkRing' as const }] : []), { key: 'middle', label: 'Middle half of 20 years', look: 'band' }]} />
      <ul className={styles.state}>
        {rows.map((row) => {
          const beside = row.beside?.value ?? null
          const low = Math.min(row.low, beside ?? row.low), high = Math.max(row.high, beside ?? row.high)
          const place = (value: number) => `${((value - low) / (high - low || 1)) * 100}%`
          const text = (value: number) => formatInstrumentValue(value, row.unit)
          const body = (
            <>
              <span>
                <span className={styles.stateName}>{row.name}</span>
                <span className={styles.stateDate}>{row.shared ?? formatInstrumentDate(row.date)}</span>
              </span>
              <span className={styles.scale} role="img" aria-label={`20 years from ${text(row.low)} to ${text(row.high)}${beside === null ? '' : `, ${row.beside!.name} ${text(beside)}`}`}>
                <i className={styles.reach} style={{ left: place(row.low), right: `calc(100% - ${place(row.high)})` } as CSSProperties} />
                <i className={styles.middle} style={{ left: place(row.middle[0]), right: `calc(100% - ${place(row.middle[1])})` }} />
                {beside === null ? null : <i className={styles.ring} style={{ left: place(beside) }} />}
                {row.value === null ? null : <i className={styles.dot} style={{ left: place(row.value) }} />}
                <span className={styles.ends} style={{ left: place(row.low) }}>{text(row.low)}</span>
                <span className={styles.ends} data-end="high" style={{ left: place(row.high) }}>{text(row.high)}</span>
              </span>
              <span className={styles.stateValue}>
                {row.value === null ? <MissingValue variant="label" reason={row.missing ?? 'Not known'} /> : text(row.value)}
                {beside === null ? null : <small>{text(beside)}</small>}
              </span>
            </>
          )
          return <li key={row.key}>{row.href ? <Link prefetch={false} href={row.href} className={styles.stateRow}>{body}</Link> : <div className={styles.stateRow}>{body}</div>}</li>
        })}
      </ul>
    </>
  )
}
