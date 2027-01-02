import { COUNTED } from '../../../lib/assistant/counted'
import type { TestCard } from '../../../lib/assistant/lab-test'
import { MAX_TOOL_ANSWER } from '../../../lib/assistant/tool-names'
import { UNSEEN } from '../../../lib/assistant/unseen'
import type { Schema } from './schema'

/*
 * The messages between the page and the chat frame, and their only readers.
 * The frame says it is ready, with the versions of these messages it knows; the page posts one
 * `port` message to the frame it created, with the version it speaks; everything else travels
 * over that port. A message with an unknown type, a missing or extra field, or a value
 * out of bounds is null, on both sides.
 *
 * The frame is published before the site, and pages stay open across both. So a change to a message
 * is a new VERSION, and the frame goes on taking the one before it (FRAME_VERSIONS).
 */

/** The version this site's pages speak. */
export const VERSION = 1
/** The versions the frame knows. */
export const FRAME_VERSIONS: readonly number[] = [1]
export const CONNECT_PATH = '/assistant-connect'
export const CONNECT_CHANNEL = 'vesconte-assistant-connect'

export const MAX_STEPS = 6
export const MAX_CALLS = 6
export const MAX_MOVES = 1
export const MAX_QUESTION = 1000
export const FRAME_HEIGHT = { min: 48, max: 4000 } as const
/** What a login suggests at OpenRouter for its key: the most it can spend in all, and how long it lasts. The reader is told both, and may change them there. */
export const LOGIN_KEY = { dollars: 5, days: 30 } as const

export type Theme = 'light' | 'dark'
/** What the frame shows: the way to connect, the conversation, or the model, the daily limit and the key. */
export type View = 'connect' | 'talk' | 'settings'
/** What the conversation knows of the page, as its description says it (`../pages`). */
export type ChatContext = {
  /** The kind of page and, after a colon, which one: another subject starts another conversation. */
  subject: string
  /** What its sentences call it, as in "about the company on screen". */
  noun: string
  name: string
  /** The name a figure of it would carry, such as a ticker. */
  short: string
  /** What the reader's AI is told of it. */
  about: { label: string; value: string }[]
}
export type ChatTool = { name: string; description: string; inputSchema: Schema }
export type ChatDestination = { id: string; label: string }
type Scalar = string | number | boolean
type Listed = Scalar | Scalar[]
export type ToolArguments = Record<string, Listed | Record<string, Listed>>
export type MoveStatus = 'done' | 'already_visible' | 'empty' | 'not_on_this_page' | 'timeout' | 'cancelled'
/** How a question ended. `again`: without an answer, and the frame offers to ask it again. */
export type Outcome = 'answered' | 'stopped' | 'failed' | 'again'
/** Who ended a question early; for `page`, the page says why itself. */
export type StopReason = 'reader' | 'time' | 'subject' | 'page'
/** What came of the page's box: it opened, it did not, or its key has ended. */
export type BoxOutcome = 'opened' | 'stuck' | 'ended'
/** What the frame needs to draw a fact. The page keeps its address. */
export type Fact = {
  id: string
  kind: 'fact' | 'calculation' | 'filing'
  ticker: string
  label: string
  value: number | null
  unit: string
  period: string
  periodEnd: string
  source: string
  hasSource: boolean
  /** A growth or a difference, written with its sign. */
  change: boolean
}

/** A prepared Model Lab test, as its card says it. The page keeps the address it opens. */
export type LabTest = { id: string } & TestCard

/** What the frame knows of the page. `tools` names those open to the reader, once they have connected: what each is, the frame has itself (`tools.json`). */
export type ChatPage = { context: ChatContext; theme: Theme; tools: readonly string[]; destinations: readonly ChatDestination[] }

export type PageMessage =
  | ({ type: 'context'; band: boolean } & ChatPage)
  /** The closed box this browser keeps for the reader, or null when it has none. */
  | { type: 'open'; box: string | null }
  /** The reader disconnected this browser on a page without the conversation. The frame answers with its own `forget`. */
  | { type: 'forget' }
  | { type: 'show'; view: Exclude<View, 'connect'> }
  | { type: 'ask'; question: number; text: string }
  | { type: 'stop'; why: StopReason }
  | { type: 'tool_result'; callId: string; result: unknown; facts: Fact[]; test: LabTest | null; toChange: string | null; counts: string[]; error: string | null }
  | { type: 'moved'; callId: string; status: MoveStatus }
  | { type: 'oauth_code'; code: string; state: string }

export type HelpId = 'openrouter_keys' | 'openrouter_credits'
export type FrameMessage =
  | { type: 'connect'; codeChallenge: string; state: string }
  | { type: 'state'; connected: boolean; view: View }
  | { type: 'done'; question: number; outcome: Outcome }
  | { type: 'ask_again'; question: number }
  /** The reader connected. `box` is null when the browser does not keep the frame's half: the key then lasts as long as the frame. */
  | { type: 'keep'; box: string | null; until: number; worksUntil: number | null }
  | { type: 'box'; outcome: BoxOutcome }
  /** The browser forgot the key, asked `here` or in another tab. With the date the key has at OpenRouter, as last read there. */
  | { type: 'forget'; here: boolean; worksUntil: number | null }
  | { type: 'call_tool'; question: number; callId: string; name: string; arguments: ToolArguments }
  | { type: 'go_to'; question: number; callId: string; destination: string }
  | { type: 'open_source'; factId: string }
  | { type: 'open_test'; testId: string }
  | { type: 'open_help'; id: HelpId }
  | { type: 'resize'; height: number }
  | { type: 'escape' }

type Check = (value: unknown) => boolean
type Fields = Record<string, Check>

const matches = (pattern: RegExp): Check => (value) => typeof value === 'string' && pattern.test(value)
const text = (max: number, min = 0): Check => (value) => typeof value === 'string' && value.length >= min && value.length <= max
/** A text on one line. */
const line = (max: number, min = 0): Check => (value) => text(max, min)(value) && !/[\p{Cc}\p{Zl}\p{Zp}]/u.test(value as string)
const oneOf = (...values: string[]): Check => (value) => values.includes(value as string)
const flag: Check = (value) => typeof value === 'boolean'
const list = (check: Check, max: number): Check => (value) => Array.isArray(value) && value.length <= max && value.every(check)

function plain(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

const exact = (fields: Fields): Check => (value) => {
  if (!plain(value)) return false
  const keys = Object.keys(fields)
  return Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key) && fields[key](value[key]))
}

const json = (max: number): Check => (value) => {
  try {
    const written = JSON.stringify(value)
    return written !== undefined && written.length <= max
  } catch {
    return false
  }
}

const TOOL_NAME = matches(/^[a-z][a-z_]{1,39}$/)
const QUESTION: Check = (value) => Number.isSafeInteger(value) && (value as number) > 0
const CALL_ID = matches(/^c\d{1,6}$/)
const FACT_ID = matches(/^f\d{1,5}$/)
const TEST_ID = matches(/^t\d{1,5}$/)
const DESTINATION = matches(/^[a-z][a-z0-9.-]{1,79}$/)
const STATE = matches(/^[A-Za-z0-9_-]{22,64}$/)

const CONTEXT = exact({
  subject: matches(/^[a-z-]{1,20}(?::[A-Za-z0-9.^=-]{1,40})?$/),
  noun: matches(/^[a-z ]{1,20}$/),
  name: line(120),
  short: line(40, 1),
  about: list(exact({ label: matches(/^[A-Z][a-z ]{0,19}$/), value: line(120) }), 6),
})
const DESTINATIONS = list(exact({ id: DESTINATION, label: line(80, 1) }), 100)
const FACT = exact({
  id: FACT_ID,
  kind: oneOf('fact', 'calculation', 'filing'),
  ticker: text(32),
  label: text(120),
  value: (value) => value === null || Number.isFinite(value),
  unit: text(20),
  period: text(40),
  periodEnd: text(40),
  source: text(40),
  hasSource: flag,
  change: flag,
})
const nullOr = (check: Check): Check => (value) => value === null || check(value)
const TEST = exact({
  id: TEST_ID,
  what: text(800, 1),
  stocks: list(text(32, 1), 100),
  tests: (value) => Number.isSafeInteger(value) && (value as number) > 0,
  price: nullOr(text(40, 1)),
  trades: text(800, 1),
  time: text(500, 1),
  chosenToday: text(300, 1),
  toRun: nullOr(text(200, 1)),
})
const COUNT = matches(new RegExp(`^\\d{1,4} (?:${COUNTED.join('|')})$`))
const BOX = matches(/^v\d{1,3}(?:\.[\w-]{8,1200}){3}$/)
const TIME: Check = (value) => Number.isSafeInteger(value) && (value as number) > 0
const THEME = oneOf('light', 'dark')

const PAGE: Fields = { context: CONTEXT, theme: THEME, tools: list(TOOL_NAME, 20), destinations: DESTINATIONS }

const MAX_ARGUMENTS = 4_096
const scalar: Check = (value) => text(200)(value) || Number.isFinite(value) || flag(value)
/** A value, or a list of them without holes. */
const listed: Check = (value) => scalar(value) || (Array.isArray(value) && value.length <= 100 && Array.from(value).every(scalar))
const named = (value: unknown, max: number, name: RegExp, check: Check) =>
  plain(value) && Object.keys(value).length <= max && Object.entries(value).every(([key, entry]) => name.test(key) && check(entry))

/** What a model gives a tool: values, lists of values, and names that carry either. */
export const isToolArguments: Check = (value) =>
  named(value, 16, /^[a-z_]{1,40}$/, (entry) => listed(entry) || named(entry, 40, /^[a-z_]{1,40}(?:\.[A-Za-z0-9_]{1,40})?$/, listed)) &&
  new TextEncoder().encode(JSON.stringify(value)).length <= MAX_ARGUMENTS

/** Each value of a table gets its number and its period on the way to the frame, which at most triples the tool's answer. */
const MAX_NUMBERED = 3 * MAX_TOOL_ANSWER

const PAGE_MESSAGES: Record<PageMessage['type'], Fields> = {
  context: { ...PAGE, band: flag },
  open: { box: nullOr(BOX) },
  forget: {},
  show: { view: oneOf('talk', 'settings') },
  ask: { question: QUESTION, text: text(MAX_QUESTION, 1) },
  stop: { why: oneOf('reader', 'time', 'subject', 'page') },
  tool_result: { callId: CALL_ID, result: json(MAX_NUMBERED), facts: list(FACT, 1000), test: nullOr(TEST), toChange: nullOr(text(1200, 1)), counts: list(COUNT, 1000), error: nullOr(matches(/^[a-z_]{1,40}$/)) },
  moved: { callId: CALL_ID, status: oneOf('done', 'already_visible', 'empty', 'not_on_this_page', 'timeout', 'cancelled') },
  oauth_code: { code: text(512, 1), state: STATE },
}

const FRAME_MESSAGES: Record<FrameMessage['type'], Fields> = {
  connect: { codeChallenge: matches(/^[A-Za-z0-9_-]{43}$/), state: STATE },
  state: { connected: flag, view: oneOf('connect', 'talk', 'settings') },
  done: { question: QUESTION, outcome: oneOf('answered', 'stopped', 'failed', 'again') },
  ask_again: { question: QUESTION },
  keep: { box: nullOr(BOX), until: TIME, worksUntil: nullOr(TIME) },
  box: { outcome: oneOf('opened', 'stuck', 'ended') },
  forget: { here: flag, worksUntil: nullOr(TIME) },
  call_tool: { question: QUESTION, callId: CALL_ID, name: TOOL_NAME, arguments: isToolArguments },
  go_to: { question: QUESTION, callId: CALL_ID, destination: DESTINATION },
  open_source: { factId: FACT_ID },
  open_test: { testId: TEST_ID },
  open_help: { id: oneOf('openrouter_keys', 'openrouter_credits') },
  resize: { height: (value) => Number.isFinite(value) },
  escape: {},
}

function parse(messages: Record<string, Fields>, value: unknown): unknown {
  if (!plain(value) || typeof value.type !== 'string' || !Object.hasOwn(messages, value.type)) return null
  return exact({ type: () => true, ...messages[value.type] })(value) ? value : null
}

export const parsePageMessage = (value: unknown) => parse(PAGE_MESSAGES, value) as PageMessage | null
export const parseFrameMessage = (value: unknown) => parse(FRAME_MESSAGES, value) as FrameMessage | null

const VERSION_NUMBER: Check = (value) => Number.isSafeInteger(value) && (value as number) > 0
const READY = { type: oneOf('vesconte-assistant-ready'), versions: list(VERSION_NUMBER, 20) }
const PORT = { type: oneOf('vesconte-assistant-port'), version: VERSION_NUMBER }

/** The frame's first message, and the page's answer to it. */
export const readyMessage = (versions = FRAME_VERSIONS) => ({ type: 'vesconte-assistant-ready', versions: [...versions] })
export const portMessage = (version = VERSION) => ({ type: 'vesconte-assistant-port', version })
export const parseReady = (value: unknown) => (exact(READY)(value) ? (value as { versions: number[] }).versions : null)
export const parsePort = (value: unknown) => (exact(PORT)(value) ? (value as { version: number }).version : null)

/** What the page that ends the OpenRouter login sends to the page that opened it. */
export function parseConnectAnswer(value: unknown): { code: string; state: string } | null {
  return exact({ code: text(512, 1), state: STATE })(value) ? (value as { code: string; state: string }) : null
}

const UNWANTED = new RegExp(`[${UNSEEN}<>[\\]]`, 'gu')

/** Text from elsewhere, on one line. */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  return value.replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ').replace(UNWANTED, '').replace(/\s+/g, ' ').trim().slice(0, max)
}

/** Whether a question holds an API key: it is then not asked. */
export function looksLikeKey(value: string): boolean {
  return /\b(?:sk|pk|rk|key|ghp|gho|xox[a-z]|AKIA|AIza)[-_][\w-]{12,}|\b(?:AKIA|AIza)\w{12,}/.test(value) ||
    (value.match(/[\w-]{32,}/g) ?? []).some((word) => /\d/.test(word) && /[a-z]/i.test(word))
}
