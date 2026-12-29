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
