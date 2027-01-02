import { ModelLabError, errorFromStatus, refusalReason } from '../contract'
import { readAnswer, readAsk, readAskStart, readAskedData, readCases, readCompared, readCount, readDrawing, readExplore, readFiles, readFinalTest, readKept, readMeasures, readQuestion, readQuestions, readRenamed, readRun, readShared, readThingsNotUsed } from './read'
import type { Side } from './compare'
import { reading } from './shape'
import type { AskBody, Json } from './types'

export type Method = 'GET' | 'POST' | 'PATCH'
export type Call = Readonly<{ query?: Readonly<Record<string, string | number | null | undefined>>; body?: Readonly<Record<string, unknown>>; key?: string; signal?: AbortSignal }>
/** How one call reaches the platform: with the session on the server, through the local route in the browser. The answer comes back as it was sent. */
export type Send = (method: Method, path: string, call: Call) => Promise<unknown>

/** A refusal with everything that the platform said about it: the price as it is now, the run on its way, how many tries. */
export class QuestionError extends ModelLabError {
  constructor(status: number, retryAfter: number | null, readonly detail: Readonly<Record<string, unknown>> | null) {
    const reason = refusalReason(detail)
    const known = errorFromStatus(status, retryAfter, reason)
    super(known.code, known.retryAfter, reason)
  }
}

export const queryText = (query: Call['query']): string => {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) if (value !== null && value !== undefined && value !== '') search.set(key, String(value))
  const text = search.toString()
  return text ? `?${text}` : ''
}

export type RunBody = Readonly<{ question: Json; from: AskBody['from']; cost: number }>
type Page = Readonly<{ cursor?: string | null; limit?: number }>
type OfTest = Readonly<{ version?: number | null; part?: 'main' | 'apart' }>

/** Every call about a question, with its strict reader. The same list serves the pages and the browser. */
export function questionApi(send: Send) {
  const at = <T>(name: string, read: (value: unknown, at: string) => T) => (value: unknown): T => {
    const { value: answer, left } = reading(() => read(value, name))
    // In development alone, and the names alone: a newer backend has something that the page does not show.
    if (left.length && process.env.NODE_ENV === 'development') console.info(`Model Lab: fields that this page does not know, left out: ${[...new Set(left.map((path) => path.replace(/\[\d+\]/g, '[]')))].join(', ')}`)
    return answer
  }
  return {
    start: () => send('GET', '/ask', {}).then(at('ask', readAskStart)),
    /** "Explore this": what the page `kind:slug` of the site is about. */
    explore: (page: string) => send('GET', '/ask', { query: { page } }).then(at('ask', readExplore)),
    ask: (body: AskBody, signal?: AbortSignal) => send('POST', '/ask', { body, signal }).then(at('ask', readAsk)),
    count: (id: string, signal?: AbortSignal) => send('GET', `/counts/${id}`, { signal }).then(at('count', readCount)),
    measures: (query: Page & Readonly<{ q?: string; kind?: string; thing?: string }>, signal?: AbortSignal) => send('GET', '/measures', { query, signal }).then(at('measures', readMeasures)),
    askForData: (body: Readonly<{ text: string; question_id: string | null }>) => send('POST', '/data-asked-for', { body }).then(at('asked', readAskedData)),
    submit: (body: RunBody, key: string) => send('POST', '/runs', { body, key }).then(at('run', readRun)),
    run: (id: string, signal?: AbortSignal) => send('GET', `/runs/${id}`, { signal }).then(at('run', readRun)),
    /** A run by its id, or null when it is one with money: those have their own reader. */
    questionRun: (id: string) => send('GET', `/runs/${id}`, {}).then((value) => {
      const kind = value && typeof value === 'object' ? (value as { kind?: unknown }).kind : null
      return kind === 'question' || kind === 'final_test' ? at('run', readRun)(value) : null
    }),
    cancel: (id: string) => send('POST', `/runs/${id}/cancel`, { body: {} }).then(at('run', readRun)),
    answer: (testId: string, query: Page & Readonly<{ version?: number | null; order?: string | null }> = {}, signal?: AbortSignal) => send('GET', `/tests/${testId}/answer`, { query, signal }).then(at('answer', readAnswer)),
    /** How far apart two answers are on the days that both have. */
    compare: (a: Side, b: Side) => send('GET', '/answers/compare', { query: { a: a.testId, b: b.testId, a_version: a.version, b_version: b.version } }).then(at('compared', readCompared)),
    drawing: (testId: string, query: OfTest = {}) => send('GET', `/tests/${testId}/drawing`, { query }).then(at('drawing', readDrawing)),
    cases: (testId: string, query: Page & OfTest = {}, signal?: AbortSignal) => send('GET', `/tests/${testId}/cases`, { query, signal }).then(at('cases', readCases)),
    thingsNotUsed: (testId: string, query: Page & OfTest = {}) => send('GET', `/tests/${testId}/things-not-used`, { query }).then(at('things', readThingsNotUsed)),
    files: (testId: string) => send('GET', `/tests/${testId}/files`, {}).then(at('files', readFiles)),
    finalTest: (testId: string, query: OfTest = {}) => send('GET', `/tests/${testId}/final-test`, { query }).then(at('final-test', readFinalTest)),
    runFinalTest: (testId: string, body: Readonly<{ version: number; cost: number }>, key: string) => send('POST', `/tests/${testId}/final-test`, { body, key }).then(at('run', readRun)),
    questions: (query: Page & Readonly<{ q?: string; type?: string; state?: string; kept?: string; from?: string; to?: string }> = {}, signal?: AbortSignal) => send('GET', '/questions', { query, signal }).then(at('questions', readQuestions)),
    question: (id: string) => send('GET', `/questions/${id}`, {}).then(at('question', readQuestion)),
    rename: (id: string, title: string) => send('PATCH', `/questions/${id}`, { body: { title } }).then(at('question', readRenamed)),
    share: (id: string, shared: boolean) => send('POST', `/questions/${id}/share`, { body: { shared } }).then(at('question', readShared)),
    keep: (testId: string, version: number, keep: boolean) => send('POST', `/tests/${testId}/keep`, { body: { version, keep } }).then(at('test', readKept)),
  }
}
export type QuestionApi = ReturnType<typeof questionApi>
