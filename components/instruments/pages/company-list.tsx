'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import OwnFigure from '@/components/companies/OwnFigure'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import Since from '@/components/instruments/Since'
import { usePagedList } from '@/components/instruments/pages/paged-list'
import SortTable, { type SortColumn } from '@/components/instruments/SortTable'
import MissingValue from '@/components/ui/MissingValue'
import { writeInTurn } from '@/lib/address-turn'
import { FIGURE_WORDS } from '@/lib/companies/figures'
import { dividendText } from '@/lib/dividend'
import { askWords, FIRST_PAGE, leftWords, LIST_MISSED, listWords, NO_SECTOR, ROW_REASON, sectorKey, sectorOf, type CompanyAsk, type CompanyPage, type CompanyRow, type ListSet, type ListSort } from '@/lib/instruments/country-companies'
import { changeTone, formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import { moneyWords } from '@/lib/instruments/money-words'
import { withViewParam } from '@/lib/view-params'
import styles from './CountryCompanies.module.css'
import { isIn, LEAVING, many, moneyIn, PART, PERCENT, times } from '@/components/instruments/pages/company-block'

export const figure = (row: CompanyRow, key: Exclude<ListSort, 'name'>, label: string, write: (value: number) => string) => { const value = row[key]; return value === null ? <MissingValue subject={`${row.name}, ${label}`} reason={ROW_REASON[row.without[key] ?? 'unavailable']} /> : <OwnFigure written={write(value)} /> }
/** Its bar, on the largest of the rows whatever order they are in, while the list is in that of the figure. */
const barOf = (key: 'value' | 'dividendYield', rows: readonly CompanyRow[]) => {
  const most = Math.max(...rows.map((row) => row[key] ?? 0)) || 1
  return function Bar({ [key]: value }: CompanyRow) { return value === null ? null : <span data-bar="" aria-hidden="true"><i style={{ width: `${(value / most) * 100}%` }} /></span> }
}
/** Those listed in a country can be based in another, and say in which. */
const columnsOf = (set: ListSet, rows: readonly CompanyRow[], currency: string, has: { change: boolean; nextResults: boolean }): readonly SortColumn<CompanyRow>[] => [
  { key: 'name', label: 'Company', value: (row) => row.name, cell: (row) => (row.href ? <Link prefetch={false} href={row.href} data-analytics-id="country_company">{row.name}</Link> : row.name) },
  { key: 'sector', label: 'Sector', cell: (row) => row.sector ?? <MissingValue variant="label" reason={NO_SECTOR} /> },
  ...(set === 'listed' ? [{ key: 'based', label: 'Country', cell: (row: CompanyRow) => row.based ?? <MissingValue variant="label" reason="Not known" /> }] : []),
  {
    key: 'value', label: 'Market value', numeric: true, value: (row) => row.value, cell: (row) => figure(row, 'value', 'Market value', (value) => formatInstrumentValue(value, moneyIn(currency))),
    drawing: barOf('value', rows),
  },
  ...(has.change ? [{ key: 'change', label: '1-year return', numeric: true, value: (row: CompanyRow) => row.change, cell: (row: CompanyRow) => { const written = row.change === null ? null : formatSignedInstrumentValue(row.change, PERCENT); return written === null ? <MissingValue subject={`${row.name}, 1-year return`} reason={ROW_REASON[row.without.change ?? 'unavailable']} /> : <span className={styles.change} data-tone={changeTone(written, 'price')}>{written}<Since late={row.late} /></span> } }] : []),
  { key: 'dividendYield', label: FIGURE_WORDS.dividendYield.name, numeric: true, value: (row) => row.dividendYield, cell: (row) => figure(row, 'dividendYield', FIGURE_WORDS.dividendYield.name, (value) => dividendText(value, (paid) => formatInstrumentValue(paid, PART))), drawing: barOf('dividendYield', rows) },
  { key: 'priceToEarnings', label: FIGURE_WORDS.priceToEarnings.name, numeric: true, value: (row) => row.priceToEarnings, cell: (row) => figure(row, 'priceToEarnings', FIGURE_WORDS.priceToEarnings.name, times) },
  ...(has.nextResults ? [{ key: 'nextResults', label: 'Results expected', cell: (row: CompanyRow) => (row.nextResults ? <time dateTime={row.nextResults}>{formatInstrumentDate(row.nextResults)}</time> : <MissingValue subject={`${row.name}, Results expected`} reason={row.without.nextResults ? ROW_REASON[row.without.nextResults] : 'No day in the calendar'} />) }] : []),
]
/** The address has the list that is drawn, so that a reload opens on it; any other word of it stays. With no state of its own, the router takes the address as the page's. */
const keepList = ({ sector, set }: CompanyAsk) => writeInTurn('list', () => {
  const { pathname, search, hash } = window.location, ofSector = withViewParam(`${pathname}${search}${hash}`, 'sector', sector === null ? null : sectorKey(sector))
  window.history.replaceState(null, '', withViewParam(ofSector, 'set', set === 'listed' ? set : null))
})

/**
 * Every company, a hundred at a time, in an order and of a sector that the backend works out over all of them. While
 * other rows are read the ones here stay; when they do not come the choices go back to what is drawn.
 * `beside`: what is said of a list that is not of a whole country, and has no choice of which set it is of. One with
 * `columns` stands under other blocks: it has only those, no choice of sector, and opens on fewer rows.
 */
export function CompanyList({ id, name, page, first, opens = FIRST_PAGE, missed, beside }: { id: string; name: string; page: string; first: CompanyPage; /** What `first` was asked for. */ opens?: CompanyAsk; /** It is not the list that the address names. */ missed?: true; beside?: { title?: string; /** What the table is of. */ label: string; /** Without a row. */ none: string; /** Where the list is of another reading than `first`, which the block above it was drawn from. */ changed?: string; note: (list: CompanyPage, /** Whether the list has the returns of a year. */ returns: boolean) => string; columns?: readonly string[]; /** Where the rest of it is. */ link?: ReactNode; /** Under the note: who published it. */ foot?: ReactNode } }) {
  const start: CompanyAsk = { ...opens, currency: first.currency === 'USD' ? null : first.currency }
  const { ask, list, again, shown, busy, read, failed, more, limit } = usePagedList({ start, first, words: askWords, address: `/api/instruments/${encodeURIComponent(id)}/market-companies`, page, analytics: 'country_companies', onDrawn: beside ? undefined : keepList })
  const has = { change: isIn(first, 'change') || isIn(list, 'change'), nextResults: isIn(first, 'nextResults') || isIn(list, 'nextResults') }
  const news = [...(missed && list === first ? [LIST_MISSED] : []), ...(again ? [`The list changed while you read it. ${ask.page ? 'These are its next companies.' : 'It starts again here.'}`] : []), ...(beside?.changed && list.version !== first.version ? [beside.changed] : [])]
  const only = beside?.columns, columns = columnsOf(ask.set, list.rows, list.currency, has).filter(({ key }) => !only || only.includes(key))
  const said = [beside ? beside.note(list, has.change) : listWords(list, ask.set), leftWords(list, LEAVING.filter((key) => !has[key] && (!only || only.includes(key))))].filter(Boolean).join(' ')

  const choose = (change: Partial<CompanyAsk>) => read({ ...shown, page: 0, ...change })
  return (
    <InstrumentPanel title={beside?.title} meta={`${many(list.count)} ${list.count === 1 ? 'company' : 'companies'}, in ${moneyWords(list.currency)}`} note={beside?.foot ? <>{said ? <span className={styles.said}>{said}</span> : null}{beside.foot}</> : said || undefined} actions={only ? beside.link : (
      <ChoiceRow>
        <ChoiceControl listed label="Sector" value={sectorKey(shown.sector)} options={[{ key: sectorKey(null), label: 'All' }, ...list.sectors.map((sector) => ({ key: sectorKey(sector ?? ''), label: sector ?? NO_SECTOR }))]} onChange={(key) => choose({ sector: sectorOf(key) })} analyticsId="country_companies_sector" />
        {beside ? null : <ChoiceControl label="Companies" value={shown.set} options={[{ key: 'based', label: 'Based in the country' }, { key: 'listed', label: 'Listed in the country' }]} onChange={(set) => choose({ set, sector: null })} analyticsId="country_companies_set" />}
      </ChoiceRow>
    )}>
      <div className={styles.list} aria-busy={busy || undefined} data-company-list="">
        {failed}
        {news.length ? <p className={styles.none} role="status">{news.join(' ')}</p> : null}
        {list.rows.length ? (
          <SortTable
            ariaLabel={beside?.label ?? `Companies ${ask.set} in ${name}`} columns={columns} {...(only ? { wide: 10, phone: 5 } : {})} rows={list.rows} rowKey={(row) => row.key} oneWay
            order={{ key: ask.sort, down: ask.sort !== 'name' }} asked={shown.sort} onOrder={({ key }) => choose({ sort: key as ListSort })}
            more={more}
          />
        ) : <p className={styles.none}>{beside?.none ?? 'No listed company is known here.'}</p>}
        {limit}
      </div>
    </InstrumentPanel>
  )
}
