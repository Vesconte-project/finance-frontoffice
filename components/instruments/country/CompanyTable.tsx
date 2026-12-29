'use client'

import Link from 'next/link'
import { buttonClass } from '@/components/ui/Button'
import OwnFigure from '@/components/companies/OwnFigure'
import SortTable, { type SortColumn } from '@/components/instruments/SortTable'
import MissingValue from '@/components/ui/MissingValue'
import StatePrompt from '@/components/ui/StatePrompt'
import { dividendText } from '@/lib/dividend'
import type { CompanyList, CompanySort } from '@/lib/instruments/country'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'

const PERCENT = { kind: 'percent' } as const

/**
 * A country's companies, sorted and filtered by the page that asks for them. It draws the
 * rows it is given; how many more there are comes as a count, never as hidden rows.
 */
export default function CompanyTable({ list, sort, onSort, currency, country, showBased }: {
  list: CompanyList
  sort: CompanySort
  onSort: (sort: CompanySort) => void
  currency: string
  country: string
  /** Some of these are based elsewhere, and say where. */
  showBased: boolean
}) {
  const money = { kind: 'money-compact', currency } as const
  const columns: SortColumn<CompanyList['rows'][number]>[] = [
    { key: 'name', label: 'Company', cell: (row) => (row.href ? <Link prefetch={false} href={row.href}>{row.name}</Link> : row.name) },
    { key: 'sector', label: 'Sector', cell: (row) => `${row.sector}${showBased && row.based ? ` · ${row.based}` : ''}` },
    {
      key: 'value', label: 'Market value', numeric: true, value: (row) => row.value, cell: (row) => formatInstrumentValue(row.value, money),
      drawing: (row) => <span data-bar="" aria-hidden="true"><i style={{ width: `${(row.value / list.largest) * 100}%` }} /></span>,
    },
    { key: 'salesHere', label: `Sales in ${country}`, numeric: true, value: (row) => row.salesHere, cell: (row) => (row.salesHere === null ? <MissingValue reason="Not disclosed" /> : formatInstrumentValue(row.salesHere, PERCENT)) },
    { key: 'dividendYield', label: 'Dividend yield', numeric: true, value: (row) => row.dividendYield, cell: (row) => (row.dividendYield === null ? <MissingValue reason="Not reported" /> : <OwnFigure written={dividendText(row.dividendYield, (value) => formatInstrumentValue(value, PERCENT))} />) },
    { key: 'nextResults', label: 'Next results', numeric: true, upFirst: true, value: (row) => row.nextResults, cell: (row) => (row.nextResults === null ? <MissingValue reason="No date" /> : formatInstrumentDate(row.nextResults)) },
  ]
  const hidden = list.total - list.rows.length
  return (
    <>
      <SortTable ariaLabel="Companies" columns={columns} rows={list.rows} rowKey={(row) => row.key} order={{ key: sort, down: sort !== 'nextResults' }} onOrder={(next) => onSort(next.key as CompanySort)} oneWay wide={list.rows.length} />
      {hidden > 0 ? (
        <StatePrompt
          id="country.companies.more"
          params={{ count: hidden.toLocaleString('en-US') }}
          headingLevel="h3"
          actions={(copy) => <Link prefetch={false} href="/pricing" className={buttonClass({ variant: 'primary', size: 'sm' })}>{copy.primary}</Link>}
        />
      ) : null}
    </>
  )
}
