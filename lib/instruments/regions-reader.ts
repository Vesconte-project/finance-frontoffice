import 'server-only'
import { day, each, headOf, maybe, number, object, oneOf, orNull, periodOf, refuse, sourcesIn, words } from './contract'
import { NOT_YET, type Known } from './country-figures'
import { lineIn, lineOf } from './country-line-reader'
import { isPlaceFigure, LEFT_OUT, MARKS, placeFigure, type EmptyYear, type Place, type PlaceFigure, type PlaceLevel, type PlaceLine, type PlaceMark, type PlacesView } from './regions'
import type { InstrumentUnit, SeriesGap } from './view'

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

/** The figures of a line come with six digits and those of the map with all: both are written with six. */
function rounded(value: number, { kind }: InstrumentUnit): number {
  if (kind !== 'count' || value < 1_000_000) return value
  // Half way goes to the even one, as the backend rounds.
  const step = 10 ** (String(Math.trunc(value)).length - 6), at = Math.floor(value / step), over = value / step - at
  return (over > 0.5 || (over === 0.5 && at % 2 === 1) ? at + 1 : at) * step
}
const WHOLE = 'country'
const creditedIn = (raw: { sources?: unknown }, figure: PlaceFigure) => sourcesIn(raw.sources, { [figure]: placeFigure(figure).label.toLowerCase(), [WHOLE]: 'the whole country' })
/** The years that no region has, each with why. */
const emptyIn = each((item, where): EmptyYear => { const one = object(item, where); return { date: yearIn(one.date, `${where}.date`), reason: orNull(oneOf('places_do_not_add_up', 'not_compared'))(one.reason, `${where}.reason`) ?? 'not_published' } })
const figuresIn = (value: unknown) => each((item, where) => words(object(item, where).key, `${where}.key`))(value, 'figures').filter(isPlaceFigure)

/** What the block can open on: the first measure or, where that one has no words here or no figures, null and the ones to try after it. */
export function readOpening(payload: unknown, id: string): { view: Known<PlacesView>; next: PlaceFigure[] } {
  const { raw } = headOf(payload, id, 'country'), next = figuresIn(raw.figures).filter((key) => key !== raw.figure), known = raw.missing === 'no_places' || isPlaceFigure(words(raw.figure, 'figure'))
  const view = known ? readPlaces(payload, id) : next.length ? null : NOT_YET
  return { view, next: view === null ? next : [] }
}

/** `NOT_YET` for a country without regions here. Null where it has them and no measure of them. */
export function readPlaces(payload: unknown, id: string): Known<PlacesView> {
  const { raw, name } = headOf(payload, id, 'country'), missing = maybe(oneOf('no_places', 'no_source', 'few_places'))(raw.missing, 'missing')
  if (missing === 'no_places' || missing === 'no_source') return missing === 'no_places' ? NOT_YET : null
  const figure = words(raw.figure, 'figure')
  if (!isPlaceFigure(figure)) return refuse('figure')
  oneOf('year')(raw.every, 'every')
  basisIn(raw.basis, figure)
  const unit = unitIn(raw.unit, 'unit', figure), whole = orNull(object)(raw.whole, 'whole')
  const seen = new Set<string>(), places = each((item, where): Place => {
    const one = object(item, where), own = words(one.id, `${where}.id`), parent = orNull(object)(one.parent, `${where}.parent`), value = orNull(number)(one.value, `${where}.value`), last = maybe(yearIn)(one.lastYear, `${where}.lastYear`)
    if (seen.has(own)) refuse(`${where}.id`)
    seen.add(own)
    if (value === null) oneOf('not_this_year', 'no_source')(one.missing, `${where}.missing`)
    return { id: own, name: words(one.name, `${where}.name`), parent: parent && words(parent.id, `${where}.parent.id`), value: value === null ? null : rounded(value, unit), marks: marksIn(one.marks, `${where}.marks`), ...(value === null && last ? { last } : {}) }
  })(raw.places, 'places')
  // Without a year that most of them have there is no figure at all, and each still has its line.
  if (!places.length || places.some(({ value }) => value !== null) === (missing === 'few_places')) refuse('places')
  return {
    // A measure that is new in the backend waits for its words here.
    figure, figures: figuresIn(raw.figures),
    level: levelIn(raw.level, 'level'), unit, period: missing ? null : yearIn(raw.date, 'date'), places,
    whole: whole && { name, value: rounded(number(whole.value, 'whole.value'), unit), marks: marksIn(whole.marks, 'whole.marks') }, empty: emptyIn(raw.emptyYears, 'emptyYears'), sources: creditedIn(raw, figure),
  }
}

/** A hole can have several years, each with its own reason: one gap for each stretch of one reason. */
function gapsBy(holes: readonly SeriesGap[], empty: readonly EmptyYear[]): SeriesGap[] {
  const gaps: SeriesGap[] = []
  for (const { from, to } of holes) for (let year = Number(from), first = true; year <= Number(to); year += 1, first = false) {
    const date = String(year), reason = LEFT_OUT[empty.find((one) => one.date === date)?.reason ?? 'not_known'], before = gaps.at(-1)
    if (!first && before?.reason === reason) before.to = date
    else gaps.push({ from: date, to: date, series: 'own', reason })
  }
  return gaps
}

export function readPlaceLine(payload: unknown, id: string, place: string, figure: PlaceFigure): PlaceLine {
  const came = lineIn(payload, id, figure, 'year'), raw = came?.raw ?? headOf(payload, id, 'country').raw, own = object(raw.place, 'place'), name = words(own.name, 'place.name')
  if (own.id !== place) refuse('place.id')
  if (!came) return { figure, id: place, name, unit: null, points: [], gaps: [], whole: null, marks: [], redrawn: null, sources: [] }
  basisIn(raw.basis, figure)
  const lines = each((item, where) => lineOf(item, where, 'year'))(raw.series, 'series'), [mine] = lines, whole = lines.find(({ key }) => key === WHOLE)
  if (mine?.key !== place) refuse('series')
  const unit = unitIn(raw.unit, 'unit', figure), drawn = (points: PlaceLine['points']) => points.map((point) => ({ ...point, value: rounded(point.value, unit) }))
  const since = maybe(yearIn)(own.inForceSince, 'place.inForceSince'), was = each((item, where) => words(object(item, where).name, `${where}.name`))(own.replaces, 'place.replaces')
  return {
    figure, id: place, name, unit, points: drawn(mine.points), ...(mine.breaks ? { breaks: mine.breaks } : {}), gaps: [...gapsBy(mine.gaps, emptyIn(own.emptyYears, 'place.emptyYears')), ...(whole?.gaps ?? []).map(({ from, to }) => ({ from, to, series: 'whole', reason: LEFT_OUT.not_known }))],
    whole: whole ? { name: came.name, points: drawn(whole.points), ...(whole.breaks ? { breaks: whole.breaks } : {}) } : null,
    marks: each((item, where) => { const one = object(item, where); return { date: yearIn(one.date, `${where}.date`), marks: marksIn(one.marks, `${where}.marks`) } })(own.marks, 'place.marks'),
    redrawn: since && was.length && mine.points[0].date < since ? { since, was } : null, sources: creditedIn(raw, figure),
  }
}
