import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'
import test from 'node:test'
import ts from 'typescript'
import { INSTRUMENT_KINDS, type InstrumentKind } from '../lib/instruments/kinds'

/** A page of an instrument is sent the code of the tab it draws, and of no other. */

const FOLDER = 'components/instruments/tabs', read = (file: string) => readFileSync(file, 'utf8')
const PLACES = ['countries', 'yields', 'central-banks', 'currencies', 'commodities', 'indices', 'crypto', 'credit', 'economy'] as const
/** The files of the routes. A fund is on the routes of a company. */
const ROUTES = [...PLACES.flatMap((place) => [`app/(app)/${place}/[slug]/layout.tsx`, `app/(app)/${place}/[slug]/[[...tab]]/page.tsx`]), 'app/(app)/stocks/[ticker]/page.tsx', 'app/(app)/stocks/[ticker]/holdings/page.tsx', 'app/(app)/stocks/[ticker]/layout.tsx']

function fileOf(from: string, name: string): string | null {
  const base = name.startsWith('@/') ? name.slice(2) : name.startsWith('.') ? normalize(join(dirname(from), name)) : null
  return base === null ? null : [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((path) => /\.tsx?$/.test(path) && existsSync(path) && statSync(path).isFile()) ?? null
}
/** What a file names: `now` comes with it, `later` is fetched when it is needed. Types are neither. */
function named(file: string): { now: string[]; later: string[] } {
  const now: string[] = [], later: string[] = [], source = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      const names = ts.isImportDeclaration(node) ? node.importClause?.namedBindings : node.exportClause
      const typed = ts.isImportDeclaration(node) ? node.importClause?.isTypeOnly || (!node.importClause?.name && names && ts.isNamedImports(names) && names.elements.every((one) => one.isTypeOnly)) : node.isTypeOnly
      if (node.moduleSpecifier && !typed) now.push((node.moduleSpecifier as ts.StringLiteral).text)
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) later.push((node.arguments[0] as ts.StringLiteral).text)
    ts.forEachChild(node, visit)
  }
  visit(source)
  return { now, later }
}
/** Every file that comes with `starts`, and every package they name; with `all`, what they fetch later too. */
function reached(starts: readonly string[], all = false) {
  const files = new Set(starts), packages = new Set<string>(), left = [...starts]
  for (let file = left.pop(); file; file = left.pop()) {
    const { now, later } = named(file)
    for (const name of all ? [...now, ...later] : now) {
      const next = fileOf(file, name)
      if (next && !files.has(next)) { files.add(next); left.push(next) } else if (!next && !/^[@.]\//.test(name)) packages.add(name)
    }
  }
  return { files, packages }
}

/** Each kind's own list of blocks, with the code that each is in. */
const LISTS = readdirSync(FOLDER).filter((name) => name.endsWith('.tsx') && name !== 'tab-code.tsx').map((name) => ({ kind: name.slice(0, -4), file: `${FOLDER}/${name}`, codes: [...new Set(named(`${FOLDER}/${name}`).later.map((path) => fileOf(`${FOLDER}/${name}`, path)!))] }))

test('no route of an instrument carries the blocks of a tab: each comes when its tab is drawn', () => {
  assert.ok(ROUTES.every((file) => existsSync(file)))
  const { files } = reached(ROUTES)
  assert.ok(LISTS.every(({ file }) => files.has(file)), 'the routes were not followed')
  const blocks = LISTS.flatMap(({ codes }) => codes.flatMap((code) => (code.startsWith(FOLDER) ? named(code).now.map((path) => fileOf(code, path)!) : [code])))
  assert.ok(blocks.length > 60)
  assert.deepEqual([...new Set(blocks)].filter((file) => files.has(file)), [])
})

test('the code of a tab brings none of another tab’s own', () => {
  for (const { kind, codes } of LISTS) for (const code of codes) assert.deepEqual([...reached([code]).files].filter((file) => file !== code && LISTS.some((list) => list.file === file || list.codes.includes(file))), [], `${kind} ${code}`)
})

test('a tab is fetched ahead by what draws it, whatever its kind', () => {
  assert.deepEqual(LISTS.map(({ kind }) => kind).sort(), Object.keys(INSTRUMENT_KINDS).filter((kind) => kind !== 'company').sort())
  for (const { kind, file } of LISTS) {
    const text = read(file), lines = text.split('\n').filter((line) => line.startsWith('export ') && !line.startsWith('export const TabCode = '))
    // The frame of the page has the tab it is opened on, each by the code of its own blocks.
    const tabs = [...text.matchAll(/^  '?([a-z-]+)'?: dynamic\(ofTab\('([a-z-]+)', '([a-z-]+)', \(\) => import\('\.\/([a-z-]+)'\)\.then\(\(tab\) => tab\.Here\)\)\),$/gm)]
    assert.deepEqual(tabs.map(([, key, of, same, path]) => [key, of, same, path]), [...new Set(lines.map((line) => /ofTab\('[a-z-]+', '([a-z-]+)'/.exec(line)![1]))].map((key) => [key, kind, key, `${kind}-${key}`]), file)
    for (const line of lines) {
      // Its `import()` has to be written inside `dynamic()`, or the page is sent without asking for the code of its tab.
      const [, name, of, key, path, picked] = /^export const (\w+) = dynamic\(ofTab\('([a-z-]+)', '([a-z-]+)', \(\) => import\('(.+)'\)\.then\(\(tab\) => tab\.(\w+)\)\)\)$/.exec(line) ?? assert.fail(line)
      assert.equal(of, kind, name)
      assert.ok(INSTRUMENT_KINDS[kind as InstrumentKind].tabs.some((tab) => tab.key === key), `${name}: ${key}`)
      assert.ok(path.endsWith(`/${kind}-${key}`), `${name}: ${path}`)
      assert.ok(picked)
    }
  }
})

test('nothing of an instrument page brings an animation library', () => {
  const { packages } = reached(ROUTES.filter((file) => !file.includes('/stocks/')), true)
  assert.ok(packages.has('lenis') || packages.has('lucide-react'), 'the packages were not read')
  assert.deepEqual([...packages].filter((name) => /^(framer-motion|motion|gsap)(\/|$)/.test(name)), [])
})

test('the tab a page is opened on is fetched with the first scripts, and no other', async () => {
  const site = globalThis as unknown as { window?: unknown }, fetched: string[] = []
  const { ofTab, fetchTab } = await import('../components/instruments/tabs/fetch-tab')
  const know = (path: string, kind: InstrumentKind, keys: readonly string[]) => {
    site.window = { location: { pathname: path, search: '' } }
    fetched.length = 0
    for (const key of keys) ofTab(kind, key, async () => { fetched.push(`${kind}/${key}`) })
    return [...fetched]
  }
  try {
    assert.deepEqual(know('/countries/portugal', 'country', ['overview', 'companies']), ['country/overview'])
    assert.deepEqual(know('/yields/italy/curve', 'yields', ['overview', 'curve']), ['yields/curve'])
    // Another kind's page, a drawn page of the gallery and a company, which shares its address with the funds.
    assert.deepEqual(know('/yields/italy', 'credit', ['overview']), [])
    assert.deepEqual(know('/qa/instruments/crypto', 'crypto', ['overview']), [])
    assert.deepEqual(know('/stocks/AAPL', 'fund', ['overview', 'holdings']), [])
    fetchTab('fund', 'holdings')
    fetchTab('fund', 'nothing')
    assert.deepEqual(fetched, ['fund/holdings'])
  } finally { delete site.window }
})

/** The milliseconds go by, a second at a time, with what was waiting for each. */
async function pass(timers: { tick: (ms: number) => void }, seconds: number) {
  for (let second = 0; second < seconds; second += 1) { for (let turn = 0; turn < 8; turn += 1) await null; timers.tick(1_000) }
  for (let turn = 0; turn < 8; turn += 1) await null
}

test('a block whose code is here is drawn at once, and one that did not come is asked for again', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { ofTab } = await import('../components/instruments/tabs/fetch-tab')
  let asked = 0
  const ask = ofTab('fund', 'cost', async () => { asked += 1; if (asked === 1) throw new Error('offline'); return 'drawn' })
  const first = ask()
  assert.equal(ask(), first, 'asked for once by all who wait for it')
  await pass(t.mock.timers, 1)
  assert.equal(await first, 'drawn')
  // As React and `dynamic()` read it: within the call, and through one more step.
  const seen: string[] = []
  ask().then((block) => ({ default: block })).then(({ default: block }) => { seen.push(block) })
  assert.deepEqual(seen, ['drawn'])
  assert.equal(await ask(), 'drawn')
  assert.equal(asked, 2)
})

test('code that does not come twice has failed, and the next who asks begins again', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { ofTab } = await import('../components/instruments/tabs/fetch-tab')
  let asked = 0
  const ask = ofTab('fund', 'gone', async () => { asked += 1; if (asked < 4) throw new Error(`offline ${asked}`); return 'drawn' })
  const first = assert.rejects(ask(), /offline 2/)
  await pass(t.mock.timers, 1)
  await first
  assert.equal(asked, 2)
  const second = ask()
  await pass(t.mock.timers, 1)
  assert.equal(await second, 'drawn')
})

test('the tab a page was opened on is asked for while the reader is there, and has failed once they ask for something else of it', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const site = globalThis as unknown as { window?: { location: { pathname: string; search: string; href: string } } }
  site.window = { location: { pathname: '/yields/italy/curve', search: '', href: 'https://site.example/yields/italy/curve' } }
  try {
    const { ofTab } = await import('../components/instruments/tabs/fetch-tab'), { countNavigation } = await import('../lib/navigation-start')
    let asked = 0, ended = ''
    ofTab('yields', 'curve', async () => { asked += 1; throw new Error('offline') })().catch(() => { ended = 'failed' })
    await pass(t.mock.timers, 20)
    assert.equal(ended, '')
    assert.ok(asked > 3 && asked < 8, `${asked} times`)
    // On the way to another tab, this one says nothing more.
    countNavigation('/yields/italy')
    await pass(t.mock.timers, 20)
    assert.equal(ended, '')
    countNavigation('/yields/italy/curve?maturity=2y')
    await pass(t.mock.timers, 0)
    assert.equal(ended, 'failed')
  } finally { delete site.window }
})

test('once what the server sent is gone, code that does not come has failed without the patience for it', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const site = globalThis as unknown as { window?: { location: { pathname: string; search: string } } }
  site.window = { location: { pathname: '/yields/spain/curve', search: '' } }
  try {
    const { ofTab, serverTabGone } = await import('../components/instruments/tabs/fetch-tab')
    let ended = ''
    serverTabGone()
    ofTab('yields', 'curve', async () => { throw new Error('offline') })().catch(() => { ended = 'failed' })
    await pass(t.mock.timers, 0)
    assert.equal(ended, '')
    await pass(t.mock.timers, 1)
    assert.equal(ended, 'failed')
  } finally { delete site.window }
})
