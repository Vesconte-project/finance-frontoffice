'use client'

import Link from 'next/link'
import SortTable, { type SortColumn } from '@/components/instruments/SortTable'
import MissingValue from '@/components/ui/MissingValue'
import { changeTone, formatInstrumentChange, formatInstrumentDate } from '@/lib/instruments/format'
import type { Dividends, WorldRow } from '@/lib/instruments/markets'
import styles from './ChangesTables.module.css'

/** What a heading stands over: a table, or names alone. */
export function ChangesGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className={styles.group}><h3>{title}</h3>{children}</section>
}

/**
 * How markets moved, by period. Those that count dividends and those that do not are two tables: a market is only put in
 * order beside its own sort. A row that is behind the others says its last day, and a change that does not start when its
 * period does says since when it is.
 *
 * Usage: `<ChangesTables title="World markets" item="Index" periods={periods} groups={groups} own={key} />`
 */
export default function ChangesTables({ title, item, periods, groups, own }: {
  title: string
  /** What a row is: "Index". */
  item: string
  periods: readonly string[]
  groups: readonly { basis: Dividends; rows: readonly WorldRow[] }[]
  /** The page's own row: always there, and no link. */
  own?: string
}) {
  const columns: SortColumn<WorldRow>[] = [
    {
      key: 'name', label: item, value: (row) => row.name,
      cell: (row) => <span className={styles.market}>{row.key === own ? <strong>{row.name}</strong> : <Link prefetch={false} href={row.href}>{row.name}</Link>}{row.says ? <small>{row.says}</small> : null}{row.why ? <small>{row.why}</small> : null}{row.date ? <small>to {formatInstrumentDate(row.date)}</small> : null}</span>,
    },
    ...periods.map((period): SortColumn<WorldRow> => ({
      key: period, label: period, numeric: true, value: (row) => row.changes[period],
      cell: (row) => { const value = row.changes[period]; return value === null ? <MissingValue reason={row.why ?? 'Not that old'} /> : <><span data-tone={changeTone(formatInstrumentChange({ value, unit: 'percent' }), 'price')}>{formatInstrumentChange({ value, unit: 'percent' })}</span>{row.late?.[period] ? <> <small className={styles.since}>{row.late[period]}</small></> : null}</> },
    })),
  ]
  return groups.map(({ basis, rows }) => (
    <ChangesGroup key={basis} title={basis === 'with dividends' ? 'With dividends' : 'Without dividends'}>
      <SortTable ariaLabel={`${title}, ${basis}`} columns={columns} rows={rows} rowKey={(row) => row.key} first="1Y" keep={(row) => row.key === own} />
    </ChangesGroup>
  ))
}

/** The ones without a figure, by name. */
export function ChangesNames({ rows }: { rows: readonly { key: string; name: string; href: string }[] }) {
  return <ul className={styles.names}>{rows.map(({ key, name, href }) => <li key={key}><Link prefetch={false} href={href}>{name}</Link></li>)}</ul>
}
