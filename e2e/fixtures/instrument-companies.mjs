/**
 * What companies say they depend on, whole answers with nothing real in them: every company, amount and date is invented.
 *
 * Foreign companies of a country, `/v1/instruments/{id}/companies?home=elsewhere`:
 * - `country:qa-north`    184 of them: long names, notes, other currencies, other years, and some without a share
 * - `country:qa-south`    six, one without a share
 * - `country:qa-isle`     reports were read and none names it
 * - `country:iceland`     three, too few for the block
 * - `country:hungary`     no report was read yet
 * - `country:vietnam`     many, five seconds late
 * - `country:egypt`, `country:romania`   does not answer; the reader's limit
 * - `country:qa-place-2`, `country:qa-place-3`   no such answer, and no answer, two seconds late
 * - every other country   a backend without the answer
 *
 * What a company depends on, `/v1/instruments/{id}/dependencies`:
 * - `QAQ`      sales in several countries, with others that have no name here, profit split its own way, and debt in no other currency
 * - `QAL`      debts in three currencies, one of them by its amount alone, and sales that cannot be used
 * - `QAS`      a report that says nothing
 * - `QAF`      its one report was refused
 * - `QAHIST`   no report at all
 * - `QARECOVER` its last readable report is too old, and a newer one was refused
 * - `QAGX`     sales, five seconds late, and a newer report that was refused
 * - `QAFAIL`, `QANEW`   does not answer; the reader's limit
 * - `QAPART`, `QA30`   no such answer, and no answer, two seconds late
 * - every other company   a backend without the answer
 */

const ok = (body, delayMs = 0) => ({ status: 200, body, delayMs })
const NONE = { status: 404, body: { detail: 'Instrument not found' } }
const LIMIT = { status: 429, body: { detail: { code: 'market_limit_reached', message: 'limit' } }, headers: { 'Retry-After': '240' } }
const DOWN = { status: 500, body: { detail: 'fixture failure' } }
const LATE_MS = 5000, SOON_MS = 2000
const LATE_NONE = { ...NONE, delayMs: SOON_MS }, LATE_DOWN = { ...DOWN, delayMs: SOON_MS }
const filed = (at) => `https://www.sec.gov/Archives/edgar/data/qa/${at}.htm`
const amount = (value, share, more = {}) => ({ value, unit: 'USD', amountIs: null, statedAmounts: 1, knownBy: 'label', axis: 'country', words: 'QA', total: share === null ? null : Math.round(value / share), share, note: null, ...more })
const report = (id, periodEnd = '2025-12-31', filedOn = '2026-02-20', form = '10-K') => ({ form, periodEnd, filedOn, documentUrl: filed(id) })
const refused = (id, filedOn, form = '10-K') => ({ form, filedOn, reason: 'without_a_period', documentUrl: filed(`${id}-refused`) })

/* ---------- A country's side ---------- */

const SECTORS = ['Technology', 'Industrials', 'Healthcare', 'Consumer Cyclical', 'Basic Materials', 'Financial Services', 'Energy', 'Consumer Defensive', null]
const HOMES = ['US', 'US', 'US', 'IE', 'NL', 'US', 'GB', 'CH', 'US', 'BM']
const WORDS = ['Harbour', 'Meridian', 'Copper Lake', 'Northgate', 'Silver Birch', 'Union', 'Bright Field', 'Atlas', 'Red River', 'Stonebridge'], ENDS = ['Semiconductor', 'Instruments', 'Therapeutics', 'Holdings', 'Materials', 'Systems', 'Brands', 'Foods']
const row = (id, name, share, more = {}) => ({ company: { id, kind: 'company', name }, sector: 'Technology', homeCountry: 'US', home: 'elsewhere', amounts: [amount(Math.round((share ?? 0.1) * 21_400_000_000), share)], report: report(id), refusedReport: null, ...more })
const LEADING = [
  row('QAC001', 'Qa Casino Resorts Corp.', 0.623, { sector: 'Consumer Cyclical', amounts: [amount(7_120_000_000, 0.623, { note: 'Includes Qa Harbour, a special region' })] }),
  row('QAC002', 'Qa Wireless Chips Inc.', 0.458, { amounts: [amount(20_300_000_000, 0.458)], report: report('QAC002', '2025-09-28', '2025-11-05') }),
  row('QAC003', 'Quality Assurance Northern Atlantic Semiconductor Equipment Manufacturing Company Limited', 0.412, { homeCountry: 'IE', amounts: [amount(412_000_000, 0.412, { statedAmounts: 3 })] }),
  row('QAC004', 'Qa Lithography N.V.', 0.361, { homeCountry: 'NL', amounts: [amount(10_195_000_000, 0.361, { unit: 'EUR' })], report: report('QAC004', '2025-12-31', '2026-02-11', '20-F') }),
  row('QAC005', 'Qa Memory Corp.', 0.337, { report: report('QAC005', '2025-08-28', '2025-10-03'), refusedReport: refused('QAC005', '2026-10-02') }),
  row('QAC006', 'Qa Iron Ore plc', 0.302, { sector: 'Basic Materials', homeCountry: 'GB', amounts: [amount(6_462_800_000, 0.302, { note: 'Where the selling subsidiary is, not the customer' })] }),
  row('QAC007', 'Qa Test Machines Inc.', 0.284, { amounts: [amount(801_000_000, 0.284, { note: 'Includes Qa Harbour and Qa Strait' })], refusedReport: refused('QAC007', '2026-04-30', '10-K/A') }),
  row('QAC008', 'Qa Phones Inc.', 0.1547, { amounts: [amount(64_377_000_000, 0.1547, { note: 'Includes Qa Harbour and Qa Strait' })], report: report('QAC008', '2025-09-30', '2025-10-31') }),
]
const MANY = Array.from({ length: 170 }, (_, index) => {
  const id = `QAC${String(index + 9).padStart(3, '0')}`, share = Math.round((0.15 * 0.972 ** index + 0.0004) * 10_000) / 10_000
  return row(id, `Qa ${WORDS[index % 10]} ${ENDS[index % 8]}${index >= 40 ? ` ${Math.floor(index / 40) + 1}` : ''}`, share, { sector: SECTORS[index % 9], homeCountry: HOMES[(index * 7) % 10], amounts: [amount(Math.round(share * (3 + (index * 37) % 90) * 1e9), share)], report: report(id, index % 11 === 5 ? '2026-01-31' : index % 17 === 3 ? '2025-06-30' : '2025-12-31') })
})
/** Their total is in another currency, or was not stated: by name. */
const WITHOUT = [
  row('QAC190', 'Qa Agricultural Trading', null, { sector: 'Consumer Defensive', homeCountry: 'NL', amounts: [amount(5_300_000_000, null, { unit: 'JPY' })] }),
  row('QAC191', 'Qa Brewers S.A.', null, { sector: 'Consumer Defensive', homeCountry: 'BE', amounts: [amount(1_840_000_000, null), amount(1_610_000_000, null, { unit: 'EUR' })] }),
  row('QAC192', 'Qa Ferries Ltd.', null, { sector: 'Industrials', homeCountry: 'BM', amounts: [amount(92_000_000, null, { statedAmounts: 2, note: 'Port calls only' })] }),
  row('QAC193', 'Qa Glass Works', null, { sector: null, homeCountry: 'US' }),
  row('QAC194', 'Qa Rail Leasing', null, { sector: 'Industrials' }), row('QAC195', 'Qa Seeds', null, { sector: 'Basic Materials' }),
]
const NORTH = [...LEADING, ...MANY, ...WITHOUT]
const SOUTH = [
  row('QAC021', 'Qa Banco Ibérico', 0.214, { sector: 'Financial Services', homeCountry: 'ES', amounts: [amount(2_900_000_000, 0.214, { unit: 'EUR' })], report: report('QAC021', '2025-12-31', '2026-03-02', '20-F') }),
  row('QAC022', 'Qa Cork Packaging', 0.121, { sector: 'Consumer Cyclical' }), row('QAC023', 'Qa Paper Mills', 0.064, { sector: 'Basic Materials' }),
  row('QAC024', 'Qa Wind Farms', 0.031, { sector: 'Utilities', homeCountry: 'US' }), row('QAC025', 'Qa Card Network', 0.0004, { sector: 'Financial Services' }), row('QAC026', 'Qa Yachts', null, { sector: 'Consumer Cyclical', homeCountry: 'IT' }),
]
const REPORTS = { followed: 701, filing: 566, read: 548, tooOld: 12, notRead: 6, inOwnCurrency: null, refusedFigures: [{ measure: 'debt', axis: 'debt', companies: 9 }, { measure: 'sales', axis: 'country', companies: 4 }] }
const measureOf = (rows, { notKnown = 0, here = 0, more = false, elsewhere = rows.length } = {}) => ({ measure: 'sales', count: here + elsewhere + notKnown, homes: { here, elsewhere, notKnown }, more, companies: rows })
const COUNTRIES = {
  'qa-north': ['Qa North', NORTH, { here: 12, notKnown: 3 }], 'qa-south': ['Qa South', SOUTH, {}], 'qa-isle': ['Qa Isle', [], {}], iceland: ['Iceland', SOUTH.slice(0, 3), {}],
  hungary: ['Hungary', null, {}], vietnam: ['Vietnam', NORTH.slice(0, 60), {}],
}
const FIRST_DAY = '2009-07-29', TODAY = '2026-12-25'
function companies(slug, query) {
  if (slug === 'egypt') return DOWN
  if (slug === 'romania') return LIMIT
  if (slug === 'qa-place-2') return LATE_NONE
  if (slug === 'qa-place-3') return LATE_DOWN
  if (!COUNTRIES[slug]) return NONE
  const [name, all, homes] = COUNTRIES[slug], on = query.get('known_on'), head = { instrument: { id: `country:${slug}`, kind: 'country', name }, knownFrom: all ? FIRST_DAY : null, knownOn: on }
  if (query.get('home') !== 'elsewhere') return { status: 422, body: { detail: 'The page asks for those based elsewhere.' } }
  if (on && (on < FIRST_DAY || on > TODAY)) return { status: 404, body: { detail: { message: 'Not known then', knownFrom: FIRST_DAY } } }
  if (!all) return ok({ ...head, missing: 'not_collected', reports: { followed: 701, filing: 0, read: 0, tooOld: 0, notRead: 0, inOwnCurrency: null, refusedFigures: [] }, measures: [] })
  // On a past day fewer had said it, and before 2011 none had.
  const then = on ? all.slice(0, on < '2011-01-01' ? 0 : 4).map((one) => ({ ...one, report: { ...one.report, periodEnd: '2014-12-31', filedOn: '2015-02-20' } })) : all
  return ok({ ...head, missing: then.length ? null : 'not_named', reports: on ? { ...REPORTS, filing: 388, read: 380, tooOld: 0, notRead: 8, refusedFigures: [] } : REPORTS, measures: then.length ? [measureOf(then, on ? {} : homes)] : [] }, slug === 'vietnam' ? LATE_MS : 0)
}

/* ---------- A company's side ---------- */

const tie = (id, name, amounts, hasPage = true) => ({ instrument: { id, kind: id.split(':')[0], name, hasPage }, amounts })
const measure = (key, state, instruments = [], more = {}) => ({ measure: key, state, otherParts: false, refused: [], more: false, instruments, ...more })
const SILENT = [measure('sales', 'not_disclosed'), measure('operating_profit', 'not_disclosed'), measure('debt', 'not_disclosed')]
const debt = (value, share, more = {}) => amount(value, share, { axis: 'debt', amountIs: 'carried', ...more })
const REFUSED = { form: '10-K', filedOn: '2026-03-03', reason: 'without_figures', documentUrl: filed('refused') }
const said = (id, name, measures, { refusedReport = null, delayMs = 0, ...own } = {}) => ok({ instrument: { id, kind: 'company', name }, knownFrom: '2009-10-27', knownOn: null, missing: null, lastReport: null, report: { ...report(id, '2025-09-30', '2025-10-31'), reportingCurrency: 'USD', ...own }, refusedReport, measures }, delayMs)
const unread = (id, name, refusedReport, lastReport = null) => ok({ instrument: { id, kind: 'company', name }, knownFrom: refusedReport ? '2026-03-03' : null, knownOn: null, missing: lastReport ? 'report_too_old' : 'report_not_read', report: null, lastReport, refusedReport, measures: [] })
const DEPENDENCIES = {
  QAQ: said('QAQ', 'Qa Fifteen Years of Quarters Inc.', [
    measure('sales', 'stated', [
      tie('country:qa-south', 'Qa South', [amount(178_353_000_000, 0.4286)]), tie('country:qa-north', 'Qa North', [amount(64_377_000_000, 0.1547, { note: 'Includes Qa Harbour and Qa Strait' })]),
      tie('country:qa-far', 'Qa Far Land', [amount(28_703_000_000, 0.069, { statedAmounts: 2, note: 'Where the selling subsidiary is, not the customer' })], false), tie('country:qa-isle', 'Qa Isle', [amount(910_000_000, null, { unit: 'EUR' })]),
    ], { otherParts: true, refused: [{ axis: 'segment', reason: 'out_of_scale', figures: 2 }] }),
    measure('operating_profit', 'stated_otherwise'), measure('debt', 'no_other_currency'),
  ]),
  QAL: said('QAL', 'Quality Assurance Northern Atlantic Semiconductor Manufacturing Company Limited', [
    measure('sales', 'not_usable', [], { refused: [{ axis: 'country', reason: 'out_of_scale', figures: 5 }] }), measure('operating_profit', 'not_disclosed'),
    measure('debt', 'stated', [
      tie('currency:euro', 'Euro', [debt(15_470_000_000, 0.3521), debt(500_000_000, null, { unit: 'EUR', amountIs: 'face', statedAmounts: 3, knownBy: 'unit' })]), tie('currency:qa-crown', 'Qa crown', [debt(2_100_000_000, 0.0478)]),
      tie('currency:qa-peso', 'Qa peso', [debt(750_000_000, null, { unit: 'MXN', amountIs: 'face', knownBy: 'unit' })], false),
    ]),
  ], { periodEnd: '2025-12-31', filedOn: '2026-02-20' }),
  QAS: said('QAS', 'Qa Short Inc.', SILENT),
  QAF: unread('QAF', 'Qa Foreign Filer plc', { ...REFUSED, form: '20-F' }),
  QAHIST: unread('QAHIST', 'Qa Full Price History Inc.', null),
  QARECOVER: unread('QARECOVER', 'Qa Recovering Co.', REFUSED, report('QARECOVER', '2014-06-30', '2014-08-20')),
  QAGX: said('QAGX', 'Qa Growth Edge Cases plc', [measure('sales', 'stated', [tie('country:qa-north', 'Qa North', [amount(1_200_000_000, 0.31)])]), measure('operating_profit', 'not_disclosed'), measure('debt', 'not_disclosed')], { refusedReport: REFUSED, delayMs: LATE_MS }),
  QAFAIL: DOWN, QANEW: LIMIT, QAPART: LATE_NONE, QA30: LATE_DOWN,
}

/** What the backend answers on one of them, or null for an address that is not here. */
export function instrumentCompaniesFixture(path, query = new URLSearchParams()) {
  const [, sent = '', end] = path.match(/^\/v1\/instruments\/([^/]+)\/(companies|dependencies)$/) ?? []
  if (!end) return null
  const id = decodeURIComponent(sent)
  return end === 'companies' ? companies(id.replace(/^country:/, ''), query) : DEPENDENCIES[id] ?? NONE
}
