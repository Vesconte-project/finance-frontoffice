/**
 * Invented links in the shape of the backend's `link` (`MovedTogetherResponse`), and of one date of a drawn line (`MovedTogetherRangeResponse`).
 * The figures are of a textbook and not the backend's own, but they keep its promise: a range is without 0 when the luck is 5 or less, and only then.
 * No fixture sends the fields that these took the place of (`tie`, `stands`, and `low` and `high` beside them): a page that read one would fail.
 */
const round = (value, digits) => Number(value.toFixed(digits))
/** How often luck goes so many doubts from 0, either way, and how many doubts it goes that often. */
const tail = (doubts) => Math.exp(-0.717 * doubts - 0.416 * doubts ** 2), reach = (part) => (Math.sqrt(0.717 ** 2 - 1.664 * Math.log(part)) - 0.717) / 0.832
const ends = (value, rows, compared) => {
  const at = Math.atanh(value), side = reach(1 - 0.95 ** (1 / compared)) / Math.sqrt(rows - 3)
  return { value, low: Math.min(value, round(Math.tanh(at - side), 3)), high: Math.max(value, round(Math.tanh(at + side), 3)), right: 95 }
}
export const linkAt = (value, rows = 52) => ends(value, rows, 1)
/** One of a list of `compared`. Too few changes have a link, and no range and no luck. */
export const linkOf = (value, rows, compared) => (rows < 3 ? { value, low: null, high: null, right: null, rows, cases: null, luck: null, compared: null } : {
  ...ends(value, rows, compared), rows, cases: Math.round(rows * 0.9), compared,
  luck: Math.max(0.1, round(100 * (1 - (1 - tail(Math.abs(Math.atanh(value)) * Math.sqrt(rows - 3))) ** compared), 1)),
})
/** The rows of a list, each with `rows` and the `link` it was given as a number: null for one that was not compared. */
export const linkAll = (list, rows) => { const compared = list.filter(({ link }) => link !== null).length; return list.map((one) => ({ ...one, link: one.link === null ? null : linkOf(one.link, typeof rows === 'function' ? rows(one) : rows, compared) })) }

/** The link over the year before each fourth date, and the moves of both in each week to `last`, of a row whose link over the last year is `link`. */
export function throughTime(link, count, place = 0, last = LAST_WEEK) {
  const dates = Array.from({ length: count }, (_, week) => new Date(Date.parse(last) - (count - 1 - week) * 7 * 86_400_000).toISOString().slice(0, 10)), own = dates.map((_, week) => round(Math.sin(week * 1.7) * 3, 2))
  return {
    through: dates.filter((_, week) => week >= 51 && (count - 1 - week) % 4 === 0).map((date, week, all) => ({ date, link: linkAt(round(link * (0.7 + 0.3 * Math.cos((all.length - 1 - week) / 7)), 3)) })),
    weeks: { dates, own, other: own.map((move, week) => round(move * link / 2 + Math.cos(week * 2.3 + place), 2)) },
  }
}

/* ---------- What each did in the worst and the best weeks, and the earlier stretches ---------- */

const LAST_WEEK = '2026-12-18', WEEKS = { '1Y': 52, '3Y': 156, '10Y': 520 }
const fifth = (weeks, average, spread) => ({ weeks, average: round(average, 2), low: round(average - spread * 0.6, 2), high: round(average + spread * 0.5, 2) })
const across = ({ low, high }) => (low === null ? null : low <= 0 && high >= 0)
/** `others` with what a backend adds to them, and `moves` of the main asset, whose usual week moves it by `swing` percent. `earlier`: by row, `[first year, link, standIn]` of each, newest first. */
export function withMoves(others, { swing = 2, earlier = {}, standIn = {} } = {}) {
  const weeksIn = (key) => Math.round(WEEKS[key] / 5), keys = Object.keys(WEEKS).filter((key) => others.some(({ windows }) => windows.some((window) => window.key === key)))
  const listed = Object.values(earlier).flat(), comparedIn = (year) => listed.filter(([first]) => first === year).length
  return {
    moves: keys.map((key, at) => ({ key, weeks: WEEKS[key], from: new Date(Date.parse(LAST_WEEK) - WEEKS[key] * 7 * 86_400_000).toISOString().slice(0, 10), to: LAST_WEEK, worst: fifth(weeksIn(key), -swing * (1.4 + at / 10), swing / 2), best: fifth(weeksIn(key) + 1, swing * (1.5 + at / 10), swing / 2), missing: null })),
    others: others.map((one, place) => ({
      ...one,
      windows: one.windows.map((window) => ({
        ...window, acrossZero: across(window.link),
        worst: fifth(weeksIn(window.key), -window.link.value * swing * 0.9, swing * 0.3 * (1 + place)), best: fifth(weeksIn(window.key) + 1, window.link.value * swing * 0.8, swing * 0.3 * (1 + place)),
      })),
      earlier: (earlier[one.instrument.id] ?? []).map(([firstYear, value, stands = false]) => { const link = linkOf(value, 520, comparedIn(firstYear)); return { firstYear, lastYear: firstYear + 9, from: `${firstYear - 1}-12-29`, to: `${firstYear + 9}-12-30`, weeks: 520, standIn: stands, acrossZero: across(link), link } }),
      standIn: standIn[one.instrument.id] ?? null,
    })),
  }
}
/** The bonds of a government before a fund of bonds began. */
export const GOVERNMENT_BONDS = { id: 'yields:qa-land', kind: 'yields', name: 'Qa government bonds', line: '10y', basis: 'from_yield', before: 2007 }
