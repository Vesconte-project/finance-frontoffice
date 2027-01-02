import assert from 'node:assert/strict'
import test from 'node:test'
import { laneY, timelineGeometry, timelineWindow } from '../lib/event-timeline'
import { eventMarker, type EventMarker, type EventMarkerCategory } from '../lib/event-markers'
import { onDay, type When } from '../lib/when'
import { earningsChart, hasMeasure, reportedColumns, type EarningsObservation } from '../lib/earnings-chart'
import { describeFiling, filingCode } from '../lib/filing-labels'
import { eventDetails, formatAmount } from '../lib/event-details'

const TODAY = '2026-11-05'

const mark = (id: string, date: string, category: EventMarkerCategory, title: string, more: Partial<When> = {}, resultId: string | null = null): EventMarker => eventMarker(id, category, title, onDay(date, { state: date > TODAY ? 'to_come' : 'out', ...more }), { resultId })

function closes(days: number) {
  const out: Array<{ date: string; close: number }> = []
  for (let i = days; i >= 0; i -= 1) {
    const date = new Date(Date.parse(`${TODAY}T00:00:00Z`) - i * 86_400_000).toISOString().slice(0, 10)
    out.push({ date, close: 100 + i * 0.1 })
  }
  return out
}

test('the window runs back by the range and forward to the last event to come, between a month and a year', () => {
  assert.deepEqual(timelineWindow('1Y', TODAY, []), { start: '2025-11-05', end: '2026-12-05' })
  assert.equal(timelineWindow('2Y', TODAY, [{ date: '2026-07-30' }, { date: '2027-01-28' }]).end, '2027-02-11')
  assert.equal(timelineWindow('5Y', TODAY, [{ date: '2029-01-01' }]).end, '2027-11-05')
})

test('events sit on their own day: those that happened on the price, those to come after today', () => {
  const events = [
    mark('old', '2020-01-01', 'company', 'Outside the window'),
    mark('a', '2026-07-30', 'earnings', 'Results'),
    mark('b', '2026-07-31', 'dividends', 'Dividend'),
    mark('n', '2027-01-28', 'earnings', 'Next results'),
  ]
  const geometry = timelineGeometry({ closes: closes(800), events, range: '1Y', today: TODAY, width: 1000, height: 360, gap: 24 })
  assert.deepEqual(geometry.events.map((event) => event.id), ['a', 'b', 'n'])
  const [a, b, n] = geometry.events
  assert.ok(a.x < b.x && b.x < geometry.todayX && geometry.todayX < n.x)
  // A day apart is closer than the gap: they stack instead of overlapping.
  assert.notEqual(a.level, b.level)
  assert.ok(a.y !== null && n.y === null)
  assert.equal(geometry.todayOnLeft, false)
  // Markers stay in the lanes above the price.
  for (const event of geometry.events) assert.ok(laneY(geometry, event.level) < geometry.plotTop)
  assert.ok(geometry.line.startsWith('M '))
  assert.ok(geometry.ticks.length > 3)
})

test('results that never came keep their day, and touch no price', () => {
  const geometry = timelineGeometry({ closes: closes(800), events: [mark('due', '2026-11-02', 'earnings', 'Results', { state: 'due' })], range: '1Y', today: TODAY, width: 1000, height: 360, gap: 24 })
  assert.equal(geometry.events[0].words.line, 'Expected Nov 2, 2026 · we have no figure yet')
  assert.ok(geometry.events[0].x < geometry.todayX && geometry.events[0].y === null)
})

test('the word Today goes to the side of its line that has room', () => {
  const side = (days: string[], width: number, gap: number) => timelineGeometry({ closes: closes(800), events: days.map((day) => mark(day, day, 'earnings', 'Results')), range: '2Y', today: TODAY, width, height: 460, gap }).todayOnLeft
  // As the page draws them: 900 pixels wide, and 360 on a phone.
  const wide = [1000, 22 * (1000 / 900)] as const, narrow = [600, 22 * (600 / 360)] as const
  assert.deepEqual([side(['2026-11-08'], ...narrow), side(['2026-11-08'], ...wide), side(['2027-01-28'], ...narrow), side(['2027-01-28'], ...wide)], [true, true, true, false])
})

test('without prices the events still have a place', () => {
  const geometry = timelineGeometry({
    closes: [], events: [mark('a', '2026-07-30', 'earnings', 'Results')],
    range: '1Y', today: TODAY, width: 600, height: 460, gap: 38,
  })
  assert.equal(geometry.line, '')
  assert.equal(geometry.events.length, 1)
  assert.equal(geometry.events[0].y, null)
})

const ROW: EarningsObservation = {
  earningsDate: '2026-07-30', fiscalPeriod: '2026Q3', epsActual: 2, epsEstimate: 1.8, epsSurprisePct: null,
  revenueActual: null, revenueEstimate: null, revenueSurprisePct: null,
}

test('results are placed against the estimate, oldest first, with no amount computed', () => {
  const rows: EarningsObservation[] = [
    ROW,
    { ...ROW, earningsDate: '2026-04-30', fiscalPeriod: '2026Q2', epsActual: 1.3, epsEstimate: 1.4 },
    { ...ROW, earningsDate: '2026-01-29', fiscalPeriod: '2026Q1', epsActual: null, epsEstimate: 1.2 },
  ]
  const chart = earningsChart(rows, 'eps', { width: 1000, height: 300 })
  assert.deepEqual(chart.quarters.map((quarter) => quarter.label), ['2026Q1', '2026Q2', '2026Q3'])
  assert.deepEqual(chart.quarters.map((quarter) => quarter.direction), [null, 'below', 'above'])
  const q3 = chart.quarters[2]
  assert.ok(q3.actualY! < q3.estimateY!)
  assert.ok(chart.low <= 1.2 && chart.high >= 2)
  assert.ok(Object.keys(q3).every((key) => !/diff|gap|delta/i.test(key)))
  assert.equal(earningsChart(rows, 'eps', { width: 600, height: 340 }, 2).quarters.length, 2)
})

test('a measure or column the source does not carry is left out', () => {
  assert.equal(hasMeasure([ROW], 'eps'), true)
  assert.equal(hasMeasure([ROW], 'revenue'), false)
  assert.deepEqual(reportedColumns([ROW]), {
    epsActual: true, epsEstimate: true, epsSurprise: false, revenueActual: false, revenueEstimate: false, revenueSurprise: false,
  })
})

test('filings get plain names and never show a file name as a title', () => {
  assert.equal(filingCode('FORM 4'), '4')
  assert.equal(filingCode('SCHEDULE_13G'), 'SCHEDULE 13G')
  assert.deepEqual(describeFiling('10-Q', '10-Q'), { label: 'Quarterly report', group: 'results', code: '10-Q', detail: null })
  assert.deepEqual(describeFiling('4', 'FORM 4'), { label: 'Insider trade', group: 'insiders', code: '4', detail: null })
  assert.deepEqual(describeFiling('144', 'xsl144X01/primary_doc.xml'), { label: 'Planned insider sale', group: 'insiders', code: '144', detail: null })
  assert.deepEqual(describeFiling('SCHEDULE 13G/A', 'xslSCHEDULE_13G_X02/primary_doc.xml'),
    { label: 'Large holder over 5% (amended)', group: 'holders', code: 'SCHEDULE 13G/A', detail: null })
  assert.deepEqual(describeFiling('PX14A6G', 'NATIONAL LEGAL AND POLICY CENTER - PX14A6G'),
    { label: 'Shareholder campaign notice', group: 'meetings', code: 'PX14A6G', detail: 'NATIONAL LEGAL AND POLICY CENTER' })
  // A company that will be late says so before it reports.
  assert.deepEqual(['NT 10-K', 'NT 10-Q', 'NT 20-F', 'NT 10-K/A'].map((form) => describeFiling(form, form).label), ['Notice of a late annual report', 'Notice of a late quarterly report', 'Notice of a late annual report', 'Notice of a late annual report (amended)'])
  assert.deepEqual(describeFiling('XYZ-9', 'Something filed'), { label: 'XYZ-9', group: 'other', code: 'XYZ-9', detail: 'Something filed' })
  assert.deepEqual(describeFiling(null, null), { label: 'Filing', group: 'other', code: null, detail: null })
})

test('a chosen event says what the page already knows about it, as reported', () => {
  const events = [
    mark('r', '2026-07-30', 'earnings', 'Results'),
    mark('d', '2026-08-10', 'dividends', 'Dividend'),
    mark('s', '2026-06-01', 'company', 'Stock split'),
    mark('n', '2027-01-28', 'earnings', 'Next results'),
  ]
  const details = eventDetails(events, {
    earnings: [{ ...ROW, earningsDate: '2026-07-31' }],
    next: { resultId: null, date: '2027-01-28', fiscalPeriod: '2027Q1', epsEstimate: 2.9, revenueEstimate: null },
    actions: [
      { eventId: 'x', symbol: 'Q', actionType: 'dividend', exDate: '2026-08-10', paymentDate: '2026-08-14', recordDate: '2026-08-11',
        declarationDate: null, cashAmount: 0.265, adjustedCashAmount: 0.265, frequency: 'quarterly', currency: 'USD', knownAt: null, source: null, methodologyVersion: null },
      { eventId: 'y', symbol: 'Q', actionType: 'split', exDate: '2026-06-01', paymentDate: null, splitRatioText: '4-for-1',
        cashAmount: null, adjustedCashAmount: null, frequency: null, currency: null, knownAt: null, source: null, methodologyVersion: null },
    ],
    documents: [{ date: '2026-07-30', label: 'Current report', url: 'https://example.com/8k' }],
    compactMoney: (value) => `$${value}`,
  })
  const facts = (id: string) => Object.fromEntries(details[id].facts.map((fact) => [fact.label, fact.value]))
  // Results a day apart from the event still match their quarter.
  assert.equal(facts('r').Period, '2026Q3')
  assert.equal(facts('r')['EPS reported'], '2')
  assert.equal(facts('r')['EPS estimate'], '1.8')
  assert.equal(facts('r')['EPS surprise'], undefined)
  assert.equal(details.r.documents[0].label, 'Current report')
  assert.equal(facts('d')['Amount per share'], '$0.265')
  assert.equal(facts('d').Paid, 'Aug 14, 2026')
  assert.equal(facts('d')['Record date'], 'Aug 11, 2026')
  assert.equal(facts('d').Frequency, 'Quarterly')
  assert.deepEqual(facts('s'), { 'Split ratio': '4-for-1' })
  // To come: the estimates.
  assert.deepEqual(facts('n'), { Period: '2027Q1', 'EPS estimate': '2.9' })
  assert.equal(formatAmount(1234.5, 'EUR'), '€1,234.50')
})

test('a result says who gave its day only where that is not who gave its figures', () => {
  const SEC = 'US Securities and Exchange Commission (SEC)', result = mark('r', '2026-07-30', 'earnings', 'Results')
  const facts = (names: object, event = result) => eventDetails([event], { earnings: [{ ...ROW, earningsDate: '2026-07-30', ...names }], next: null, actions: [], documents: [], compactMoney: String })[event.id].facts
  assert.deepEqual(facts({ daySourceName: SEC, figuresSourceName: 'Yahoo Finance' }).at(-1), { label: 'Day from', value: SEC, wide: true })
  const plain = facts({})
  // Its figures can be of several sources, and then have no one name: who gave the day is still said.
  assert.deepEqual(facts({ daySourceName: SEC, figuresSourceName: null }), facts({ daySourceName: SEC, figuresSourceName: 'Yahoo Finance' }))
  // The same one, one without a name, and an answer that says neither.
  for (const names of [{ daySourceName: SEC, figuresSourceName: SEC }, { daySourceName: null, figuresSourceName: 'Yahoo Finance' }, { daySourceName: null, figuresSourceName: null }]) assert.deepEqual(facts(names), plain)
  assert.ok(plain.length && plain.every(({ label }) => label !== 'Day from'))
  // A result to come has no figures to compare it with.
  assert.ok(facts({ daySourceName: SEC, figuresSourceName: 'Yahoo Finance' }, mark('d', '2026-07-30', 'earnings', 'Results', { state: 'due' })).every(({ label }) => label !== 'Day from'))
})

test('the figures of a result are those of the same result, by its name', () => {
  const nothing = { actions: [], documents: [], compactMoney: String }
  const quarters = [{ ...ROW, resultId: 'q3', earningsDate: '2026-07-31' }, { ...ROW, resultId: 'q2', earningsDate: '2026-07-30', fiscalPeriod: '2026Q2' }]
  const period = (event: EventMarker, next: string | null = null) => eventDetails([event], { ...nothing, earnings: quarters, next: { resultId: next, date: '2026-11-10', fiscalPeriod: '2026Q4', epsEstimate: 1, revenueEstimate: null } })[event.id].facts.find((fact) => fact.label === 'Period')?.value
  assert.equal(period(mark('a', '2026-07-30', 'earnings', 'Results', {}, 'q3')), '2026Q3')
  assert.equal(period(mark('a', '2026-07-30', 'earnings', 'Results', {}, 'another')), undefined)
  assert.equal(period(mark('a', '2026-07-30', 'earnings', 'Results')), '2026Q2')
  assert.equal(period(mark('n', '2026-11-10', 'earnings', 'Results', {}, 'q4'), 'q4'), '2026Q4')
  assert.equal(period(mark('n', '2026-11-10', 'earnings', 'Results', {}, 'q4'), 'q5'), undefined)
  // One whose day has passed without a figure has none of another quarter.
  assert.equal(period(mark('d', '2026-07-31', 'earnings', 'Results', { state: 'due' })), undefined)
})
