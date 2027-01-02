import 'server-only'
import { credit as creditIn, day, each, flag, maybe, number, object, oneOf, orNull, refuse, sourcesIn, unitOf, words, type Raw } from './contract'
import { CENTRAL, HALF, middleIs, namedBy, inOrder, targetDate, whoIn, wordless, type Every, type Followed, type FollowedSays, type Forecast, type InstrumentForecasts, type Said, type Target, type TargetGap } from './forecasts'
import type { InstrumentUnit } from './view'

/** The one file that knows how the backend speaks of forecasts (`/forecasts`), of an instrument of any kind. */

const FIGURES = { forecast: 'Forecasts', followed: 'What followed' } as const
const MIDDLES = ['median', 'mean', 'average', 'figure'] as const
/** The ends of the part around the middle, and what it is called. */
const INNERS = [['central-low', 'central-high', CENTRAL], ['percentile-25', 'percentile-75', HALF]] as const
const ENDS = ['low', 'high'] as const
const KNOWN: readonly string[] = [...MIDDLES, ...INNERS.flatMap(([low, high]) => [low, high]), ...ENDS]
const tell = (what: string) => console.error('[forecasts]', what)
const EDITION = /^\d{4}-(0[1-9]|1[0-2])$/
const edition = (value: unknown, where: string) => { const read = words(value, where); return EDITION.test(read) ? read : refuse(where) }
const gapIn = orNull(oneOf<TargetGap | 'no_target'>('not_ended', 'not_held', 'not_counted', 'not_complete', 'not_known_then', 'no_target'))
const rising = (list: readonly string[], where: string) => { if (list.some((one, index) => index > 0 && one <= list[index - 1])) refuse(where) }

/** One item of `forecasts`: a measure by a forecaster, for dated targets or for the longer run. */
type Item = { of: string; measure: string; far: boolean; survey: boolean; missing: 'not_collected' | 'not_known_then' | null; longer: boolean; said: readonly Said[]; forecast: Forecast | null }

function itemIn(value: unknown, where: string): Item[] {
  const raw = object(value, where), horizon = orNull(words)(raw.horizon, `${where}.horizon`), counted = orNull(words)(raw.counted, `${where}.counted`)
  const measure = words(raw.measure, `${where}.measure`), by = orNull(words)(raw.by, `${where}.by`), credit = creditIn(raw.source, `${where}.source`), longer = horizon !== null && counted === null
  const missing = orNull(oneOf('not_collected', 'not_known_then'))(raw.missing, `${where}.missing`), survey = maybe(words)(raw.survey, `${where}.survey`), of = [measure, by, survey, credit].join('|')
  const says = maybe(words)(raw.says, `${where}.says`), codes = { measure, counted, by, survey, says, horizon }, unsaid = wordless(codes), item = { of, measure, far: horizon !== null, survey: by === 'survey', missing, longer }
  if (missing) return [{ ...item, said: [], forecast: null }]
  const assumed = oneOf('forecast', 'assumption')(raw.kind, `${where}.kind`) === 'assumption', every = oneOf<Every>('year', 'quarter', 'month', 'day')(raw.every, `${where}.every`)
  const figures = each((item, at) => { const one = object(item, at); return { key: words(one.key, `${at}.key`), title: words(one.title, `${at}.title`) } })(raw.figures, `${where}.figures`)
  const middle = MIDDLES.find((key) => figures.some((figure) => figure.key === key))
  const left = figures.filter(({ key }) => !KNOWN.includes(key)).map(({ key }) => key)
  if (left.length) tell(`A figure without words here is left out: ${measure} ${left.join(', ')}`)
  // Without its middle it cannot be drawn, and of no date with another horizon it would be drawn as what it is not.
  if (!middle || (longer && horizon !== 'longer-run')) { tell(`A forecast is left out: ${[measure, by, survey, horizon, ...figures.map(({ key }) => key)].filter(Boolean).join(' ')}`); return [] }
  if (unsaid.length) tell(`A code without words here: ${unsaid.join(', ')}`)
  const [from, to, inner] = INNERS.find(([low]) => figures.some(({ key }) => key === low)) ?? INNERS[0]
  const title = figures.find(({ key }) => key === middle)!.title
  const editions = each((item, at) => { const one = object(item, at); return { edition: edition(one.edition, `${at}.edition`), corrected: orNull(words)(one.corrected, `${at}.corrected`) !== null } })(raw.editions, `${where}.editions`)
  rising(editions.map((one) => one.edition), `${where}.editions`)
  const corrected = new Map(editions.map((one) => [one.edition, one.corrected]))
  const saidIn = (target: Raw, at: string): Said[] => {
    const names = each(edition)(target.editions, `${at}.editions`), all = object(target.figures, `${at}.figures`)
    rising(names, `${at}.editions`)
    const listOf = (key: string) => {
      // A figure that no edition had of this target is left out of it.
      if (all[key] === undefined) return names.map(() => null)
      const list = each(orNull(number))(all[key], `${at}.figures.${key}`)
      return list.length === names.length ? list : refuse(`${at}.figures.${key}`)
    }
    const [mid, low, high, least, most] = [middle, from, to, ...ENDS].map(listOf)
    const spread = (start: number | null, end: number | null, place: string) => (start === null || end === null ? null : start <= end ? { low: start, high: end } : refuse(`${at}.figures.${place}`))
    return names.flatMap((name, index) => {
      const said = { edition: name, corrected: corrected.get(name) ?? refuse(`${at}.editions`), middle: mid[index], inner: spread(low[index], high[index], from), outer: spread(least[index], most[index], 'low') }
      return said.middle === null && !said.inner && !said.outer ? [] : [said]
    })
  }
  const targets = each((item, at) => ({ raw: object(item, at), at }))(raw.targets, `${where}.targets`)
  if (longer) return [{ ...item, said: targets.flatMap((target) => saidIn(target.raw, target.at)), forecast: null }]
  const dated = targets.flatMap(({ raw: target, at }): Target[] => {
    const said = saidIn(target, at), followed = orNull(followedIn)(target.followed, `${at}.followed`), why = gapIn(target.missing, `${at}.missing`)
    if ((followed === null) !== (why !== null) || why === 'no_target') refuse(`${at}.missing`)
    return said.length ? [{ period: targetDate(day(target.period, `${at}.period`), every), said, followed, missing: why === 'no_target' ? null : why }] : []
  })
  rising(dated.map(({ period }) => period), `${where}.targets`)
  if (!dated.length) return []
  const unit = unitOf(raw.unit, `${where}.unit`) ?? refuse(`${where}.unit`)
  return [{
    ...item, said: [],
    forecast: {
      key: [of, counted, horizon, every].join('|'), main: flag(raw.main, `${where}.main`), assumed, markets: raw.policy === 'markets', ...namedBy(codes, every, title), whose: maybe(words)(raw.whose, `${where}.whose`), ...whoIn(by, survey), credit, title, middle: middleIs(middle, assumed), inner, every, unit: precise(unit), drawnUnit: middle === 'mean' ? { ...precise(unit), ...(unit.kind === 'percent' ? { most: 1 } : {}) } : precise(unit),
      editions: editions.filter((one) => dated.some(({ said }) => said.some((own) => own.edition === one.edition))).map((one) => one.edition), targets: dated, longer: [],
      cut: { targets: maybe(flag)(raw.moreTargets, `${where}.moreTargets`) ?? false, editions: flag(raw.moreEditions, `${where}.moreEditions`) },
    },
  }]
}
/** Forecasts have one decimal, and a rate that followed can have three. */
const precise = (unit: InstrumentUnit): InstrumentUnit => (unit.kind === 'percent' ? { ...unit, decimals: 1, most: 3 } : unit)

function followedIn(value: unknown, where: string): Followed {
  const raw = object(value, where)
  return { value: number(raw.value, `${where}.value`), says: oneOf<FollowedSays>('level_at_end', 'level_after_meeting', 'average', 'change_of_averages')(raw.says, `${where}.says`), early: flag(raw.early, `${where}.early`) }
}

/** What was expected of the instrument, and what followed. */
export function readInstrumentForecasts(payload: unknown, id: string): InstrumentForecasts {
  const raw = object(payload, 'answer')
  if (object(raw.instrument, 'instrument').id !== id) refuse('instrument.id')
  orNull(oneOf('no_forecasts'))(raw.missing, 'missing')
  const items = each(itemIn)(raw.forecasts, 'forecasts').flat()
  // The longer run of a measure is a row apart there, and stands beside its dated targets here.
  const dated = items.flatMap(({ of, measure, far, survey, forecast }) => (forecast ? [{ measure, far, survey, main: forecast.main, every: forecast.every, edition: forecast.editions[forecast.editions.length - 1], forecast: { ...forecast, longer: items.find((item) => item.longer && item.of === of)?.said ?? [] } }] : []))
  const forecasts = inOrder(dated).map(({ forecast }) => forecast)
  if (new Set(forecasts.map(({ key }) => key)).size !== forecasts.length) refuse('forecasts')
  const gap = (missing: Item['missing']) => items.some((item) => item.missing === missing)
  return { forecasts, missing: forecasts.length ? null : gap('not_known_then') ? 'then' : gap('not_collected') ? 'building' : 'none', on: orNull(day)(raw.knownOn, 'knownOn'), sources: sourcesIn(raw.sources, FIGURES) }
}
