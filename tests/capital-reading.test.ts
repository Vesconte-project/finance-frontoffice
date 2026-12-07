import { capitalHistory, shareCounts } from '../lib/capital-statements'
import type { StatementRowLike } from '../lib/statement-reading'
import assert from 'node:assert/strict'
import test from 'node:test'
import { pricePeriods } from '../lib/capital-reading'
test('the price by year or quarter: each period’s last close and the close it started from', () => {
  const points = [
    { date: '2015-12-31', close: 9 },
    { date: '2016-01-04', close: 10 },
    { date: '2016-06-30', close: 12 },
    { date: '2016-12-30', close: 11 },
    { date: '2017-02-01', close: 13 },
  ]
  const years = pricePeriods(points, 'year', '2016-01-01')
  assert.deepEqual(years.map((period) => [period.label, period.startClose, period.endClose]), [['2016', 9, 11], ['2017', 11, 13]])
  assert.equal(years[0].short, "'16")
  const quarters = pricePeriods(points, 'quarter', '2016-01-01')
  assert.deepEqual(quarters.map((period) => period.label), ['Q1 2016', 'Q2 2016', 'Q4 2016', 'Q1 2017'])
  assert.deepEqual([quarters[1].startClose, quarters[1].endClose], [10, 12])
})


function statement(id:string,value:number|null,periodEnd='2025-09-30',extra:Partial<StatementRowLike & {knownAt:string;dataQualityFlags:unknown}>={}) {
  return {lineItemId:id,displayLabel:id,value,currency:'EUR',knownAt:'2025-11-01',dataQualityFlags:{inputValues:{cash_and_equivalents:50,total_debt:80},inputKnownAt:{cash_and_equivalents:'2025-11-01',total_debt:'2025-11-01'}},periodType:'annual',fiscalYear:Number(periodEnd.slice(0,4)),periodEnd,
    source:['net_cash','dividends_paid_amount','share_repurchases_amount'].includes(id)?'derived_reported_statements':'yahoo_finance',...extra}
}

test('annual capital facts stay separate from executions, aliases and share issuance',()=>{
  const balance=[statement('cash_and_equivalents',50),statement('total_debt',80),statement('net_cash',-30),statement('shares_outstanding',120),statement('shares_issued',140)]
  const cash=[statement('dividends_paid_amount',12),statement('share_repurchases_amount',20),statement('net_common_stock_issuance',-50),statement('dividends_paid',-12)]
  const facts=capitalHistory(balance,cash)
  assert.deepEqual(facts.cashDebt,[{periodEnd:'2025-09-30',year:2025,cash:50,debt:80,netCash:-30,currency:'EUR'}])
  assert.equal(facts.dividends[0].value,12)
  assert.equal(facts.buybacks[0].value,20)
  assert.equal(facts.shares[0].value,120)
  assert.equal(capitalHistory([], [statement('net_common_stock_issuance',-50)]).buybacks.length,0)
})

test('capital charts require same period and currency, and cannot revive a null latest revision',()=>{
  const rows=[statement('cash_and_equivalents',50),statement('total_debt',10),statement('net_cash',null),statement('net_cash',40)]
  assert.deepEqual(capitalHistory(rows,[]).cashDebt,[])
  assert.deepEqual(capitalHistory([statement('cash_and_equivalents',50),statement('total_debt',10,'2024-09-30'),statement('net_cash',40)],[]).cashDebt,[])
  assert.deepEqual(capitalHistory([statement('cash_and_equivalents',50),statement('total_debt',10,undefined,{currency:'USD'}),statement('net_cash',40)],[]).cashDebt,[])
  assert.deepEqual(capitalHistory([], [statement('share_repurchases_amount',null),statement('share_repurchases_amount',20)]).buybacks,[])
})

test('capital readers only accept canonical derived amounts and never invert raw payments',()=>{
  const rows=[statement('share_repurchases_amount',30,undefined,{source:'fixture'}),statement('dividends_paid',-20)]
  assert.deepEqual(capitalHistory([],rows).buybacks,[])
  assert.deepEqual(capitalHistory([],rows).dividends,[])
  assert.equal(capitalHistory([], [statement('share_repurchases_amount',0)]).buybacks[0].value,0)
})

test('capital money histories stay in the latest currency while share counts do not need currency',()=>{
  const cash=[statement('share_repurchases_amount',20,'2024-09-30',{currency:'USD'}),statement('share_repurchases_amount',30)]
  assert.deepEqual(capitalHistory([],cash).buybacks.map(row=>row.currency),['EUR'])
  assert.deepEqual(capitalHistory([], [statement('dividends_paid_amount',20,undefined,{currency:null})]).dividends,[])
  assert.equal(capitalHistory([statement('shares_outstanding',100,undefined,{currency:null})],[]).shares[0].value,100)
})


test('a partially published balance cannot combine new raw values with an old net cash fact',()=>{
  const rows=[statement('cash_and_equivalents',50),statement('total_debt',80),statement('net_cash',-30)]
  assert.equal(capitalHistory(rows,[]).cashDebt.length,1)
  assert.deepEqual(capitalHistory([statement('cash_and_equivalents',70),...rows.slice(1)],[]).cashDebt,[])
  assert.deepEqual(capitalHistory([{...rows[0],knownAt:'2026-01-01'},...rows.slice(1)],[]).cashDebt,[])
})

test('operating leases are their own line beside debt, never added to it', () => {
  const balance = [statement('cash_and_equivalents', 50), statement('total_debt', 80), statement('net_cash', -30),
    statement('operating_lease_liability', 15), statement('operating_lease_liability', 12, '2024-09-30')]
  const facts = capitalHistory(balance, [])
  assert.deepEqual(facts.leases.map((point) => [point.year, point.value]), [[2024, 12], [2025, 15]])
  assert.equal(facts.cashDebt[0].debt, 80)
  assert.deepEqual(capitalHistory([statement('operating_lease_liability', null)], []).leases, [])
})

test('shares bought back are the reported counts by year, and the basis note needs the SEC series', () => {
  const cash = [statement('shares_repurchased', 5e8, '2025-09-30', { currency: null, source: 'sec_selection' }),
    statement('shares_repurchased', 4e8, '2025-09-30', { currency: null }), // older revision
    statement('shares_repurchased', 0, '2024-09-30', { currency: null })]
  const sec = [statement('shares_outstanding', 15e9, '2025-09-30', { currency: null, definitionId: 'sec_selection.shares_outstanding.v1' })]
  const counts = shareCounts(sec, cash)
  assert.deepEqual(counts.repurchased.map((point) => [point.year, point.value]), [[2025, 5e8]])
  assert.equal(counts.outstandingOnCurrentBasis, true)
  assert.equal(shareCounts([statement('shares_outstanding', 15e9, '2025-09-30', { currency: null })], []).outstandingOnCurrentBasis, false)
})

test('debt maturities are the reported years of one filing, never filled with zeros', () => {
  const due = (id: string, value: number | null, extra = {}) => statement(id, value, '2025-09-30', { source: 'sec_selection', accession: 'a-25', ...extra })
  const balance = [due('debt_maturity_year_2', 9e9), due('debt_maturity_next_12_months', 5e9), due('debt_maturity_after_year_5', 40e9),
    due('debt_maturity_year_3', null), statement('debt_maturity_next_12_months', 4e9, '2024-09-30', { source: 'sec_selection', accession: 'a-24' })]
  const maturities = capitalHistory(balance, []).maturities
  assert.equal(maturities?.year, 2025)
  assert.deepEqual(maturities?.buckets.map((bucket) => [bucket.lineItemId, bucket.value]),
    [['debt_maturity_next_12_months', 5e9], ['debt_maturity_year_2', 9e9], ['debt_maturity_after_year_5', 40e9]])
  // Years from two filings are not shown together.
  assert.equal(capitalHistory([...balance, due('debt_maturity_year_4', 3e9, { accession: 'other' })], []).maturities, null)
  assert.equal(capitalHistory([], []).maturities, null)
})
