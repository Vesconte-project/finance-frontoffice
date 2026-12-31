'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import Columns from '@/components/charts/Columns'
import Answered from '@/components/instruments/Answered'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { usePagedList } from '@/components/instruments/pages/paged-list'
import RankedBars from '@/components/instruments/RankedBars'
import SortTable, { type SortColumn } from '@/components/instruments/SortTable'
import MissingValue from '@/components/ui/MissingValue'
import { writeFigure } from '@/lib/companies/format'
import type { Answer } from '@/lib/instruments/answer'
import { capital } from '@/lib/companies/figures'
import { besideDue, datesWords, DEBT_WORD, debtAskWords, dueName, FIRST_DEBTS, LEASES, leftOutWords, NOT_THE_BONDS, outsideWords, stepWords, TWICE, whoseWords, whyFewDebts, type CompanyDebt, type DebtDue, type DebtFigure, type DebtPage, type DebtRow, type DebtScope, type DebtSort } from '@/lib/instruments/company-debt'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { moneyWords } from '@/lib/instruments/money-words'
import list from './CountryCompanies.module.css'
import figure from './Figure.module.css'
import styles from './CompanyDebt.module.css'

/** What the companies based where a credit market is owe, by their yearly accounts: two blocks on two tabs, from one answer. */
type At<Came> = {
  name: string
  /** The address the reader is at. */
  page: string
  debt: Answer<Came | null>
  /** The place that waits, where there are none. */
  waiting: ReactNode
}
const moneyIn = (currency: string) => ({ kind: 'money-compact', currency }) as const
const many = (count: number) => count.toLocaleString('en-US')
const PART = { kind: 'percent', part: true } as const, COUNT = { kind: 'count' } as const
const sentences = (...all: readonly (string | false | null | undefined)[]) => all.filter(Boolean).join(' ')

/* ---------- What is due in each year ---------- */

/** What its tab draws: the list stays on the other one. */
export type DebtAhead = Pick<CompanyDebt, 'scope' | 'due'>
const MATURITIES = 'Debt maturities'

function Due({ scope, due }: { scope: DebtScope; due: DebtDue }) {
  const unit = moneyIn(scope.currency)
  return (
    <InstrumentPanel title={MATURITIES} meta={capital(whoseWords(scope))} note={sentences(due.few ? null : besideDue(due, unit), outsideWords(scope), due.few ? null : TWICE)}>
      {due.few
        ? <p className={figure.figure}><MissingValue variant="label" subject={MATURITIES} reason={whyFewDebts(due, scope.companies)} /></p>
        : (
          <>
            <p className={figure.figure}>{due.share === null ? <span>{many(due.of)} of {many(scope.companies)} companies are counted</span> : <><strong>{formatInstrumentValue(due.share, PART)}</strong> <span>of {due.known === null ? '' : `${formatInstrumentValue(due.known, unit)} of `}known debt is owed by the {many(due.of)} companies counted, of {many(scope.companies)}</span></>}</p>
            <Columns
              ariaLabel="Debt to repay by year" unit={unit} series={['To repay']} itemName="Year" height="18rem"
              items={[
                ...due.years.map((one) => ({ key: String(one.year), label: String(one.year), name: dueName(one), values: [one.value], missing: 'Not said', ...(one.year === due.now ? { open: 'some may be repaid by now' } : {}) })),
                ...(due.after ? [{ key: 'after', label: `After ${due.after.year}`, name: dueName(due.after, 'after'), values: [due.after.value], missing: 'Not said', ...(due.years.length ? { apart: 'every later year together' } : {}) }] : []),
              ]}
            />
          </>
        )}
      <p className={styles.said}>{sentences(datesWords(due), leftOutWords(due, 'with no repayment table'), NOT_THE_BONDS)}</p>
    </InstrumentPanel>
  )
}

/** How much they have to repay in each year ahead. */
export function MaturitiesBlock({ debt, waiting, ...at }: At<DebtAhead>) {
  return <Answered answer={debt} ticker={at.name} {...at} name={MATURITIES} limit="instrument">{(came) => (came ? <Due {...came} /> : waiting)}</Answered>
}

/* ---------- Debt beside profit ---------- */

const COVER = 'Interest cover'

function Cover({ scope, cover }: Pick<CompanyDebt, 'scope' | 'cover'>) {
  const unit = moneyIn(scope.currency)
  return (
    <InstrumentPanel title={COVER} meta="Companies by how many times profit covers interest">
      {cover.few
        ? <p className={figure.figure}><MissingValue variant="label" subject={COVER} reason={whyFewDebts(cover, scope.companies)} /></p>
        : <RankedBars even ariaLabel="Companies by times that profit covers interest" unit={COUNT} rows={cover.steps.map((step) => ({ key: String(step.from), name: stepWords(step), value: step.companies, basis: `${formatInstrumentValue(step.debt, unit)} of debt${step.share === null ? '' : `, ${formatInstrumentValue(step.share, PART)}`}` }))} />}
      <p className={styles.said}>{sentences(`${many(cover.of)} of ${many(scope.companies)} ${whoseWords(scope)} are counted.`, leftOutWords(cover, 'with a figure not found'), NOT_THE_BONDS)}</p>
    </InstrumentPanel>
  )
}

const LABEL: Readonly<Record<DebtFigure, string>> = { debt: 'Debt', profit: 'Profit before interest and tax', interest: 'Interest', debtToProfit: 'Debt to profit', interestCover: COVER }
const times = (value: number) => writeFigure('priceToEarnings', value)
function columnsOf(rows: readonly DebtRow[], currency: string): readonly SortColumn<DebtRow>[] {
  const unit = moneyIn(currency), money = (value: number) => formatInstrumentValue(value, unit), most = Math.max(...rows.map(({ debt, leases }) => (leases ? 0 : debt ?? 0))) || 1
  const cell = (key: DebtFigure, write: (value: number) => string) => function Figure(row: DebtRow) { const value = row[key]; return value === null ? <MissingValue subject={`${row.name}, ${LABEL[key]}`} reason={DEBT_WORD[row.without[key] ?? 'unavailable']} /> : write(value) }
  const owed = cell('debt', money)
  return [
    { key: 'name', label: 'Company', value: (row) => row.name, cell: (row) => (row.href ? <Link prefetch={false} href={row.href} data-analytics-id="credit_debt_company">{row.name}</Link> : row.name) },
    { key: 'sector', label: 'Sector', cell: (row) => row.sector },
    {
      key: 'debt', label: LABEL.debt, numeric: true, value: (row) => row.debt, cell: (row) => (row.leases ? <span className={styles.leases}>{owed(row)}<small>with leases</small></span> : owed(row)),
      // A debt with leases is not of the same thing, and has no bar beside the others.
      drawing: ({ debt, leases }) => (debt === null || leases ? null : <span data-bar="" aria-hidden="true"><i style={{ width: `${(debt / most) * 100}%` }} /></span>),
    },
    { key: 'profit', label: 'Profit', numeric: true, cell: cell('profit', money) },
    { key: 'interest', label: LABEL.interest, numeric: true, cell: cell('interest', money) },
    { key: 'debtToProfit', label: LABEL.debtToProfit, numeric: true, value: (row) => row.debtToProfit, cell: cell('debtToProfit', times) },
    { key: 'interestCover', label: COVER, numeric: true, upFirst: true, value: (row) => row.interestCover, cell: cell('interestCover', times) },
    { key: 'end', label: 'Year to', cell: (row) => (row.end ? <time dateTime={row.end}>{formatInstrumentDate(row.end)}</time> : <MissingValue subject={`${row.name}, Year to`} reason={DEBT_WORD[row.without.debt ?? 'unavailable']} />) },
  ]
}

/** Every one of them, in an order that the backend works out over all. */
function DebtList({ id, page, first, scope }: { id: string; page: string; first: DebtPage; scope: DebtScope }) {
  const { ask, list: drawn, again, shown, busy, read, failed, more, limit } = usePagedList({ start: FIRST_DEBTS, first, words: debtAskWords, address: `/api/instruments/${encodeURIComponent(id)}/debt`, page, analytics: 'credit_debt' })
  const news = sentences(again && `The list changed while you read it. ${ask.page ? 'These are its next companies.' : 'It starts again here.'}`, drawn.version !== first.version && `This list and “${COVER}” are from two readings and can differ.`)
  return (
    <InstrumentPanel title="Companies" meta={`${many(drawn.count)} ${drawn.count === 1 ? 'company' : 'companies'}, in ${moneyWords(scope.currency)}`} note={sentences('Profit is before interest and tax, and debt to profit is how many years of it the debt equals.', LEASES, outsideWords(scope), TWICE)}>
      <div className={list.list} aria-busy={busy || undefined} data-company-list="">
        {failed}
        {news ? <p className={list.none} role="status">{news}</p> : null}
        <SortTable
          ariaLabel="Companies and debt" columns={columnsOf(drawn.rows, scope.currency)} rows={drawn.rows} rowKey={(row) => row.key} oneWay
          order={{ key: ask.sort, down: ask.sort === 'debt' || ask.sort === 'debtToProfit' }} asked={shown.sort} onOrder={({ key }) => read({ sort: key as DebtSort, page: 0 })} more={more}
        />
        {limit}
      </div>
    </InstrumentPanel>
  )
}

/** How easily their profit covers the interest, and which they are. */
export function DebtProfitBlock({ id, debt, waiting, ...at }: At<CompanyDebt> & { id: string }) {
  return (
    <Answered answer={debt} ticker={at.name} {...at} name="Debt and profit" limit="instrument">
      {(came) => (came ? <div className={styles.stack}><Cover scope={came.scope} cover={came.cover} /><DebtList id={id} page={at.page} first={came.list} scope={came.scope} /></div> : waiting)}
    </Answered>
  )
}
