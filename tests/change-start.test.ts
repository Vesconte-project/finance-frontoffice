import assert from 'node:assert/strict'
import test from 'node:test'
import { readBondFunds } from '../lib/instruments/bond-funds-reader'
import { readCoinFunds } from '../lib/instruments/coin-funds-reader'
import { readCompaniesAround } from '../lib/instruments/commodity-companies-reader'
import { countryMap } from '../lib/instruments/country-companies'
import { readCountryCompanies } from '../lib/instruments/country-companies-reader'
import { readCountryRelated } from '../lib/instruments/country-market-reader'
import { readCountryStudy } from '../lib/instruments/country-reader'
import { readCurrencyRelated } from '../lib/instruments/currency-reader'
import { formatInstrumentDate } from '../lib/instruments/format'
import { readIncome, readRelated, readStudy } from '../lib/instruments/fund-reader'
import { readIndicatorStudy } from '../lib/instruments/indicator-reader'
import { readMarketRelated } from '../lib/instruments/market-reader'
import { curveQuery, readBankRates, readBankStudy, readCurveNow, readYieldStudy } from '../lib/instruments/rates-reader'
import type { SeriesRange } from '../lib/instruments/view'
import { readBondsRelated } from '../lib/instruments/yield-gap-reader'

/* A change that starts more than four days before the day its period promises says since which day it is, on every page that writes a period beside a change. */

/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-require-imports */
type Json = any
const answered = (file: string, name: string) => {
  const fixture = require(`../../e2e/fixtures/${file}.mjs`)[name] as (path: string, search?: URLSearchParams) => { body: Json }
  return (path: string, query = ''): Json => structuredClone(fixture(`/v1/instruments/${path}`, new URLSearchParams(query)).body)
}
const rates = answered('instrument-rates', 'instrumentRatesFixture'), funds = answered('instrument-funds', 'instrumentFundFixture'), countries = answered('instrument-countries', 'instrumentCountriesFixture')
/** So many months earlier, and a day of a line of months stays the first one. */
const before = (day: string, months: number) => { const at = new Date(day); return new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() - months, Math.min(at.getUTCDate(), 28))).toISOString().slice(0, 10) }
/** The same answer with every change in it measured from so many months earlier. */
function earlier(body: Json, months = 1): Json {
  if (Array.isArray(body)) return body.map((one) => earlier(one, months))
  if (body === null || typeof body !== 'object') return body
  const moved = Object.fromEntries(Object.entries(body).map(([key, value]) => [key, earlier(value, months)]))
  return typeof body.from === 'string' && typeof body.to === 'string' && 'value' in body ? { ...moved, from: before(body.from, months) } : moved
}
/** What stands after the change of each range, but for the one of the whole record. */
const said = (ranges: readonly SeriesRange[]) => ranges.filter(({ key }) => key !== 'All').map(({ changes }) => changes[0].period)
const starts = (body: Json) => body.ranges.filter(({ key }: Json) => key !== 'All').map(({ changes }: Json) => `since ${formatInstrumentDate(changes[0].from)}`)

test('over a chart, a late start stands where the name of the period would', () => {
  const places: [string, Json, number, (body: Json) => readonly SeriesRange[]][] = [
    ['yields', rates('yields:qa-land/study'), 1, (body) => readYieldStudy(body, 'yields:qa-land')!.view.ranges],
    ['a central bank', rates('central-bank:qa-reserve/study'), 1, (body) => readBankStudy(body, 'central-bank:qa-reserve')!.view.ranges],
    ['an indicator', answered('instrument-indicators', 'instrumentIndicatorFixture')('macro:qa-prices/study'), 1, (body) => readIndicatorStudy(body, 'macro:qa-prices')!.view.ranges],
    ['a country, by the year', countries('country:qa-north/study'), 12, (body) => readCountryStudy(body, 'country:qa-north')!.view!.ranges],
    ['a country, by the month', countries('country:qa-north/study', 'line=inflation'), 1, (body) => readCountryStudy(body, 'country:qa-north')!.view!.ranges],
    ['a fund', funds('QAFLC/study'), 1, (body) => readStudy(body, 'QAFLC', false).study!.ranges],
  ]
  for (const [place, body, months, read] of places) {
    const usual = said(read(body)), late = earlier(body, months), now = said(read(late))
    assert.ok(usual.length > 1 && usual.every((period) => /^in \d+ (day|week|month|year)s?$/.test(period)), `${place}: ${usual}`)
    // What is counted by the month or the year says no day.
    if (/^a country|indicator/.test(place)) assert.ok(now.every((period) => /^since ([A-Z][a-z]{2} )?\d{4}$/.test(period)), `${place}: ${now}`)
    else assert.deepEqual(now, starts(late), place)
  }
})

test('in the band of a fund, and over its payouts', () => {
  const study = funds('QAFLC/study'), income = funds('QAFLC/income'), periods = (body: Json) => said(readIncome(body, 'QAFLC').capital!.ranges)
  assert.equal(readStudy(study, 'QAFLC', false).band.change!.period, 'in 1 day')
  study.change.from = '2026-12-10'
  assert.equal(readStudy(study, 'QAFLC', false).band.change!.period, 'since Dec 10, 2026')
  assert.deepEqual(periods(income), ['in 1 year', 'in 5 years', 'in 10 years'])
  income.ranges[0].from = income.ranges[0].points[0].date = '2025-12-01'
  assert.deepEqual(periods(income), ['since Dec 1, 2025', 'in 5 years', 'in 10 years'])
})

test('beside the last 12 months of another instrument, whatever the page compares', () => {
  const codes = new Map<string, string>(require('../../e2e/fixtures/instrument-currencies.mjs').instrumentCurrenciesRows().map((row: Json) => [row.id, row.aliases[0]]))
  const places: [string, Json, (body: Json) => { change?: { late?: string } | null }[]][] = [
    ['indexes', answered('instrument-markets', 'instrumentMarketsFixture')('index:qa-prices/related'), (body) => readMarketRelated(body, 'index:qa-prices', { kind: 'index', money: 'USD' })!.connections],
    ['currencies', answered('instrument-currencies', 'instrumentCurrenciesFixture')('currency:qa-mark/related', 'currency=USD'), (body) => readCurrencyRelated(body, 'currency:qa-mark', { money: 'USD', codes }).connections],
    ['markets of countries', countries('country:qa-north/related'), (body) => readCountryRelated(body, 'country:qa-north', null)!.connections],
    ['companies of a commodity', answered('instrument-commodity-companies', 'instrumentCommodityCompaniesFixture')('commodity:qa-metal/related'), (body) => readCompaniesAround(body, 'commodity:qa-metal')!.connections],
    ['bonds of countries', answered('instrument-yield-gaps', 'instrumentYieldGapsFixture')('country:qa-north/related', 'line=ten_year_yield'), (body) => readBondsRelated(body, 'country:qa-north')!.connections],
    ['funds', funds('QAFLC/related'), (body) => readRelated(body, 'QAFLC', false, '2026-12-19').connections],
    ['funds that hold bonds', answered('instrument-bond-funds', 'instrumentBondFundsFixture')('yields:qa-held/related'), (body) => (readBondFunds(body, 'yields:qa-held', 'yields') as Json).groups.flatMap(({ funds }: Json) => funds)],
    ['funds that hold a coin', answered('instrument-markets', 'instrumentMarketsFixture')('crypto:qa-funds/related', 'currency=USD'), (body) => (readCoinFunds(body, 'crypto:qa-funds', 'USD') as Json).funds],
    ['companies of a country', answered('instrument-market-companies', 'instrumentMarketCompaniesFixture')('country:qa-north/market-companies'), (body) => readCountryCompanies(body, 'country:qa-north')!.list.rows.map(({ change, late }) => ({ change: change === null ? null : { late } }))],
  ]
  for (const [place, body, read] of places) {
    const late = (answer: Json) => read(answer).flatMap(({ change }) => (change ? [change.late] : []))
    assert.ok(late(body).length > 0 && late(body).every((since) => since === undefined), `${place}: ${late(body)}`)
    assert.ok(late(earlier(body)).every((since) => /^since [A-Z][a-z]{2} (\d{1,2}, )?20\d\d$/.test(since ?? '')), `${place}: ${late(earlier(body))}`)
  }
  const land = countryMap(readCountryCompanies(earlier(answered('instrument-market-companies', 'instrumentMarketCompaniesFixture')('country:qa-north/market-companies')), 'country:qa-north')!)!
  assert.ok(land.groups.flatMap(({ members }) => members).some(({ late }) => late === 'since Nov 23, 2025'), 'the map of a country')
})

test('in the tables of yields and of policy rates, where the period is the head of the column', () => {
  const study = rates('yields:qa-land/study'), late = (body: Json) => { const { days } = readYieldStudy(body, 'yields:qa-land')!; return readCurveNow(rates('values', `instrument=yields:qa-land&${curveQuery(days)}`), days).late }
  assert.deepEqual(late(study), { day: null, week: null, month: null, year: null })
  const month = study.ranges.find(({ key }: Json) => key === '1M'), sooner = study.series[0].points.map(({ date }: Json) => date).filter((date: string) => date <= '2026-11-12').at(-1)
  month.from = month.changes[0].from = sooner
  assert.deepEqual(late(study), { day: null, week: null, month: `since ${formatInstrumentDate(sooner)}`, year: null })
  const answer = rates('values', 'kind=central-bank&dates=2026-12-25,2025-12-25'), reserve = answer.rows.find(({ instrument }: Json) => instrument === 'central-bank:qa-reserve')
  const said = () => readBankRates(answer, 'central-bank:qa-reserve').rows.map((row) => row.late)
  assert.ok(said().every((since) => since === null), String(said()))
  reserve.days = [null, '2025-12-01']
  assert.deepEqual(said().filter(Boolean), ['since Dec 1, 2025'])
})
