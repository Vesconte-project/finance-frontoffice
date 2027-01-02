import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { normalizeAdjustedHistory, overlaysStopOn, readyAdjustedOverlays, type TechnicalChartPayload } from '../lib/price-basis'
const bars = [{date:'2026-01-05',close:100,price_basis:'adjusted' as const}]
const ready: TechnicalChartPayload = {price_basis:'adjusted',availability_status:'ready',unavailable_reason:null,series:[{key:'sma_20',unit:'price',price_basis:'adjusted',points:[{date:'2026-01-05',price_basis:'adjusted',value:100}]}]}
test('history keeps its adjusted basis without substituting raw/unknown rows', () => {
  assert.deepEqual(normalizeAdjustedHistory(bars), bars)
  for (const row of [{date:'2026-01-05',close:200},{...bars[0],price_basis:'raw'},{...bars[0],close:NaN}]) {
    assert.throws(() => normalizeAdjustedHistory([row]), /adjusted_price_input_invalid/)
  }
})
test('only ready overlays on the identical adjusted basis can be drawn', () => {
  assert.equal(1,readyAdjustedOverlays(ready,bars).length)
  assert.deepEqual(readyAdjustedOverlays({...ready,availability_status:'stale',unavailable_reason:'adjusted_price_history_stale'},bars),[])
  assert.deepEqual(readyAdjustedOverlays(ready,[{price_basis:'raw'}]),[])
  assert.deepEqual(readyAdjustedOverlays(ready,[{}]),[])
  assert.deepEqual(readyAdjustedOverlays(null,bars),[])
})
test('the canvas checks readiness at draw time and quote change stays on the raw quote path', () => {
  const source=fs.readFileSync('components/stocks/ExpandedPriceCanvas.tsx','utf8')
  assert.match(source,/readyAdjustedOverlays\(propsRef.current.overlayPayload, data\)/)
  const finance=fs.readFileSync('lib/finance.ts','utf8')
  assert.match(finance,/changePercent: typeof quote.changePercent/)
  assert.match(finance,/price,\s*change: typeof quote.change/)
  assert.doesNotMatch(finance,/changePercent:.*historical/)
  const dialog=fs.readFileSync('components/stocks/ExpandedChartDialog.tsx','utf8')
  assert.match(dialog,/ADJUSTED_PRICE_LABEL/)
})

test('full history changes cache identity and refuses an old raw cache response', () => {
  const source=fs.readFileSync('components/charts/price/usePriceHistory.ts','utf8')
  assert.match(source,/history\?\$\{DISPLAY_CURRENCY_PARAM\}=.*price_basis=\$\{ADJUSTED_CHART_VERSION\}/)
  assert.match(fs.readFileSync('lib/finance.ts','utf8'), /normalizeOhlcPayload\(series.rows/)
  assert.throws(() => normalizeAdjustedHistory([{date:'2026-01-05',close:200}]))
})


test('ready series still refuse overlays with raw or unlabelled individual points', () => {
  for (const price_basis of ['raw', undefined]) {
    const payload = { ...ready, series: [{ ...ready.series![0], points: [{ date: '2026-01-05', value: 100, price_basis }] }] }
    assert.deepEqual(readyAdjustedOverlays(payload as TechnicalChartPayload, bars), [])
  }
})

test('lines that stop before the prices say their last day, by day and by week', () => {
  type Point = TechnicalChartPayload['series'][number]['points'][number]
  const at = (date: string, value: number | null, lastDay?: string): Point => ({ date, value, price_basis: 'adjusted', ...(lastDay ? { firstDay: date, lastDay } : {}) })
  const line = (...points: Point[]) => ({ key: 'sma_20', unit: 'price' as const, price_basis: 'adjusted' as const, points })
  const days = ['2026-01-05', '2026-01-06', '2026-01-07'].map((date) => ({ date }))
  assert.equal(overlaysStopOn([line(at('2026-01-05', 1), at('2026-01-06', 2))], days), '2026-01-06')
  assert.equal(overlaysStopOn([line(at('2026-01-05', 1), at('2026-01-07', 2))], days), null)
  // A day without a value is no day of the line, and of two lines the one that stops first is said.
  assert.equal(overlaysStopOn([line(at('2026-01-06', 1), at('2026-01-07', null))], days), '2026-01-06')
  assert.equal(overlaysStopOn([line(at('2026-01-07', 1)), line(at('2026-01-05', 1))], days), '2026-01-05')
  assert.equal(overlaysStopOn([], days), null)
  assert.equal(overlaysStopOn([line(at('2026-01-07', null))], days), null)
  // A week is said by its last session, and one that is not over can have a day more in the prices.
  const weeks = [{ date: '2026-01-05', firstDay: '2026-01-05', lastDay: '2026-01-09' }, { date: '2026-01-12', firstDay: '2026-01-12', lastDay: '2026-01-14' }]
  assert.equal(overlaysStopOn([line(at('2026-01-05', 1, '2026-01-09'))], weeks), '2026-01-09')
  assert.equal(overlaysStopOn([line(at('2026-01-05', 1, '2026-01-09'), at('2026-01-12', 1, '2026-01-13'))], weeks), '2026-01-13')
  assert.equal(overlaysStopOn([line(at('2026-01-12', 1, '2026-01-14'))], weeks), null)
})
