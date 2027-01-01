import { INSTRUMENT_KINDS } from '../instruments/kinds'
import { asOf, PlatformError, type createPlatformClient } from '../platform-client'
import { MAX_TOOL_ANSWER, TOOL_NAMES, type ToolName } from './tool-names'
import { UNSEEN } from './unseen'

/*
 * The backend's AI tools and AI connections, read through the platform client.
 * Every answer is read key by key; one that does not fit its shape is `invalid_response`.
 * A key this site does not know is dropped, so that the backend can add one first.
 */

type PlatformRequest = ReturnType<typeof createPlatformClient>
type Parser<T> = (value: unknown) => T
type Parsed<P> = P extends Parser<infer T> ? T : never

export { TOOL_NAMES, type ToolName }

const BACKEND_CODES = ['ai_access_unavailable', 'unknown_tool', 'invalid_arguments', 'insufficient_scope', 'connection_blocked',
  'connection_expired', 'connection_not_found', 'client_not_accepted', 'token_outdated', 'too_many_connections',
  'account_not_ready', 'account_unavailable', 'company_not_found', 'budget_exceeded', 'busy', 'data_unavailable', 'internal_error'] as const
export type ToolErrorCode = (typeof BACKEND_CODES)[number] | 'signed_out' | 'invalid_response'

export class ToolsError extends Error {
  /** The server's time of the answer, when it had one (see `change`). */
  declare readonly answeredAt?: number
  /** The status of the answer, when one came or a gateway gave it. */
  declare readonly status?: number
  /** `retryAfter` is in seconds. Only a refusal the backend itself sent has a `reference`. */
  constructor(readonly code: ToolErrorCode, readonly retryAfter: number | null = null, readonly reference: string | null = null, answeredAt: number | null = null, status?: number) {
    super(code)
    if (answeredAt !== null) this.answeredAt = answeredAt
    if (status !== undefined) this.status = status
  }
}

/* ---------- Closed parsers ---------- */

function refuse(): never { throw new ToolsError('invalid_response') }

const UNSAFE = new RegExp(String.raw`[\p{Cc}${UNSEEN}<>]`, 'u')
const text = (max: number): Parser<string> => (value) =>
  typeof value === 'string' && value.length > 0 && value.length <= max && !UNSAFE.test(value) ? value : refuse()
const match = (pattern: RegExp): Parser<string> => (value) => typeof value === 'string' && pattern.test(value) ? value : refuse()
const oneOf = <const T extends string>(...values: readonly T[]): Parser<T> => (value) => values.includes(value as T) ? value as T : refuse()
/** The backend leaves a missing value out of an object and sends null in a list; both read as null. */
const nullable = <T>(parse: Parser<T>): Parser<T | null> => (value) => value === null || value === undefined ? null : parse(value)
const optional = <T>(parse: Parser<T>): Parser<T | undefined> => (value) => value === undefined ? undefined : parse(value)
const list = <T>(parse: Parser<T>, max: number): Parser<T[]> => (value) =>
  Array.isArray(value) && value.length <= max ? value.map((item) => parse(item)) : refuse()
const flag: Parser<boolean> = (value) => typeof value === 'boolean' ? value : refuse()
const figure: Parser<number> = (value) => typeof value === 'number' && Number.isFinite(value) ? value : refuse()

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : refuse()
}

function object<S extends Record<string, Parser<unknown>>>(shape: S): Parser<{ [K in keyof S]: Parsed<S[K]> }> {
  return (value) => {
    const source = record(value)
    const entries = Object.entries(shape).map(([key, parse]) => [key, parse(source[key])] as const)
    return Object.fromEntries(entries.filter(([, parsed]) => parsed !== undefined)) as { [K in keyof S]: Parsed<S[K]> }
  }
}

const day: Parser<string> = (value) => {
  const date = match(/^\d{4}-\d{2}-\d{2}$/)(value)
  const parsed = new Date(`${date}T00:00:00Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().startsWith(date) ? date : refuse()
}
const moment: Parser<string> = (value) => {
  const instant = match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/)(value)
  return Number.isFinite(Date.parse(instant)) ? instant : refuse()
}

const recorded: Parser<string> = (value) => typeof value === 'string' && value.length === 10 ? day(value) : moment(value)

const SITE_ORIGINS = ['https://vesconte.com', 'https://www.vesconte.com']

const LISTING_PATH = new RegExp(`^(?:${INSTRUMENT_KINDS.company.basePath}|${INSTRUMENT_KINDS.fund.basePath})/(?:[A-Za-z0-9._=-]|%5E|%3D){1,32}(?:/[a-z-]{1,40})?(?:#[a-z0-9-]{1,60})?$`)

/** The path a Vesconte link to a company or a fund opens inside the site, or null for any other address. */
export function vesconteLinkPath(value: string): string | null {
  const origin = SITE_ORIGINS.find((candidate) => value.startsWith(`${candidate}/`))
  const path = origin ? value.slice(origin.length) : ''
  return LISTING_PATH.test(path) && !path.includes('..') ? path : null
}
const vesconteUrl: Parser<string> = (value) => typeof value === 'string' && vesconteLinkPath(value) ? value : refuse()
const sourceUrl: Parser<string> = (value) =>
  typeof value === 'string' && (/^https:\/\/www\.sec\.gov\/[A-Za-z0-9._~/?=&%-]{1,300}$/.test(value) || vesconteLinkPath(value)) ? value : refuse()

const symbol = match(/^[A-Z0-9][A-Z0-9.^=_-]{0,31}$/)
const slug = match(/^[a-z][a-z0-9_]{0,63}$/)
const itemId = match(/^[a-z]{1,3}\d{1,4}$/)
const destination = match(/^[a-z][a-z0-9-]{0,40}\.[a-z][a-z0-9-]{0,40}$/)
const reference = match(/^[A-Za-z0-9_-]{4,64}$/)
const period = text(24)
const kind = oneOf('fact', 'calculation')

const company = object({ ticker: symbol, name: text(200), url: vesconteUrl })
const fact = object({
  id: itemId, label: text(120), item: slug, value: figure, unit: text(24), period, periodEnd: day, knownAt: recorded,
  kind, note: optional(text(300)), source: oneOf('SEC', 'Vesconte, from SEC data'), sourceUrl, destination,
})
const calculation: Parser<Parsed<typeof fact>> = (value) => {
  const parsed = fact(value)
  return parsed.kind === 'calculation' ? parsed : refuse()
}
/** A number of a data provider, or one worked out from its numbers. No filing holds it, so its period says the day and its source is a page of this site. */
const providerFigure = object({
  id: itemId, label: text(120), item: slug, value: figure, unit: text(40), period, kind,
  source: oneOf('Data provider', 'Vesconte, from provider data'), sourceUrl: vesconteUrl, destination,
})
const filing = object({ id: itemId, form: text(32), filedOn: nullable(day), periodEnd: nullable(day), url: sourceUrl })

const brief = object({
  company, latestAnnual: list(fact, 40), latestQuarter: list(fact, 40), changes: list(calculation, 40), filings: list(filing, 5),
  onPage: list(object({ destination, label: text(120), url: vesconteUrl }), 60),
})
const table = object({
  company, statement: oneOf('income_statement', 'balance_sheet', 'cash_flow'), period: oneOf('annual', 'quarterly'),
  currency: nullable(match(/^[A-Z]{3}$/)),
  columns: list(object({ period, periodEnd: day, knownAt: recorded, sourceUrl, otherSourceUrls: optional(list(sourceUrl, 18)) }), 8),
  rows: list(object({
    id: itemId, item: slug, label: text(120), unit: text(24), values: list(nullable(figure), 8), kinds: list(nullable(kind), 8),
    sources: optional(list(nullable(figure), 8)), note: optional(text(500)),
  }), 80),
})
/**
 * One value and one kind per column, and a kind exactly where there is a value. `sources` says the same way
 * where each value came from: 0 is its column's `sourceUrl`, n the nth of that column's `otherSourceUrls`.
 */
const financials: Parser<Parsed<typeof table>> = (value) => {
  const parsed = table(value)
  const width = parsed.columns.length
  const aligned = parsed.rows.every(({ values, kinds, sources }) =>
    values.length === width && kinds.length === width && (!sources || sources.length === width)
    && parsed.columns.every(({ sourceUrl, otherSourceUrls = [] }, index) => {
      const missing = values[index] === null
      const from = sources?.[index]
      return missing === (kinds[index] === null)
        && (!sources || (missing ? from === null : [sourceUrl, ...otherSourceUrls][from ?? -1] !== undefined))
    }))
  return aligned ? parsed : refuse()
}

const line = object({ days: list(day, 100), closes: list(figure, 100) })
/** One close for each day. */
const closes: Parser<Parsed<typeof line>> = (value) => {
  const parsed = line(value)
  return parsed.days.length === parsed.closes.length ? parsed : refuse()
}

/* ---------- A prepared Model Lab test ---------- */

const LAB_LINK_MAX = 4_096
const LAB_LINK = /^https:\/\/vesconte\.com\/lab\/new#(v=1&r=[0-9a-f]{8}(?:&(?:[a-z_]{1,40}|set\.[a-z_]{1,40}|model\.[a-z]{1,16}\.[A-Za-z0-9_]{1,40})=(?:[A-Za-z0-9_.~,-]|%[0-9A-F]{2})+)+&c=[0-9a-f]{6})$/

/**
 * The link of a prepared test: what follows its `#`, which the composer opens, and the stocks it names.
 * Null for any other address, or a link that names a field twice.
 */
export function labLink(value: string): { link: string; stocks: string[] } | null {
  const link = value.length <= LAB_LINK_MAX ? LAB_LINK.exec(value)?.[1] : undefined
  if (!link) return null
  const pairs = link.split('&').map((pair) => pair.split('=') as [string, string])
  const fields = new Map(pairs)
  try {
    const stocks = (fields.get('stocks') ?? '').split(',').map(decodeURIComponent)
    return fields.size === pairs.length && stocks.every((stock) => /^[A-Z0-9.^=_-]{1,32}$/.test(stock)) ? { link, stocks } : null
  } catch { return null }
}
const labUrl: Parser<string> = (value) => typeof value === 'string' && labLink(value) ? value : refuse()

const whole = (min: number, max: number): Parser<number> => (value) => Number.isInteger(value) && (value as number) >= min && (value as number) <= max ? value as number : refuse()
const setting = match(/^[a-z_]{1,40}(?:\.[A-Za-z0-9_]{1,40})?$/)
const labValue: Parser<string | number> = (value) => typeof value === 'number' ? figure(value) : text(80)(value)

const prepared = object({
  status: oneOf('ready', 'needs_changes'),
  url: nullable(labUrl),
  test: nullable(object({
    tests: text(800), trades: text(800), time: text(500), count: whole(1, 1000),
    uses: list(object({ setting, text: text(300), from: oneOf('you', 'default') }), 80),
    learns: text(400), chosen_today: text(300), not_checked: list(text(300), 10),
  })),
  price: nullable(object({ coins: figure, provisional: (value) => value === true || refuse() })),
  to_run: optional(text(200)),
  problems: list(object({
    level: oneOf('block', 'warn'), at: text(80),
    reason: oneOf('out_of_range', 'not_an_option', 'unknown_setting', 'whole_number', 'too_many_values', 'missing', 'needs_other_choice', 'unknown_symbol',
      'too_many_tests', 'duplicate_variants', 'not_available', 'needs_data', 'invalid', 'adjusted'),
    message: text(1000), min: optional(figure), max: optional(figure), example: optional(labValue),
  }), 40),
  more_problems: whole(0, 10_000),
})
/** A test that is ready has its link and its summary; one that needs changes has neither, nor a price. */
const preparedTest: Parser<Parsed<typeof prepared>> = (value) => {
  const parsed = prepared(value)
  const { status, url, test, price } = parsed
  return (status === 'ready' ? url && test && !(price && price.coins < 0) : !url && !test && !price) ? parsed : refuse()
}

const vocabulary = object({
  topic: oneOf('job', 'stocks', 'target', 'features', 'model', 'model_settings', 'rules', 'review'), about: text(400),
  settings: list(object({
    name: setting, label: text(120), meaning: optional(text(600)), unit: optional(text(24)),
    min: optional(figure), max: optional(figure), step: optional(figure), whole_number: optional(flag),
    default: optional((value: unknown) => Array.isArray(value) ? list(labValue, 20)(value) : labValue(value)),
    options: optional(list(object({ id: text(40), label: optional(text(120)) }), 60)),
    closed: optional(list(object({ id: text(40), reason: text(400) }), 60)), only_when: optional(text(400)),
  }), 60),
  jobs: optional(list(object({ name: text(120), question: text(200), closed: optional(text(400)) }), 40)),
  limits: optional(list(text(500), 60)),
})

const DATA = {
  search_companies: object({ companies: list(company, 10) }),
  company_brief: brief,
  company_financials: financials,
  company_filings: object({ filings: list(filing, 20) }),
  company_prices: object({ company, figures: list(providerFigure, 8), line: list(closes, 1) }),
  company_estimates: object({ company, next: list(providerFigure, 4), past: list(providerFigure, 32) }),
  prepare_lab_test: preparedTest,
  lab_vocabulary: vocabulary,
} satisfies Record<ToolName, Parser<unknown>>

export type Company = Parsed<typeof company>
export type Fact = Parsed<typeof fact>
export type Filing = Parsed<typeof filing>
export type FinancialTable = Parsed<typeof financials>
export type ToolData = { [T in ToolName]: Parsed<(typeof DATA)[T]> }

export type ToolArguments = {
  search_companies: { query: string }
  company_brief: { ticker: string }
  company_financials: { ticker: string; statement: FinancialTable['statement']; period: FinancialTable['period']; periods?: number }
  company_filings: { ticker: string; form?: string; limit?: number }
  company_prices: { ticker: string; window?: '1m' | '3m' | '1y' | '5y' }
  company_estimates: { ticker: string }
  /** What the reader's AI wrote, by the tool's own schema: the backend reads every field and says what to change. */
  prepare_lab_test: Record<string, unknown>
  lab_vocabulary: Record<string, unknown>
}

const envelope = object({
  tool: oneOf(...TOOL_NAMES), reference, asOf: day, data: record,
  withheld: list(object({ topic: slug, destination, url: vesconteUrl }), 10),
  notice: text(300), truncated: flag, omitted: list(text(80), 40),
})
export type ToolResult<T extends ToolName = ToolName> = Omit<Parsed<typeof envelope>, 'tool' | 'data'> & { tool: T; data: ToolData[T] }

export function parseToolResult<T extends ToolName>(tool: T, value: unknown): ToolResult<T> {
  const parsed = envelope(value)
  if (parsed.tool !== tool) refuse()
  const data = DATA[tool](parsed.data) as ToolData[T]
  const ids = Object.values(data).flatMap((part) => Array.isArray(part) ? part.flatMap((item) => typeof item === 'object' && 'id' in item ? [item.id] : []) : [])
  if (new Set(ids).size !== ids.length) refuse()
  return { ...parsed, tool, data }
}

/** A tool's argument schema, handed on as it is: a closed object, small enough to read. */
const inputSchema: Parser<Record<string, unknown>> = (value) => {
  const schema = record(value)
  record(schema.properties)
  return schema.type === 'object' && schema.additionalProperties === false && JSON.stringify(schema).length <= 4096 ? schema : refuse()
}
const toolList = object({
  version: text(40),
  tools: list(object({ name: slug, title: text(80), description: text(1000), inputSchema }), 32),
})
export type AssistantTool = Omit<Parsed<typeof toolList>['tools'][number], 'name'> & { name: ToolName }
export type ToolList = { version: string; tools: AssistantTool[] }

/** A well-formed tool this site has no parser for is left out, never offered. */
export function parseToolList(value: unknown): ToolList {
  const parsed = toolList(value)
  if (new Set(parsed.tools.map((tool) => tool.name)).size !== parsed.tools.length) refuse()
  return { ...parsed, tools: parsed.tools.filter((tool): tool is AssistantTool => TOOL_NAMES.includes(tool.name as ToolName)) }
}

const connections = object({
  connections: list(object({
    id: match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/),
    clientHost: match(/^(?=.{1,253}$)[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63})+$/),
    scopes: list(match(/^[a-z][a-z0-9_:.-]{0,63}$/), 20),
    status: oneOf('active', 'blocked', 'expired'),
    firstSeenAt: moment, lastUsedAt: moment,
    blockedBy: nullable(oneOf('user')),
  }), 200),
})
export type AiConnection = Parsed<typeof connections>['connections'][number]

export function parseConnections(value: unknown): AiConnection[] {
  return connections(value).connections
}

const refusal = object({ code: oneOf(...BACKEND_CODES), message: optional(text(300)), retryAfter: optional(nullable(figure)), reference })

/** The backend's refusal without its message (the site has its own words), or null when it is not one. */
export function parseToolRefusal(value: unknown): { code: (typeof BACKEND_CODES)[number]; retryAfter: number | null; reference: string } | null {
  try {
    const { code, retryAfter, reference } = refusal(value)
    return { code, retryAfter: retryAfter && retryAfter > 0 ? Math.min(Math.ceil(retryAfter), 604_800) : null, reference }
  } catch { return null }
}

/** What an answer without a code of its own means. A door closed to this account has none: 404. */
const STATUS_CODES: Record<number, ToolErrorCode> = { 401: 'signed_out', 404: 'ai_access_unavailable', 422: 'invalid_arguments', 429: 'budget_exceeded', 503: 'ai_access_unavailable' }

function toolsError(error: unknown): ToolsError {
  if (error instanceof ToolsError) return error
  if (!(error instanceof PlatformError)) return new ToolsError('internal_error')
  const known = parseToolRefusal(error.detail)
  return new ToolsError(known?.code ?? STATUS_CODES[error.status] ?? 'internal_error', known?.retryAfter ?? error.retryAfter, known?.reference ?? null, error.asOf, error.status)
}

/** Of the lists of tools and of connections. */
const MAX_LIST = 65_536

/** Tools and connections for one session. Every failure is a `ToolsError`. */
export function createToolsClient(request: PlatformRequest) {
  async function read<T>(parse: (value: unknown, headers: Headers) => T, max: number, ...call: Parameters<PlatformRequest>): Promise<T> {
    try {
      const response = await request(...call)
      const body = await response.text()
      if (body.length > max) refuse()
      let value: unknown
      try { value = JSON.parse(body) } catch { refuse() }
      return parse(value, response.headers)
    } catch (error) { throw toolsError(error) }
  }
  /** Gives the server's time of the answer, which orders it among the lists read; null when the answer has none. */
  async function change(id: string, action: 'block' | 'allow'): Promise<number | null> {
    try { return asOf((await request(`/ai/connections/${id}/${action}`, { method: 'POST' })).headers) } catch (error) { throw toolsError(error) }
  }
  return {
    list: () => read(parseToolList, MAX_LIST, '/ai/tools'),
    run: <T extends ToolName>(tool: T, input: ToolArguments[T]): Promise<ToolResult<T>> =>
      read((value) => parseToolResult(tool, value), MAX_TOOL_ANSWER, `/ai/tools/${tool}`, { method: 'POST', body: input }),
    connections: () => read(parseConnections, MAX_LIST, '/ai/connections'),
    /** The same from the browser, with the server's time when the reading began. */
    connectionsRead: () => read((value, headers) => ({ ok: true as const, readAt: asOf(headers) ?? refuse(), connections: parseConnections(value) }), MAX_LIST, '/ai/connections'),
    block: (id: string) => change(id, 'block'),
    allow: (id: string) => change(id, 'allow'),
  }
}
export type ToolsClient = ReturnType<typeof createToolsClient>
