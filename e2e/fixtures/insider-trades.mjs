import { moment } from './when.mjs'

/*
 * What the insiders of a company bought and sold, as GET /v1/tickers/{ticker}/insider-trades answers
 * (finance-backend `app/insider_trades.py`). Every person, trade and form here is made up.
 */

const back = (days) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)
const insider = (name, roles, title = null) => ({ name, roles, title })
const ORTEGA = insider('Ortega Marta', ['officer'], 'Chief Financial Officer'), LIND = insider('Lind Erik', ['director', 'officer'], 'President and CEO')
const VOSS = insider('Voss Anneliese', ['director']), HARBOUR = insider('Qa Harbour Fund LP', ['ten_percent_owner']), MANAGER = insider('Qa Harbour Management LLC', ['ten_percent_owner'])
const OKAFOR = insider('Okafor Chidi', ['officer'], 'EVP, General Counsel and Secretary')

const sum = (insiders, trades, shares, value) => ({ insiders, trades, shares, value })
const side = (...byFiler) => ({ filers: byFiler.length, trades: byFiler.reduce((all, row) => all + row.trades, 0), more: false, byFiler })
const trade = (line, insiders, days, code, kind, direction, shares, price, more = {}) => ({
  id: `0000000000-26-00000${line}:1`, insiders, tradedOn: back(days), code, kind, direction, derivative: false, security: 'Common Stock', shares, price,
  value: shares === null || price === null ? null : shares * price, sharesAfter: 10_000, ownership: 'direct', form: '4', filedOn: back(days - 2), amended: false, doubted: false,
  documentUrl: `https://www.sec.gov/Archives/edgar/data/1/00000000002600000${line}/0000000000-26-00000${line}-index.htm`,
  ...moment('filing', back(days - 2), 'out', { hour: '18:01', place: 'America/New_York', knownOn: back(days - 2) }), ...more,
})

const answer = (symbol, more) => ({
  available: true, reason: null, symbol, count: more.rows?.length ?? 0, readUntil: back(1), since: back(800), source: 'sec_ownership_forms',
  sourceName: 'US Securities and Exchange Commission (SEC)', historyWindow: { tier: 'anonymous', years: 2, since: back(730), earlierPeriodsExist: false }, totals: [], rows: [], ...more,
})
const period = (months, days, purchases, sales, more = {}) => ({ months, from: back(days), until: back(1), whole: true, unread: false, doubted: false, purchases, sales, ...more })

/** QAS has trades of every kind; QAM has none; the history of QAL is still being read; of QAK we know no number at the SEC; a form of the last twelve months could not be read of QAF, which has trades of more filers than it names, and of QAGX, which has none; the answer of QAFAIL could not be read. Any other is not there yet. */
export function insiderTradesFixture(symbol, limit = 100) {
  const body = all(symbol), rows = body.rows.slice(0, limit)
  return { ...body, count: rows.length, rows }
}

function all(symbol) {
  if (symbol === 'QAS') return answer(symbol, {
    totals: [
      period(3, 92, side(sum([VOSS], 1, 2_000, 371_000)), side(sum([LIND], 2, 60_000, 11_340_000), sum([ORTEGA], 1, 4_500, 838_350))),
      period(12, 365, side(sum([HARBOUR, MANAGER], 3, 150_000, 24_600_000), sum([VOSS], 2, 3_500, 619_250)),
        side(sum([LIND], 6, 180_000, 32_100_000), sum([ORTEGA], 3, 13_500, 2_389_500), sum([OKAFOR], 1, 800, null)), { doubted: true }),
    ],
    rows: [
      trade(1, [LIND], 12, 'S', 'sale', 'disposed', 30_000, 189.4), trade(2, [VOSS], 19, 'P', 'purchase', 'acquired', 2_000, 185.5),
      trade(3, [ORTEGA], 33, 'M', 'exercise', 'acquired', 9_000, 61.25, { derivative: true, security: 'Stock Option (Right to Buy)' }),
      trade(4, [ORTEGA], 33, 'S', 'sale', 'disposed', 4_500, 186.3), trade(5, [OKAFOR], 47, 'S', 'sale', 'disposed', 800, null, { doubted: true }),
      trade(6, [OKAFOR], 47, 'F', 'tax', 'disposed', 1_204, 187.02), trade(7, [LIND], 61, 'G', 'gift', 'disposed', 5_000, 0), trade(8, [HARBOUR, MANAGER], 140, 'P', 'purchase', 'acquired', 50_000, null, { ownership: 'indirect', form: '4/A', amended: true }),
      trade(9, [OKAFOR], 200, 'A', 'grant', 'acquired', 12_000, 0, { derivative: true, security: 'Restricted Stock Unit' }),
    ],
  })
  if (symbol === 'QAM') return answer(symbol, { reason: 'no_insider_trades', totals: [period(3, 92, side(), side()), period(12, 365, side(), side())] })
  if (symbol === 'QAL') return answer(symbol, {
    since: back(40), totals: [period(3, 40, side(), side(sum([LIND], 1, 30_000, 5_682_000)), { whole: false }), period(12, 40, side(), side(sum([LIND], 1, 30_000, 5_682_000)), { whole: false })],
    rows: [trade(1, [LIND], 12, 'S', 'sale', 'disposed', 30_000, 189.4)],
  })
  if (symbol === 'QAF') return answer(symbol, {
    totals: [period(3, 92, side(sum([VOSS], 1, .4, 74.2)), side()), period(12, 365, side(sum([VOSS], 1, .4, 74.2)), { ...side(...['Aas', 'Berg', 'Dahl', 'Eide', 'Foss', 'Hagen', 'Lund', 'Moen'].map((name, place) => sum([insider(`${name} Qa`, ['officer'], 'Vice President')], 1, 9_000 - place * 1_000, (9_000 - place * 1_000) * 189))), filers: 27, trades: 31, more: true }, { whole: false, unread: true })],
    rows: [trade(1, [VOSS], 12, 'P', 'purchase', 'acquired', .4, 185.5), trade(2, [LIND], 150, 'S', 'sale', 'disposed', 30_000, 189.4)],
  })
  if (symbol === 'QAGX') return answer(symbol, { reason: 'some_forms_not_read', totals: [period(3, 92, side(), side()), period(12, 365, side(), side(), { whole: false, unread: true })] })
  if (symbol === 'QAFAIL') return answer(symbol, { available: false, reason: 'insider_trades_unavailable', readUntil: null, since: null, historyWindow: null })
  if (symbol === 'QAK') return answer(symbol, { reason: 'company_not_with_the_sec', readUntil: null, since: null, historyWindow: null })
  return answer(symbol, { reason: 'no_insider_trades_collected_yet', readUntil: null, since: null, historyWindow: null })
}
