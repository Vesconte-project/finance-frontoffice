import 'server-only'
import { credit, day, each, flag, headOf, linksIn, maybe, number, object, oneOf, orNull, periodOf, refuse, sourcesIn, words, type Raw } from './contract'
import { rangeWords, type ChanceRow, type Chances, type Newer, type Target } from './probabilities'

/** The one file that knows how the backend speaks of the chances a survey gives to a rate (`/probabilities`), of an instrument of any kind. */

const FIGURES = { probabilities: 'Rate probabilities', policy_rate: 'Policy rate' } as const
/** What a question can be of and how its answers are put together: the words of the block are true of these alone. */
const OF = 'central_bank_policy_rate', STAT = 'mean-probability'

/** From an open start to an open end, each range above the last. */
function rowsIn(value: unknown, where: string): ChanceRow[] {
  const rows = each((item, at) => {
    const raw = object(item, at), from = orNull(number)(raw.from, `${at}.from`), to = orNull(number)(raw.to, `${at}.to`), chance = number(raw.chance, `${at}.chance`)
    if (chance < 0 || (from === null && to === null) || (from !== null && to !== null && from > to)) refuse(at)
    return { from, to, row: { key: `${from}:${to}`, name: rangeWords(from, to), chance, before: orNull(number)(raw.before, `${at}.before`), holdsRate: orNull(flag)(raw.holdsRate, `${at}.holdsRate`) ?? false } }
  })(value, where)
  if (rows.length < 2 || rows.some(({ from, to }, index) => (from === null) !== (index === 0) || (to === null) !== (index === rows.length - 1) || (index > 0 && !(from! > rows[index - 1].to!)))) refuse(where)
  return rows.map(({ row }) => row).reverse()
}

/** Null for a question the site has no words for. */
const kindOf = ({ every, counted, horizon }: Raw): { every: Target['every'] } | null =>
  (horizon === 'longer-run' && counted === null ? { every: null } : horizon !== null ? null : every === 'day' && counted === null ? { every } : every === 'year' && counted === 'year-end' ? { every } : null)

function questionIn(raw: Raw, every: Target['every'], where: string): { targets: Target[]; newer: Newer[] } {
  // The longer run has no period, and every other target has one.
  const periodIn = (value: unknown, at: string) => (every === null ? (value === null ? null : refuse(at)) : periodOf(day(value, at), every, at)), keyOf = (period: string | null) => `${every}:${period}`
  const rate = orNull((value, at) => { const one = object(value, at); return { value: number(one.value, `${at}.value`), date: day(one.date, `${at}.date`) } })(raw.rate, `${where}.rate`), more = flag(raw.moreTargets, `${where}.moreTargets`)
  orNull(oneOf('not_collected'))(raw.missing, `${where}.missing`)
  credit(raw.source, `${where}.source`)
  const targets = each((item, at): Target => {
    const one = object(item, at), edition = object(one.edition, `${at}.edition`), period = periodIn(one.period, `${at}.period`)
    return {
      key: keyOf(period), every, period, ended: flag(one.ended, `${at}.ended`), rate, more,
      edition: words(edition.label, `${at}.edition.label`), published: orNull(day)(edition.published, `${at}.edition.published`), corrected: maybe(words)(edition.corrected, `${at}.edition.corrected`) !== null,
      before: orNull((value, place) => { const had = object(value, place); return { edition: words(had.label, `${place}.label`), sameRanges: flag(had.sameRanges, `${place}.sameRanges`) } })(one.before, `${at}.before`),
      rows: rowsIn(one.ranges, `${at}.ranges`),
    }
  })(raw.targets, `${where}.targets`)
  const newer = orNull((value, at) => {
    const one = object(value, at), edition = words(one.label, `${at}.label`), periods = each(periodIn)(one.periods, `${at}.periods`)
    return (every === null ? [null] : periods).map((period): Newer => ({ edition, target: keyOf(period), shown: targets.some(({ key }) => key === keyOf(period)) }))
  })(raw.newerNotWhole, `${where}.newerNotWhole`)
  return { targets, newer: newer ?? [] }
}

/** Null when there is nothing to draw: no survey, or no whole table of one yet. */
export function readProbabilities(payload: unknown, id: string): Chances | null {
  const { raw } = headOf(payload, id, oneOf('central-bank')(object(object(payload, 'answer').instrument, 'instrument').kind, 'instrument.kind'))
  if (orNull(oneOf('no_probabilities', 'not_collected'))(raw.missing, 'missing')) return null
  const said = each(object)(raw.questions, 'questions'), survey = maybe(words)(said[0]?.survey, 'questions[0].survey')
  const questions = said.flatMap((one, index) => {
    const where = `questions[${index}]`, kind = one.of === OF && one.stat === STAT && (one.survey ?? null) === survey ? kindOf(one) : null
    if (kind) return [questionIn(one, kind.every, where)]
    console.error('[probabilities]', `A question without words here is left out: ${[one.of, one.stat, one.survey, one.every, one.counted, one.horizon].join(' ')}`)
    return []
  })
  const targets = questions.flatMap((one) => one.targets)
  return targets.length ? { survey, targets, newer: questions.flatMap((one) => one.newer), sources: sourcesIn(raw.sources, FIGURES), links: linksIn(raw.links) } : null
}
