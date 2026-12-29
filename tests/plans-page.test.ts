import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import { FOOTER_LINKS } from '../components/marketing/site-config'
import { readerPlanOf, sessionAccountId } from '../components/plans/reader-plan'
import { COMPARE, COMPARE_COLUMNS, NOT_ON_SALE, PAGE_TITLE, PLAN_BOXES, type Cell, type CompareRow, type PlanId } from '../components/plans/words'
import { PICK_FULL_LIST } from '../lib/picks-access-rules'
import { WEEKLY_CUT_SIZE } from '../lib/picks-weekly'
import { yearsText } from '../lib/plans'
import { createPlatformClient } from '../lib/platform-client'
import { HISTORY_YEARS } from '../lib/statement-period'
import { isProse, readRepoFile, scanCopy, ts } from './copy-scan'

const ACCOUNT = '00000000-0000-4000-8000-0000000000a1'
const OTHER = '00000000-0000-4000-8000-0000000000a2'

/* ---------- Who reads ---------- */

/** `GET /v1/accounts/{id}/access`, with one decision for the two paid features. */
function access(plan: string | null, reason: string) {
  const grant_source = reason === 'entitlement_required' ? null : 'stripe'
  const feature = (value: string) => ({ allowed: value === 'authorized', reason: value, plan_key: plan, grant_source })
  return {
    account_id: ACCOUNT, policy_version: '2026-12-04.1',
    features: { 'atlas.pro': feature(reason), 'rankings.read': feature(reason), 'research.ai': feature('feature_internal') },
  }
}

test('the page asks about the account the session acts for, and only an active one', () => {
  const personal = { id: ACCOUNT, type: 'personal', status: 'active', clerk_organization_id: null }
  const team = { id: OTHER, type: 'organization', status: 'active', clerk_organization_id: 'org_1' }
  const me = { accounts: [team, personal] }
  assert.equal(sessionAccountId(me, null), ACCOUNT)
  assert.equal(sessionAccountId(me, undefined), ACCOUNT)
  assert.equal(sessionAccountId(me, 'org_1'), OTHER)
  // An organization the backend does not know is not answered with the reader's own account.
  assert.equal(sessionAccountId(me, 'org_2'), null)
  for (const status of ['suspended', 'closing', 'closed']) assert.equal(sessionAccountId({ accounts: [{ ...personal, status }] }, null), null, status)
  for (const id of ['', 'me', `${ACCOUNT}/x`, 7, undefined]) assert.equal(sessionAccountId({ accounts: [{ ...personal, id }] }, null), null, String(id))
  for (const body of [null, undefined, {}, { accounts: null }, { accounts: [] }, { accounts: [null] }]) assert.equal(sessionAccountId(body, null), null)
})

test('a plan in force is the reader’s, and an account with none is Free', () => {
  assert.equal(readerPlanOf(access('free', 'entitlement_required'), ACCOUNT), 'free')
  assert.equal(readerPlanOf(access(null, 'entitlement_required'), ACCOUNT), 'free')
  for (const plan of ['pro', 'premium', 'internal'] as const) assert.equal(readerPlanOf(access(plan, 'authorized'), ACCOUNT), plan)
})

test('a plan that ended, has no name or is not one of the page’s claims nothing', () => {
  for (const reason of ['subscription_ineligible', 'entitlement_expired', 'billing_stale']) assert.equal(readerPlanOf(access('pro', reason), ACCOUNT), 'unknown', reason)
  // Paid, and which plan is not said: neither Pro nor Premium is guessed, and it is not Free.
  assert.equal(readerPlanOf(access(null, 'authorized'), ACCOUNT), 'unknown')
  assert.equal(readerPlanOf(access(null, 'billing_stale'), ACCOUNT), 'unknown')
  assert.equal(readerPlanOf(access('team_plus', 'authorized'), ACCOUNT), 'unknown')
})

test('an answer that cannot be trusted claims nothing', () => {
  const pro = access('pro', 'authorized')
  assert.equal(readerPlanOf(pro, OTHER), 'unknown', 'about another account')
  assert.equal(readerPlanOf({ ...pro, policy_version: undefined }, ACCOUNT), 'unknown', 'without its policy')
  assert.equal(readerPlanOf({ ...pro, features: {} }, ACCOUNT), 'unknown', 'about no feature')
  assert.equal(readerPlanOf({ ...pro, features: { ...pro.features, 'atlas.pro': null } }, ACCOUNT), 'unknown', 'a feature without a decision')
  assert.equal(readerPlanOf({ ...pro, features: { ...pro.features, 'atlas.pro': { ...pro.features['atlas.pro'], allowed: 'true' } } }, ACCOUNT), 'unknown', 'a decision that is not one')
  assert.equal(readerPlanOf({ ...pro, features: { ...pro.features, 'atlas.pro': { ...pro.features['atlas.pro'], plan_key: 'premium' } } }, ACCOUNT), 'unknown', 'two names for one plan')
  for (const body of [null, undefined, 'pro', [], { detail: 'Not found' }]) assert.equal(readerPlanOf(body, ACCOUNT), 'unknown')
})

type Session = Readonly<{ isLoaded: boolean; userId?: string | null; orgId?: string | null }>
type Kept = { value?: unknown; needs?: readonly unknown[]; stop?: () => void }

const SIGNED_IN: Session = { isLoaded: true, userId: 'user_1', orgId: null }
const SIGNED_OUT: Session = { isLoaded: true, userId: null, orgId: null }
const json = async (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const never = () => new Promise<Response>(() => {})
const me = () => json({ accounts: [{ id: ACCOUNT, type: 'personal', status: 'active', clerk_organization_id: null }] })

/**
 * `useReaderPlan` itself. Its state, memos and effects are kept here by hand, `useAuth` says what the
 * test says, and the site's own client asks `network` in place of the platform.
 */
function sessionReader(network: (path: string) => Promise<Response>) {
  const kept: Kept[] = []
  const effects: (() => void)[] = []
  const asked: string[] = []
  let next = 0
  let session = SIGNED_OUT
  let tell = () => {}
  const told = new Promise<void>((resolve) => { tell = resolve })
  const own = () => (kept[next++] ??= {})
  const changed = (cell: Kept, needs: readonly unknown[]) => {
    const same = cell.needs?.every((need, index) => Object.is(need, needs[index])) ?? false
    cell.needs = needs
    return !same
  }
  const getToken = async () => 'token'
  const fetcher = async (path: unknown) => { asked.push(String(path)); return network(String(path)) }
  const standIns: Record<string, unknown> = {
    react: {
      useState: (first: unknown) => { const cell = own(); if (!('value' in cell)) cell.value = first; return [cell.value, (value: unknown) => { cell.value = value; tell() }] },
      useMemo: (make: () => unknown, needs: readonly unknown[]) => { const cell = own(); if (changed(cell, needs)) cell.value = make(); return cell.value },
      useEffect: (run: () => (() => void) | undefined, needs: readonly unknown[]) => { const cell = own(); if (changed(cell, needs)) effects.push(() => { cell.stop?.(); cell.stop = run() }) },
    },
    '@clerk/nextjs': { useAuth: () => ({ ...session, getToken }) },
    '@/lib/platform-client': { createPlatformClient: (options: Parameters<typeof createPlatformClient>[0]) => createPlatformClient({ ...options, fetcher }) },
    './reader-plan': { readerPlanOf, sessionAccountId },
  }
  const { outputText } = ts.transpileModule(readRepoFile('components/plans/useReaderPlan.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  const loaded = {} as { useReaderPlan: () => string }
  vm.runInNewContext(outputText, { exports: loaded, require: (name: string) => standIns[name] ?? assert.fail(`the hook imports ${name}`) })
  const draw = (now: Session) => {
    session = now
    next = 0
    const reader = loaded.useReaderPlan()
    effects.splice(0).forEach((run) => run())
    return reader
  }
  /** Drawn again once the hook has taken an answer, whatever it is. */
  return { asked, draw, answered: async () => { await told; return draw(session) } }
}

test('nobody signed in is a visitor, only once Clerk says so, and nothing is asked', () => {
  const { asked, draw } = sessionReader(never)
  assert.equal(draw({ isLoaded: false }), 'asking')
  assert.equal(draw(SIGNED_OUT), 'visitor')
  assert.deepEqual(asked, [])
})

test('a signed-in reader is unknown until the answer, and then has the plan it names', async () => {
  const waiting = sessionReader(never)
  assert.equal(waiting.draw(SIGNED_IN), 'unknown')
  assert.equal(waiting.draw(SIGNED_IN), 'unknown')

  const reader = sessionReader((path) => (path.endsWith('/me') ? me() : json(access('pro', 'authorized'))))
  assert.equal(reader.draw(SIGNED_IN), 'unknown')
  assert.equal(await reader.answered(), 'pro')
  assert.deepEqual(reader.asked, ['/api/platform/me', `/api/platform/accounts/${ACCOUNT}/access`])
})

test('a signed-in reader whose plan could not be read is unknown, never a visitor', async () => {
  const failures: Record<string, () => Promise<Response>> = {
    'signed out by the platform': () => json({}, 401),
    refused: () => json({}, 403),
    failed: () => json({}, 500),
    'no network': () => Promise.reject(new TypeError('Failed to fetch')),
    'not JSON': async () => new Response('<html>'),
  }
  for (const [name, fail] of Object.entries(failures)) {
    for (const step of ['/me', '/access']) {
      const reader = sessionReader((path) => (path.endsWith(step) ? fail() : me()))
      reader.draw(SIGNED_IN)
      assert.equal(await reader.answered(), 'unknown', `${name}: ${step}`)
      assert.ok(reader.asked.at(-1)?.endsWith(step), `${name}: ${step} was not asked`)
    }
  }
  const none = sessionReader(() => json({ accounts: [] }))
  none.draw(SIGNED_IN)
  assert.equal(await none.answered(), 'unknown', 'no account to ask about')
})

test('the plan of one session is not said of the next', async () => {
  let network = (path: string) => (path.endsWith('/me') ? me() : json(access('pro', 'authorized')))
  const reader = sessionReader((path) => network(path))
  reader.draw(SIGNED_IN)
  assert.equal(await reader.answered(), 'pro')
  network = never
  assert.equal(reader.draw({ ...SIGNED_IN, orgId: 'org_1' }), 'unknown')
  assert.equal(reader.draw({ ...SIGNED_IN, userId: 'user_2' }), 'unknown')
  assert.equal(reader.draw(SIGNED_OUT), 'visitor')
})

/* ---------- What each plan opens ---------- */

const COLUMNS = ['visitor', 'free', 'pro', 'premium'] as const
const ROWS = COMPARE.flatMap((group) => group.rows)
const row = (label: string): CompareRow => ROWS.find((candidate) => candidate.label === label) ?? assert.fail(`no row "${label}"`)
const box = (id: PlanId) => PLAN_BOXES.find((candidate) => candidate.id === id) ?? assert.fail(id)

/** The one row whose amounts are not numbers, from the least to the most. */
const MAP = ['By region', 'This week', '52 weeks']

/** How much a cell opens, to compare it with the others of its row. */
function amount(cell: Cell): number {
  if (cell === null) return 0
  if (cell === true || /^All\b/.test(cell)) return Infinity
  if (MAP.includes(cell)) return MAP.indexOf(cell) + 1
  const number = Number(cell.match(/\d[\d,]*/)?.[0].replaceAll(',', ''))
  return number > 0 ? number : assert.fail(`"${cell}" has no known order: add it here`)
}

test('every row says what each of the four columns opens, and no plan opens less than the one before it', () => {
  assert.deepEqual(Object.keys(COMPARE_COLUMNS), [...COLUMNS])
  assert.equal(new Set(ROWS.map(({ label }) => label)).size, ROWS.length, 'a label is written once')
  for (const candidate of ROWS) {
    for (const column of COLUMNS) {
      const cell = candidate[column]
      assert.ok(cell === true || cell === null || (typeof cell === 'string' && cell.trim() !== ''), `${candidate.label}: ${column}`)
    }
    const [visitor, free, pro, premium] = COLUMNS.map((column) => amount(candidate[column]))
    assert.ok(free >= visitor, `${candidate.label}: Free opens less than no account`)
    assert.ok(pro >= free, `${candidate.label}: Pro opens less than Free`)
    assert.ok(premium >= pro, `${candidate.label}: Premium opens less than Pro`)
    assert.ok(premium > 0, `${candidate.label}: nobody has it`)
  }
})

test('every line of a box is what the comparison says, and more than the plan before it opens', () => {
  /** The rows each line of a box stands for, and the amount it writes, when it writes one. */
  const LINES: Record<string, { rows: string[]; amount?: string }> = {
    'free: Company and fund pages': { rows: ['Company and fund pages'] },
    'free: 5 years of company statements': { rows: ['Company statements'], amount: '5 years' },
    'free: This week’s Correlation map': { rows: ['Which companies move together'], amount: 'This week' },
    'free: Rankings you build yourself': { rows: ['A ranking you build'] },
    'free: A watchlist of the companies you follow': { rows: ['Watchlist'] },
    'pro: All years of company statements': { rows: ['Company statements'], amount: 'All years' },
    'pro: 52 weeks of the Correlation map, and its tools': { rows: ['Which companies move together', 'Map tools'], amount: '52 weeks' },
    'pro: Top 25 in each of three rankings': { rows: ['Long term, Income and Short term'], amount: 'Top 25' },
    'pro: CSV files of prices and statements': { rows: ['CSV files'] },
    'premium: 5 models running every day. Pro has 3.': { rows: ['Models running every day'], amount: '5' },
  }
  const written = PLAN_BOXES.flatMap(({ id, lines }) => lines.map(({ lead, rest }) => ({ id, line: [lead, rest].filter(Boolean).join(' ') })))
  assert.deepEqual(written.map(({ id, line }) => `${id}: ${line}`), Object.keys(LINES))
  for (const { id, line } of written) {
    const { rows, amount: said } = LINES[`${id}: ${line}`]
    if (said) assert.equal(row(rows[0])[id], said, line)
    for (const label of rows) {
      assert.ok(amount(row(label)[id]) > 0, `${label} is not in ${id}`)
      if (id === 'pro') assert.ok(amount(row(label).pro) > amount(row(label).free), `${label}: Free opens as much`)
      if (id === 'premium') assert.ok(amount(row(label).premium) > amount(row(label).pro), `${label}: Pro opens as much`)
    }
  }
  const models = row('Models running every day')
  assert.ok(box('premium').lines[0].rest?.endsWith(`Pro has ${models.pro}.`))
})

test('Premium opens more than Pro only in the Model Lab, which is not open', () => {
  const more = COMPARE.filter((group) => group.rows.some((candidate) => candidate.premium !== candidate.pro))
  assert.deepEqual(more.map(({ title, status }) => [title, status]), [['Model Lab', 'Not open yet']])
  assert.match(box('premium').note ?? '', /Until it opens, Premium opens the same as Pro\.$/)
  assert.match(box('premium').everythingIn ?? '', /^Everything in Pro\./)
  assert.match(box('pro').everythingIn ?? '', /^Everything in Free/)
})

test('the amounts are the ones the site applies', () => {
  const statements = row('Company statements')
  assert.deepEqual([statements.visitor, statements.free], [yearsText(HISTORY_YEARS.anonymous), yearsText(HISTORY_YEARS.free)])
  assert.equal(HISTORY_YEARS.subscription, null)
  assert.deepEqual([statements.pro, statements.premium], [yearsText('all'), yearsText('all')])
  assert.equal(row('Long term, Income and Short term').pro, `Top ${PICK_FULL_LIST}`)
  assert.ok(ROWS.some(({ label }) => label === `Weekly top ${WEEKLY_CUT_SIZE} in one sector`))
  // The site holds no copy of these two to compare with, so they are written here.
  const cells = (label: string) => COLUMNS.map((column) => row(label)[column])
  assert.deepEqual(cells('Company and fund pages a day'), ['150', '400', '2,000', '2,000'])
  assert.deepEqual(cells('Watchlist'), [null, true, true, true])
})

test('Free costs nothing, each paid plan has its price a month, and none is sold', () => {
  assert.deepEqual(PLAN_BOXES.map(({ id, price, period }) => [id, price, period]), [['free', '€0', undefined], ['pro', '€3.99', 'a month'], ['premium', '€9.99', 'a month']])
  // The words stand in every paid box, whoever reads.
  assert.match(readRepoFile('components/plans/PlansReader.tsx'), /if \(id !== 'free'\) return <p className=\{styles\.closed\}>\{NOT_ON_SALE\}<\/p>/)
  assert.match(NOT_ON_SALE, /^Not on sale/)
})

test('the words are plain: no semicolon, no dash as punctuation, no promise', () => {
  const prose = scanCopy('components/plans/words.ts').strings.filter(isProse)
  assert.ok(prose.length > 40, 'the words were not found')
  for (const { text } of prose) assert.doesNotMatch(text, /[;!–—]|\s-\s|\b(?:soon|coming|best|unlock|will)\b/i)
})

/* ---------- The page and its sample ---------- */

test('/pricing draws the page for the reader’s own session, under one name', () => {
  const source = readRepoFile('app/(marketing)/pricing/page.tsx')
  assert.match(source, /<PlansPage \/>/, 'a `plan` is for the sample only')
  assert.match(source, /<TrackEventOnMount eventName="view_pricing" \/>/)
  assert.match(source, /title: PAGE_TITLE,/)
  assert.match(source, new RegExp(`description: '[^']*${PLAN_BOXES[1].name} and ${PLAN_BOXES[2].name} are ${NOT_ON_SALE.toLowerCase()}\\.'`))
  assert.deepEqual(FOOTER_LINKS.filter(({ href }) => href === '/pricing').map(({ label }) => label), [PAGE_TITLE])
})

test('the sample draws the same page, and is refused on Vercel production', () => {
  const source = readRepoFile('app/(marketing)/qa/plans/page.tsx')
  assert.match(source, /import PlansPage from '@\/components\/plans\/PlansPage'/)
  // The refusal comes before the page reads or draws anything.
  assert.match(source, /export default (?:async )?function \w+\([^\n]*\) \{\n {2}if \(!stateGalleryEnabled\(\)\) notFound\(\)/)
  assert.match(source, /robots: \{ index: false, follow: false \}/)
  assert.match(source, /export const dynamic = 'force-dynamic'/)
})
