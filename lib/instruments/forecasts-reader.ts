import 'server-only'
import { day, each, flag, maybe, number, object, oneOf, orNull, refuse, sourcesIn, unitOf, words, type Raw } from './contract'
import { middleIs, namedBy, targetDate, whoIn, type Every, type Followed, type FollowedSays, type Forecast, type InstrumentForecasts, type Said, type Target, type TargetGap } from './forecasts'
import type { InstrumentUnit } from './view'

/** The one file that knows how the backend speaks of forecasts (`/forecasts`), of an instrument of any kind. */

const FIGURES = { forecast: 'Forecasts', followed: 'What followed' } as const
const MIDDLES = ['median', 'figure', 'average'] as const
const EDITION = /^\d{4}-(0[1-9]|1[0-2])$/
const edition = (value: unknown, where: string) => { const read = words(value, where); return EDITION.test(read) ? read : refuse(where) }
const gapIn = orNull(oneOf<TargetGap | 'no_target'>('not_ended', 'not_held', 'not_counted', 'not_complete', 'not_known_then', 'no_target'))
const rising = (list: readonly string[], where: string) => { if (list.some((one, index) => index > 0 && one <= list[index - 1])) refuse(where) }

/** One item of `forecasts`: a measure by a forecaster, for dated targets or for the longer run. */
type Item = { of: string; missing: 'not_collected' | 'not_known_then' | null; longer: boolean; said: readonly Said[]; forecast: Forecast | null }

function itemIn(value: unknown, where: string): Item[] {
  const raw = object(value, where), horizon = orNull(words)(raw.horizon, `${where}.horizon`)
  // Another horizon would be drawn as what it is not.
  if (horizon !== null && horizon !== 'longer-run') return []
  const measure = words(raw.measure, `${where}.measure`), by = orNull(words)(raw.by, `${where}.by`), credit = words(raw.source, `${where}.source`), longer = horizon !== null
  const missing = orNull(oneOf('not_collected', 'not_known_then'))(raw.missing, `${where}.missing`), survey = maybe(words)(raw.survey, `${where}.survey`), of = [measure, by, survey, credit].join('|')
  if (missing) return [{ of, missing, longer, said: [], forecast: null }]
  const assumed = oneOf('forecast', 'assumption')(raw.kind, `${where}.kind`) === 'assumption', counted = orNull(words)(raw.counted, `${where}.counted`), every = oneOf<Every>('year', 'quarter', 'month', 'day')(raw.every, `${where}.every`)
  const figures = each((item, at) => { const one = object(item, at); return { key: words(one.key, `${at}.key`), title: words(one.title, `${at}.title`) } })(raw.figures, `${where}.figures`)
  const middle = MIDDLES.find((key) => figures.some((figure) => figure.key === key))
  // Figures without a middle have no name here: they are left out, as a figure without words is.
  if (!middle) return []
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
    const [mid, low, high, least, most] = [middle, 'central-low', 'central-high', 'low', 'high'].map(listOf)
    const spread = (from: number | null, to: number | null, place: string) => (from === null || to === null ? null : from <= to ? { low: from, high: to } : refuse(`${at}.figures.${place}`))
    return names.flatMap((name, index) => {
      const said = { edition: name, corrected: corrected.get(name) ?? refuse(`${at}.editions`), middle: mid[index], inner: spread(low[index], high[index], 'central-low'), outer: spread(least[index], most[index], 'low') }
      return said.middle === null && !said.inner && !said.outer ? [] : [said]
    })
  }
  const targets = each((item, at) => ({ raw: object(item, at), at }))(raw.targets, `${where}.targets`)
  if (longer) return [{ of, missing, longer, said: targets.flatMap((target) => saidIn(target.raw, target.at)), forecast: null }]
  const dated = targets.flatMap(({ raw: target, at }): Target[] => {
    const said = saidIn(target, at), followed = orNull(followedIn)(target.followed, `${at}.followed`), why = gapIn(target.missing, `${at}.missing`)
    if ((followed === null) !== (why !== null) || why === 'no_target') refuse(`${at}.missing`)
    return said.length ? [{ period: targetDate(day(target.period, `${at}.period`), every), said, followed, missing: why === 'no_target' ? null : why }] : []
  })
  rising(dated.map(({ period }) => period), `${where}.targets`)
  if (!dated.length) return []
  const unit = unitOf(raw.unit, `${where}.unit`) ?? refuse(`${where}.unit`)
  return [{
    of, missing, longer, said: [],
    forecast: {
      key: [of, counted, every].join('|'), main: flag(raw.main, `${where}.main`), assumed, markets: raw.policy === 'markets', ...namedBy(measure, counted, survey, title), whose: maybe(words)(raw.whose, `${where}.whose`), who: whoIn(by, survey), credit, title, middle: middleIs(middle, assumed), every, unit: precise(unit),
      editions: editions.filter((one) => dated.some(({ said }) => said.some((own) => own.edition === one.edition))).map((one) => one.edition), targets: dated, longer: [],
    },
  }]
}
/** Forecasts have one decimal, and a rate that followed can have three. */
const precise = (unit: InstrumentUnit): InstrumentUnit => (unit.kind === 'percent' ? { ...unit, decimals: 1, most: 3 } : unit)

function followedIn(value: unknown, where: string): Followed {
  const raw = object(value, where)
  return { value: number(raw.value, `${where}.value`), says: oneOf<FollowedSays>('level_at_end', 'average', 'change_of_averages')(raw.says, `${where}.says`), early: flag(raw.early, `${where}.early`) }
}

/** What was expected of the instrument, and what followed. */
export function readInstrumentForecasts(payload: unknown, id: string): InstrumentForecasts {
  const raw = object(payload, 'answer')
  if (object(raw.instrument, 'instrument').id !== id) refuse('instrument.id')
  orNull(oneOf('no_forecasts'))(raw.missing, 'missing')
  const items = each(itemIn)(raw.forecasts, 'forecasts').flat()
  // The longer run of a measure is a row apart there, and stands beside its dated targets here.
  const forecasts = items.flatMap(({ of, forecast }) => (forecast ? [{ ...forecast, longer: items.find((item) => item.longer && item.of === of)?.said ?? [] }] : []))
  if (new Set(forecasts.map(({ key }) => key)).size !== forecasts.length) refuse('forecasts')
  const gap = (missing: Item['missing']) => items.some((item) => item.missing === missing)
  return { forecasts, missing: forecasts.length ? null : gap('not_known_then') ? 'then' : gap('not_collected') ? 'building' : 'none', on: orNull(day)(raw.knownOn, 'knownOn'), sources: sourcesIn(raw.sources, FIGURES) }
}
