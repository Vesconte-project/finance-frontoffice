import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'
import test from 'node:test'
import ts from 'typescript'
import { blocksOf, BEING_BUILT, builtTabs, COST_OF_LIVING_ELSEWHERE, COUNTRIES_BEING_BUILT, INDEX_IN_POINTS, named, type BeingBuiltKind } from '../lib/instruments/being-built'
import { INSTRUMENT_KINDS } from '../lib/instruments/kinds'
import { KINDS_READ, WITHOUT_FIGURES } from '../lib/instruments/without-figures'
import { examplePages } from './fixtures/example-pages'

/** FV-140: a page without figures says «Being built» in the place of each block, and an invented figure is only in the gallery. */

const filesIn = (folder: string): string[] => readdirSync(folder, { withFileTypes: true })
  .flatMap((entry) => (entry.isDirectory() ? filesIn(`${folder}/${entry.name}`) : /\.tsx?$/.test(entry.name) ? [`${folder}/${entry.name}`] : []))

/** The file of this repository an import names, or null for a package or a stylesheet. */
function fileOf(from: string, name: string): string | null {
  const base = name.startsWith('@/') ? name.slice(2) : name.startsWith('.') ? normalize(join(dirname(from), name)) : null
  if (base === null) return null
  return [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].find((path) => /\.tsx?$/.test(path) && existsSync(path) && statSync(path).isFile()) ?? null
}

const invented = (file: string) => file.startsWith('lib/instruments/examples/') || file.startsWith('components/instruments/examples/') || file.startsWith('lib/qa/')
/** `app/(app)/qa/...` and `app/(marketing)/qa/...` are the gallery, which is not on production. */
const gallery = (file: string) => /^app\/(\([^)]+\)\/)?qa\//.test(file)

/** Every file reached from `starts`, each with the file that asked for it. */
function reached(starts: readonly string[]): Map<string, string | null> {
  const from = new Map<string, string | null>(starts.map((file) => [file, null])), left = [...starts]
  for (let file = left.pop(); file; file = left.pop()) {
    for (const { fileName } of ts.preProcessFile(readFileSync(file, 'utf8'), true, true).importedFiles) {
      const next = fileOf(file, fileName)
      if (next && !from.has(next)) { from.set(next, file); left.push(next) }
    }
  }
  return from
}

test('nothing outside the gallery reaches an invented figure', () => {
  const all = [...filesIn('app'), ...['proxy.ts', 'instrumentation.ts', 'instrumentation-client.ts'].filter((file) => existsSync(file))]
  const from = reached(all.filter((file) => !gallery(file)))
  assert.ok(from.size > 500, 'the imports were not followed')
  const way = (file: string): string => { const before = from.get(file); return before ? `${way(before)} > ${file}` : file }
  assert.deepEqual([...from.keys()].filter(invented).map(way), [])
  assert.ok([...reached(all.filter(gallery)).keys()].some((file) => file.startsWith('lib/instruments/examples/')), 'the gallery draws the examples')
})

const KINDS = Object.keys(BEING_BUILT) as BeingBuiltKind[]
const TABS = [...KINDS.flatMap((kind) => Object.entries(BEING_BUILT[kind]).map(([key, tab]) => ({ where: `${kind} ${key}`, tab }))), { where: 'countries', tab: COUNTRIES_BEING_BUILT }, { where: 'index in points', tab: INDEX_IN_POINTS }, { where: 'cost of living elsewhere', tab: { ...COST_OF_LIVING_ELSEWHERE, chapters: [] } }, { where: 'unemployment of the euro area', tab: { lead: [], chapters: builtTabs('macro', 'euro-area-unemployment').overview.chapters.slice(BEING_BUILT.macro.overview.chapters.length) } }]

test('every instrument without figures has the blocks of its kind, on tabs the kind has', () => {
  for (const { id, kind } of WITHOUT_FIGURES) assert.ok(Object.hasOwn(BEING_BUILT, kind), id)
  assert.deepEqual([...KINDS, 'company', 'fund'].sort(), Object.keys(INSTRUMENT_KINDS).sort(), 'a kind the list can name without figures has a description')
  // The page of an indicator is real, so it has no drawn one.
  for (const kind of KINDS.filter((kind) => kind !== 'macro')) {
    const drawn = examplePages()[kind]
    assert.ok(drawn, `${kind} has no drawn page`)
    const wanted = new Set(Object.values(drawn.pages).flat())
    // Its page is real, so it has no drawn one either.
    if (kind === 'country') wanted.add('property').add('cost-of-living')
    assert.deepEqual(Object.keys(BEING_BUILT[kind]), INSTRUMENT_KINDS[kind].tabs.map(({ key }) => key).filter((key) => wanted.has(key)), kind)
  }
})

test('the search says a kind is being built for as long as its page asks for no figure', () => {
  const folder = 'components/instruments/pages', waiting = filesIn(folder).flatMap((file) => /^export default beingBuiltSource\('([a-z-]+)'\)$/m.exec(readFileSync(file, 'utf8'))?.[1] ?? [])
  assert.deepEqual(KINDS.filter((kind) => !KINDS_READ.includes(kind)).sort(), waiting.sort())
})

/** The maturity a government bond or a rate is named by is a name, and so is the size of the falls that a block counts. Any other digit would read as a figure. */
const withoutNames = (text: string) => text.replace(/\b(1|10)-year\b/gi, '').replace(/^Falls of 20% or more /, '')

test('each block says in one short sentence what the reader will see, and no figure', () => {
  const ids = new Map<string, string>()
  for (const { where, tab } of TABS) {
    const blocks = blocksOf(tab)
    assert.ok(blocks.length > 0, where)
    const chapters = tab.chapters.flat().map(({ id }) => id)
    assert.equal(new Set(chapters).size, chapters.length, `${where}: two chapters with one id`)
    for (const { title, says, height } of blocks) {
      const at = `${where}, ${title}`
      assert.doesNotMatch(withoutNames(`${title} ${says}`), /\d/, at)
      assert.match(says, /^[A-Z][^.!?]*\.$/, `${at}: one sentence`)
      assert.ok(says.split(/\s+/).length <= 20, `${at}: ${says.split(/\s+/).length} words`)
      assert.doesNotMatch(says, /\b(soon|yet|backend|data|served|coming|being|page|here|below|above)\b/i, `${at}: what, never why or when`)
      assert.ok(height.wide >= 130 && height.wide <= 320 && height.phone >= 130 && height.phone <= 220, `${at}: where every block waits, none is kept at its full height`)
      assert.equal(ids.get(says) ?? at, at, `${at} says the same as ${ids.get(says)}`)
      ids.set(says, at)
    }
  }
})

test('a title takes the name of the instrument', () => {
  assert.equal(named('{name} in storage', 'Crude oil'), 'Crude oil in storage')
  assert.equal(named('Producing countries', 'Gold'), 'Producing countries')
})
