import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PlatformError } from '../../platform-client'
import { ModelLabError } from '../contract'
import { QuestionError, type Send } from '../question/api'

/**
 * The questions of the design review and of the browser tests: the 85 examples of the contract, unchanged, and eight written by hand
 * (`fixtures/question/*.json`). The preview cookie picks a state by the names of its examples,
 * `question=run.running,answer.yes-no`; each one answers the route that `index.json` gives it.
 */
type Index = Readonly<{ examples: Readonly<Record<string, Readonly<{ route: string; status: number }>>> }>
const FOLDER = join(process.cwd(), 'lib', 'model-lab', 'fixtures', 'question')
const raw = (name: string): unknown => JSON.parse(readFileSync(join(FOLDER, `${name}.json`), 'utf8'))

/** `example_not_calculated` says that no program works a number out yet. No route sends it, so it is not served here either. */
export function asServed(body: unknown): unknown {
  if (!body || typeof body !== 'object' || !('unavailable' in body) || !body.unavailable || typeof body.unavailable !== 'object') return body
  return { ...body, unavailable: Object.fromEntries(Object.entries(body.unavailable).filter(([, code]) => code !== 'example_not_calculated')) }
}
export const example = (name: string): unknown => asServed(raw(name))

let index: Index['examples'] | null = null
const examples = () => (index ??= (raw('index') as Index).examples)

/** The answer of each finished test, and what belongs to it. */
const TESTS: Readonly<Record<string, Readonly<{ answer: string; drawing?: string; cases?: string; final?: string }>>> = {
  'c8ecc22c-9bba-5e8f-b946-8a59de91b87a': { answer: 'answer.link', drawing: 'drawing.link', cases: 'cases.link' },
  'ce6be8e1-2547-5bcc-95e5-1c1d610f41b9': { answer: 'answer.link.second-try', drawing: 'drawing.link.second-try', cases: 'cases.link' },
  '6b542aac-a9bb-5c8d-b64e-941ce0befdfd': { answer: 'answer.after', drawing: 'drawing.after', cases: 'cases.after' },
  'd818efb4-64c0-5377-9b11-05ad0173f204': { answer: 'answer.number', drawing: 'drawing.number', cases: 'cases.number' },
  '3aec0bcd-85e0-593e-b6e0-73a9d5746a8d': { answer: 'answer.number.months-kept-apart', drawing: 'drawing.number.months-kept-apart', cases: 'cases.number', final: 'final-test.before' },
  'fe420129-1b3c-5d3f-b536-1ca20f04dc0c': { answer: 'answer.yes-no', drawing: 'drawing.yes-no', cases: 'cases.yes-no' },
  'f9dba28f-e982-5d84-ad5c-a03f5b659dbb': { answer: 'answer.several-tries' },
  '916d432e-2fc8-52fb-8730-3c10207fde0c': { answer: 'answer.stop-not-held' },
  '3301b44b-3636-502b-945f-adf352c5fb54': { answer: 'answer.stop-no-right' },
  '1b751c90-4c44-59d2-a025-d5b78d7bc858': { answer: 'answer.stop-cannot-be-calculated' },
  'd16ab051-fff7-5da8-a5d0-1099026b51d8': { answer: 'answer.old-run' },
}

/** The test with months kept apart, and the last month that it judged, of `answer.number.months-kept-apart`. */
const KEPT_APART = '3aec0bcd-85e0-593e-b6e0-73a9d5746a8d'
const LAST_JUDGED = '2020-08-31'
const JUDGED = 308

/** The run of a test that has ended: the page goes from it to the answer. */
const RUNS: ReadonlySet<string> = new Set(['f962852e-f861-5eea-aab8-fc32ac1fe382'])

/** The runs of the final tests of the examples: the only one that they show on its way is the one that was just accepted. */
const FINAL_TESTS: ReadonlySet<string> = new Set(['356930e7-7135-51c3-930d-322bb8a9bb04', '29a44520-1d5b-5f7c-b5eb-996db1064fb5'])

type Body = Readonly<Record<string, unknown>>
const doing = (body: Body): readonly Body[] => (Array.isArray(body.moves) ? (body.moves as Body[]) : [])

/** Which example answers a change, by the shape of its request. */
function askExample(body: Body): string {
  const moves = doing(body)
  if (moves.some((m) => m.do === 'kind' && m.kind === 'money')) return 'ask.money'
  if (moves.some((m) => m.do === 'starter' && m.starter === 'health_shares_and_coffee')) return 'ask.test-again'
  if (moves.some((m) => m.do === 'set' && m.path === 'apart' && m.value !== null)) return 'ask.forecast.months-kept-apart'
  if (typeof body.typed === 'string') return /storm/i.test(body.typed) ? 'ask.not-held' : 'ask.typed'
  const from = body.from as Body | null
  if (!body.question && from?.test_id === 'c8ecc22c-9bba-5e8f-b946-8a59de91b87a') return 'ask.test-again'
  if (!body.question && from?.test_id === 'd818efb4-64c0-5377-9b11-05ad0173f204') return 'ask.test-again.measure-changed'
  const said = (body.question as Body | null)?.said
  return typeof said === 'string' && /coffee/i.test(said) ? (/storm/i.test(said) ? 'ask.not-held' : 'ask.test-again') : 'ask.forecast'
}

function usual(method: string, path: string, body: Body, query: Body): string | null {
  const [, a, id, b] = path.split('/'), { part } = query
  if (a === 'answers') {
    const [one, other] = [query.a, query.b].map((side) => TESTS[String(side)]?.answer.split('.')[1])
    return one !== other ? 'compare.another-kind' : one === 'link' ? 'compare.link' : 'compare.number'
  }
  if (a === 'ask') return method === 'GET' ? 'ask.empty' : askExample(body)
  if (a === 'counts') return 'count.counted'
  if (a === 'measures') return 'measures'
  if (a === 'data-asked-for') return 'asked-data'
  if (a === 'runs' && method === 'POST') return b === 'cancel' ? 'run.cancelled' : 'run.accepted'
  if (a === 'runs' && FINAL_TESTS.has(id)) return 'final-test.start'
  if (a === 'runs') return RUNS.has(id) ? 'run.completed' : null
  if (a === 'questions' && !id) return 'questions'
  if (a === 'questions') return b === 'share' ? (body.shared ? 'question.shared' : 'question.not-shared') : method === 'PATCH' ? 'question.renamed' : id === '20e9196c-1533-5d97-9d8b-3acd2044f724' ? 'question' : null
  const test = TESTS[id]
  if (a !== 'tests' || !test) return null
  if (b === 'answer') return test.answer
  if (b === 'drawing') return part === 'apart' ? 'drawing.final-test' : test.drawing ?? null
  if (b === 'cases') return test.cases ?? null
  if (b === 'files') return 'files'
  if (b === 'keep') return 'test.kept'
  if (b === 'final-test') return method === 'POST' ? 'final-test.start' : test.final ?? null
  return null
}

const pattern = (route: string) => new RegExp(`^${route.replace(/^(?:GET|POST|PATCH) \/v1\/model-lab/, '').replace(/\{[a-z_]+\}/g, '[^/]+')}$`)

/** One file of an answer. What it holds is no example of the contract, and nothing reads it. */
export function exampleFile(name: string): Response {
  if (!(example('files') as { items: readonly { name: string }[] }).items.some((file) => file.name === name)) throw new PlatformError(404)
  return new Response(`{"example":"${name}"}\n`, { headers: { 'Content-Type': name.endsWith('.json') ? 'application/json' : 'application/x-ndjson', 'Content-Disposition': `attachment; filename="${name}"` } })
}

/** The answers of one request. `raw` is the preview cookie. */
export function exampleSend(cookie: string | undefined): Send {
  const picked = (cookie ?? '').split(';').find((part) => part.startsWith('question='))?.slice(9).split(',').filter((name) => name in examples()) ?? []
  return async (method, path, { body = {}, query }) => {
    const error = picked.find((name) => {
      if (name === 'error.not-finished') return method === 'GET' && path.endsWith('/answer')
      if (name === 'error.no-data') return path === '/ask' && method === 'GET'
      return name.startsWith('error.') && method === 'POST' && /^\/(?:runs|tests\/[^/]+\/final-test)$/.test(path)
    })
    const own = picked.find((name) => {
      const { route } = examples()[name]
      // The points of the months kept apart answer only when they are asked for.
      if (name === 'drawing.final-test' ? query?.part !== 'apart' : path.endsWith('/drawing') && query?.part === 'apart') return false
      return route.startsWith(`${method} `) && pattern(route).test(path)
    })
    const name = error ?? own ?? (path === '/ask' && query?.page ? 'ask.explore' : usual(method, path, body, query ?? {}))
    if (!name) throw new ModelLabError('not-found')
    const { status } = examples()[name]
    const answer = example(name)
    if (status >= 400) throw new QuestionError(status, status === 429 ? 30 : null, (answer as { detail: Record<string, unknown> }).detail)
    // The example of the cases is of the run that kept nothing apart: a run that keeps months apart never sends one of them.
    if (name === 'cases.number' && path.includes(KEPT_APART) && query?.part !== 'apart') {
      const cases = answer as { rows: readonly { at: string }[] }
      return { ...cases, rows: cases.rows.filter((row) => row.at <= LAST_JUDGED), of: JUDGED, written: JUDGED, next_cursor: null }
    }
    return answer
  }
}
