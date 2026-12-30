import 'server-only'
import { day, each, headOf, maybe, number, object, oneOf, orNull, periodOf, refuse, sourcesIn, words } from './contract'
import { NOT_YET, type Known } from './country-figures'
import { lineIn, lineOf } from './country-line-reader'
import { isPlaceFigure, MARKS, placeFigure, type Place, type PlaceFigure, type PlaceLevel, type PlaceLine, type PlaceMark, type PlacesView } from './regions'
import type { InstrumentUnit } from './view'

/** The one file that knows how the backend speaks of the regions of a country: `/places`, and `/study?place=`. An answer of another shape is refused whole. */

const levelIn = oneOf<PlaceLevel>('nuts2', 'nuts3'), yearIn = (value: unknown, where: string) => periodOf(day(value, where), 'year', where)
/** A mark that is not known here is still said. */
const marksIn = each((value, where): PlaceMark => { const mark = words(value, where); return Object.hasOwn(MARKS, mark) ? mark as PlaceMark : 'other' })

function unitIn(value: unknown, where: string, figure: PlaceFigure): InstrumentUnit {
  const sent = object(value, where), { sent: kind } = placeFigure(figure)
  oneOf(kind)(sent.kind, `${where}.kind`)
  if (kind === 'count') return { kind }
  if (kind === 'percent') return { kind, decimals: 1 }
  if (kind === 'per_thousand') return { kind: 'index', decimals: 1 }
  oneOf('person')(sent.per, `${where}.per`)
  return { kind, currency: words(sent.currency, `${where}.currency`), decimals: 0 }
}
const basisIn = (value: unknown, figure: PlaceFigure) => { const { basis } = placeFigure(figure); if (basis) oneOf(basis)(value, 'basis') }

/** `NOT_YET` for a country without regions here. Null where it has them and no measure of them. */
export function readPlaces(payload: unknown, id: string): Known<PlacesView> {
  const { raw } = headOf(payload, id, 'country'), missing = maybe(oneOf('no_places', 'no_source', 'few_places'))(raw.missing, 'missing')
  if (missing === 'no_places' || missing === 'no_source') return missing === 'no_places' ? NOT_YET : null
  const figure = words(raw.figure, 'figure')
  if (!isPlaceFigure(figure)) return refuse('figure')
  oneOf('year')(raw.every, 'every')
  basisIn(raw.basis, figure)
  const seen = new Set<string>(), places = each((item, where): Place => {
    const one = object(item, where), own = words(one.id, `${where}.id`), parent = orNull(object)(one.parent, `${where}.parent`), value = orNull(number)(one.value, `${where}.value`), last = maybe(yearIn)(one.lastYear, `${where}.lastYear`)
    if (seen.has(own)) refuse(`${where}.id`)
    seen.add(own)
    if (value === null) oneOf('not_this_year', 'no_source')(one.missing, `${where}.missing`)
    return { id: own, name: words(one.name, `${where}.name`), parent: parent && words(parent.id, `${where}.parent.id`), value, marks: marksIn(one.marks, `${where}.marks`), ...(value === null && last ? { last } : {}) }
  })(raw.places, 'places')
  // Without a year that most of them have there is no figure at all, and each still has its line.
  if (!places.length || places.some(({ value }) => value !== null) === (missing === 'few_places')) refuse('places')
  return {
    // A measure that is new in the backend waits for its words here.
    figure, figures: each((item, where) => words(object(item, where).key, `${where}.key`))(raw.figures, 'figures').filter(isPlaceFigure),
    level: levelIn(raw.level, 'level'), unit: unitIn(raw.unit, 'unit', figure), period: missing ? null : yearIn(raw.date, 'date'), places, sources: sourcesIn(raw.sources, { [figure]: placeFigure(figure).label.toLowerCase() }),
  }
}

const WHOLE = 'country'
/** A year is not published, or was taken out because the regions did not agree with their country: the answer does not say which. */
const LEFT_OUT = 'No figures'
export function readPlaceLine(payload: unknown, id: string, place: string, figure: PlaceFigure): PlaceLine {
  const came = lineIn(payload, id, figure, 'year'), raw = came?.raw ?? headOf(payload, id, 'country').raw, own = object(raw.place, 'place'), name = words(own.name, 'place.name')
  if (own.id !== place) refuse('place.id')
  if (!came) return { figure, id: place, name, unit: null, points: [], gaps: [], whole: null, marks: [], redrawn: null, sources: [] }
  basisIn(raw.basis, figure)
  const lines = each((item, where) => lineOf(item, where, 'year'))(raw.series, 'series'), [mine] = lines, whole = lines.find(({ key }) => key === WHOLE)
  if (mine?.key !== place) refuse('series')
  const since = maybe(yearIn)(own.inForceSince, 'place.inForceSince'), was = each((item, where) => words(object(item, where).name, `${where}.name`))(own.replaces, 'place.replaces')
  return {
    figure, id: place, name, unit: unitIn(raw.unit, 'unit', figure), points: mine.points, ...(mine.breaks ? { breaks: mine.breaks } : {}), gaps: mine.gaps.map(({ from, to }) => ({ from, to, reason: LEFT_OUT })),
    whole: whole ? { name: came.name, points: whole.points, ...(whole.breaks ? { breaks: whole.breaks } : {}) } : null,
    marks: each((item, where) => { const one = object(item, where); return { date: yearIn(one.date, `${where}.date`), marks: marksIn(one.marks, `${where}.marks`) } })(own.marks, 'place.marks'),
    redrawn: since && was.length && mine.points[0].date < since ? { since, was } : null, sources: sourcesIn(raw.sources, { [figure]: placeFigure(figure).label.toLowerCase(), [WHOLE]: 'the whole country' }),
  }
}
