import 'server-only'
import { day, each, maybe, number, object, oneOf, periodOf, refuse, sourcesIn, words } from './contract'
import { countryFigure, lineFigure, type ByCountry, type CountryFigure, type CountryLine, type LineFigure } from './country-figures'
import { drawnOf, lineIn, lineOf } from './country-line-reader'
import type { InstrumentUnit } from './view'

/** The one file that knows how the backend speaks of the figures of `COUNTRY_FIGURES`. What each is of, and how it comes, is there: an answer that says another thing is refused whole. */

/** The unit that was sent, as the figure is written. The money is the source's. */
function unitIn(value: unknown, where: string, figure: CountryFigure): InstrumentUnit {
  const { unit } = countryFigure(figure), sent = object(value, where)
  oneOf(unit.kind)(sent.kind, `${where}.kind`)
  if (unit.kind !== 'money') return { ...unit }
  oneOf(unit.per)(sent.per, `${where}.per`)
  return { kind: 'money', currency: words(sent.currency, `${where}.currency`), decimals: unit.decimals }
}
const basisIn = (value: unknown, where: string, figure: CountryFigure) => { const { basis } = countryFigure(figure); if (basis) oneOf(basis)(value, where) }

/** A figure over time. The second line stands only where the backend sends it: nothing takes its place. */
export function readCountryLine(figure: LineFigure, payload: unknown, id: string): CountryLine | null {
  const { every, label, beside } = lineFigure(figure), came = lineIn(payload, id, figure, every)
  if (!came) return null
  const { raw, name } = came, lines = each((item, where) => lineOf(item, where, every))(raw.series, 'series'), [own] = lines
  basisIn(raw.basis, 'basis', figure)
  if (own?.key !== id) refuse('series')
  const other = lines.find(({ key }) => key === beside.key)
  return {
    // Beside the EU the country has its name. Beside a part of itself it is the whole.
    series: [drawnOf(own, beside.key === 'eu_average' ? name : label), ...(other ? [drawnOf(other, beside.label)] : [])], unit: unitIn(raw.unit, 'unit', figure),
    gaps: [...own.gaps, ...(other?.gaps ?? [])], sources: sourcesIn(raw.sources, { [figure]: label.toLowerCase(), [beside.key]: beside.label }),
  }
}

/** All of them in one period: beside each other's newest ones, a country that is ahead would be of another time. Null where no country has a figure, or no period is shared: then nothing can be compared. */
export function readByCountry(figure: CountryFigure, payload: unknown): ByCountry | null {
  const { every, label, signed } = countryFigure(figure), raw = object(payload, 'answer'), sent = each(object)(raw.rows, 'rows')
  if (!sent.length) return null
  const names = new Map(each((item, where) => { const one = object(item, where); return [words(one.id, `${where}.id`), words(one.name, `${where}.name`)] as const })(raw.instruments, 'instruments')), newest = maybe(day)(raw.newestOfAll, 'newestOfAll')
  if (!newest) return null
  const read = sent.map((row, index) => {
    const where = `rows[${index}]`, id = words(row.instrument, `${where}.instrument`)
    oneOf(figure)(row.figure, `${where}.figure`)
    oneOf(every)(row.every, `${where}.every`)
    basisIn(row.basis, `${where}.basis`, figure)
    const value = maybe((item, at) => { const own = object(item, at); return own.date === newest ? number(own.value, `${at}.value`) : refuse(`${at}.date`) })(row.atNewestOfAll, `${where}.atNewestOfAll`)
    return { id, name: names.get(id) ?? refuse(where), value, unit: unitIn(row.unit, `${where}.unit`, figure) }
  }), [{ unit }] = read
  if (read.some((row) => JSON.stringify(row.unit) !== JSON.stringify(unit))) refuse('rows.unit')
  const rows = read.flatMap(({ id, name, value }) => (value === null ? [] : [{ id, name, value }])).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, 'en'))
  return { period: periodOf(newest, every, 'newestOfAll'), unit, rows, without: read.flatMap(({ name, value }) => (value === null ? [name] : [])).sort((a, b) => a.localeCompare(b, 'en')), sources: sourcesIn(raw.sources, { [figure]: signed ? 'changes' : label.toLowerCase() }) }
}
