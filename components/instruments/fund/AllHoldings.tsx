'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import MembersTable from '@/components/instruments/MembersTable'
import MarketLimit from '@/components/stocks/MarketLimit'
import { othersOf, type MemberRow } from '@/lib/instruments/charts-funds'
import type { FundRows, FundTable } from '@/lib/instruments/fund'
import { instrumentHref } from '@/lib/instruments/href'
import { LIST_FIRST } from '@/lib/instruments/rows'
import { marketLimitNotice, marketLimitWait } from '@/lib/market-limit'

class RowsError extends Error {
  constructor(readonly status: number, readonly retryAfter: string | null, readonly signedIn: boolean) { super('Rows not read') }
}

/**
 * Every holding of a fund that can have many thousands: the page comes with the largest, and the others are
 * read when the reader asks for them, a page at a time, and drawn a few at a time. Totals and filters count all of them from the start.
 */
export default function AllHoldings({ table, itemName }: { table: FundTable; itemName: string }) {
  const { symbol, reference, date, columns, count, pages, groups } = table
  const router = useRouter()
  const [rows, setRows] = useState(table.rows)
  /** Pages read so far. */
  const [read, setRead] = useState(0)
  const [state, setState] = useState<'idle' | 'busy' | 'failed' | { wait: string; signedIn: boolean }>('idle')
  const others = useMemo(() => othersOf(groups, rows, columns.flatMap((column) => (column.filter ? [column.key] : []))), [groups, rows, columns])

  /** Reads on until `enough` rows are here, or all of them. */
  async function reach(enough: (rows: readonly MemberRow[]) => boolean) {
    if (state === 'busy') return
    let held: readonly MemberRow[] = rows, next = read
    setState('busy')
    try {
      while (held.length < count && next < pages && !enough(held)) {
        const response = await fetch(`/api/instruments/${encodeURIComponent(symbol)}/members?date=${date}&page=${next}`, { cache: 'no-store', credentials: 'same-origin' })
        if (!response.ok) {
          const said = await response.json().catch(() => null) as { signedIn?: unknown } | null
          throw new RowsError(response.status, response.headers.get('retry-after'), said?.signedIn === true)
        }
        const page = await response.json() as FundRows
        // The list was replaced since the page was drawn: rows of two lists never stand together.
        if (page.reference !== reference) { router.refresh(); setState('idle'); return }
        // The first page begins with the rows that came with the table.
        held = next === 0 ? page.rows : [...held, ...page.rows]
        next += 1
      }
      setState('idle')
    } catch (error) {
      const limit = marketLimitNotice(error)
      setState(limit ? { wait: marketLimitWait(limit), signedIn: error instanceof RowsError && error.signedIn } : 'failed')
    }
    setRows(held)
    setRead(next)
  }

  return (
    <>
      <MembersTable
        ariaLabel="All holdings" itemName={itemName} columns={columns} rows={rows} others={others} phone={LIST_FIRST}
        more={count > table.rows.length ? { read: reach, busy: state === 'busy', failed: state === 'failed' } : undefined}
      />
      {typeof state === 'object' ? <MarketLimit {...state} page={instrumentHref('fund', symbol, 'holdings')} /> : null}
    </>
  )
}
