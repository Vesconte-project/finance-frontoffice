import { formatChartMoney, formatMoney } from '../../../lib/currency'
import { formatFullDay } from '../../../lib/format-date'
import { ANSWER } from './copy'
import { cleanText, type Fact } from './protocol'

/*
 * Tool results number their facts from f1 in every answer. The page numbers them again,
 * once for the whole conversation, keeps each address, and gives the model the same data
 * without addresses.
 */

export type StoredFact = { fact: Fact; url: string | null }

type Row = Record<string, unknown>
// The model gets no addresses, and no numbering but the page's own.
const NOT_FOR_THE_MODEL = new Set(['id', 'url', 'sourceUrl'])
const isRow = (value: unknown): value is Row => typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * The unit of a fact as `factValue` reads it: `USD`, or `USD/shares` for what one share costs or earns.
 * A provider's figure that states no currency keeps none.
 */
function unitOf(row: Row): string {
  const unit = cleanText(row.unit, 40)
  const stated = /currency not (?:known|stated)$/.test(unit) ? '' : unit
  return cleanText(/_close$/.test(String(row.item)) || unit.startsWith('per share') ? `${stated}/shares` : stated, 20)
}

/** `asked` is the company the tool was called for; `addressOf` gives the address the page may open for a source, or null. */
export function numberFacts(result: unknown, asked: unknown, nextId: () => string, addressOf: (url: string) => string | null): { result: unknown; facts: StoredFact[] } {
  const facts: StoredFact[] = []
  const data = isRow(result) && isRow(result.data) ? result.data : {}
  const ticker = cleanText(isRow(data.company) ? data.company.ticker : asked, 32).toUpperCase()

  const keep = (row: Row, kind: Fact['kind'], value: number | null, url: unknown) => {
    const address = typeof url === 'string' ? addressOf(url) : null
    const fact: Fact = {
      id: nextId(),
      kind,
      ticker,
      label: cleanText(kind === 'filing' ? row.form : row.label, 120),
      value,
      unit: unitOf(row),
      period: cleanText(kind === 'filing' ? row.filedOn : row.period, 40),
      periodEnd: cleanText(row.periodEnd, 40),
      source: cleanText(row.source, 40),
      hasSource: address !== null,
      change: /_(?:growth|change|difference)(?:_|$)/.test(String(row.item)),
    }
    facts.push({ fact, url: address })
    return fact.id
  }

  const table = (columns: Row[], rows: Row[]) => rows.map((row) => ({
    item: row.item,
    label: row.label,
    unit: row.unit,
    values: columns.flatMap((column, index) => {
      const value = Array.isArray(row.values) ? row.values[index] : null
      if (typeof value !== 'number') return []
      const addresses = [column.sourceUrl, ...(Array.isArray(column.otherSourceUrls) ? column.otherSourceUrls : [])]
      const source = addresses[Array.isArray(row.sources) ? row.sources[index] : 0]
      const kind = Array.isArray(row.kinds) && row.kinds[index] === 'fact' ? 'fact' : 'calculation'
      return [{ id: keep({ ...row, ...column, label: row.label, source: kind === 'fact' ? 'SEC' : 'Vesconte, from SEC data' }, kind, value, source), period: column.period, value }]
    }),
  }))

  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk)
    if (!isRow(value)) return value
    const rest: Row = Object.fromEntries(Object.entries(value).filter(([key]) => !NOT_FOR_THE_MODEL.has(key)))
    if (typeof value.value === 'number' && typeof value.label === 'string') {
      return { id: keep(value, value.kind === 'fact' ? 'fact' : 'calculation', value.value, value.sourceUrl), ...rest }
    }
    if (typeof value.form === 'string' && typeof value.filedOn === 'string') {
      return { id: keep({ ...value, source: 'SEC' }, 'filing', null, value.url), ...rest }
    }
    const { columns, rows, ...others } = rest
    const isTable = Array.isArray(columns) && Array.isArray(rows)
    return {
      ...Object.fromEntries(Object.entries(isTable ? others : rest).map(([key, entry]) => [key, walk(entry)])),
      ...(isTable ? { rows: table(columns.filter(isRow), rows.filter(isRow)) } : {}),
    }
  }

  return { result: walk(result), facts }
}

/** The value of a fact as the site writes it: `$391B`, `$6.08`, `46.2%`, and a change as `+5.6%`. Without a currency it is the number alone. */
export function factValue(fact: Fact): string {
  if (fact.kind === 'filing') return fact.label
  const { unit } = fact
  const value = fact.value ?? 0
  const plus = fact.change && value > 0 ? '+' : ''
  if (/^[A-Z]{3}$/.test(unit)) return `${plus}${formatChartMoney(value, unit)}`
  const amount = Math.abs(value)
  const sign = value < 0 ? '−' : plus
  if (unit.endsWith('/shares')) return `${sign}${formatMoney(amount, unit.slice(0, -'/shares'.length))}`
  if (unit === 'fraction') return `${sign}${(amount * 100).toFixed(1)}%`
  return `${sign}${new Intl.NumberFormat('en-US', { notation: 'compact', maximumSignificantDigits: 3 }).format(amount)} ${unit}`.trimEnd()
}

/** What a fact is, and of when: a period may name days, as a price does. */
export function factName(fact: Fact): { label: string; period: string } {
  return fact.kind === 'filing'
    ? { label: ANSWER.filing, period: formatFullDay(fact.period) ?? '' }
    : { label: fact.label, period: (fact.period || fact.periodEnd).replace(/\d{4}-\d\d-\d\d/g, (day) => formatFullDay(day) ?? day) }
}
