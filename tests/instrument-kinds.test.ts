import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { instrumentHref, readInstrumentPath, tabNameAt, type PageKind } from '../lib/instruments/href'
import { INSTRUMENT_KINDS, type InstrumentKind } from '../lib/instruments/kinds'
import { tabsOf, type InstrumentContent } from '../lib/instruments/page'
import { tabHref, tabKeyFromPath, tabsInRow } from '../lib/research-tabs'
import { surfaceOf } from '../lib/surfaces'

test('every page opens on Overview, and no tab repeats inside a page', () => {
  for (const [kind, { tabs }] of Object.entries(INSTRUMENT_KINDS)) {
    assert.equal(tabs[0].key, 'overview', kind)
    assert.equal(new Set(tabs.map((tab) => tab.key)).size, tabs.length, kind)
  }
})

test('a page shows the tabs it draws, in its kind\'s order, the first at its own address', () => {
  const page = (kind: PageKind, drawn: readonly string[]): InstrumentContent => ({ identity: { kind, name: 'Qa', code: null, line: 'Qa', value: null, change: null }, tabs: Object.fromEntries(drawn.map((tab) => [tab, () => null])) })
  const keys = (content: InstrumentContent) => tabsOf(content).map((tab) => tab.key)
  assert.deepEqual(keys(page('fund', ['income', 'overview', 'holdings'])), ['overview', 'holdings', 'income'])
  assert.deepEqual(keys(page('commodity', ['supply-demand', 'not-a-tab'])), ['supply-demand'])
  const gold = tabsOf(page('commodity', ['supply-demand', 'companies']))
  assert.equal(tabHref(gold, '/commodities/gold', 'supply-demand'), '/commodities/gold')
  assert.equal(tabKeyFromPath(gold, '/commodities/gold', '/commodities/gold'), 'supply-demand')
  assert.equal(tabKeyFromPath(gold, '/commodities/gold', '/commodities/gold/companies'), 'companies')
  // A ticker typed in small letters is on the same tab.
  assert.equal(tabKeyFromPath(INSTRUMENT_KINDS.fund.tabs, '/stocks/QAF', '/stocks/qaf/holdings'), 'holdings')
})

test('one function writes every address', () => {
  assert.equal(instrumentHref('currency', 'euro'), '/currencies/euro')
  assert.equal(instrumentHref('currency', 'euro', 'rates'), '/currencies/euro/rates')
  assert.equal(instrumentHref('currency', 'euro', 'overview'), '/currencies/euro')
  assert.equal(instrumentHref('currency', 'euro', 'nothing'), '/currencies/euro')
  assert.equal(instrumentHref('fund', 'qaf', 'holdings'), '/stocks/QAF/holdings')
  const places = Object.entries(INSTRUMENT_KINDS).filter(([kind]) => kind !== 'company')
  for (const [kind, { basePath, tabs }] of places) for (const { key } of tabs) assert.equal(surfaceOf(instrumentHref(kind as PageKind, 'x', key)), 'public', `${basePath} ${key}`)
})

test('a tab that may have nothing joins the end of the row, and none that is there moves or goes', () => {
  const items = ['overview', 'holdings', 'exposure', 'income'].map((key) => ({ key, label: key }))
  const row = (said: Record<string, boolean>, here = 'overview') => tabsInRow(items, (key) => (key === 'overview' || key === 'holdings' ? true : said[key]), here).map(({ key }) => key)
  assert.deepEqual(row({}), ['overview', 'holdings'])
  // Income came first: it waits, or Exposure would push it aside.
  assert.deepEqual(row({ income: true }), ['overview', 'holdings'])
  assert.deepEqual(row({ income: true, exposure: true }), ['overview', 'holdings', 'exposure', 'income'])
  assert.deepEqual(row({ income: true, exposure: false }), ['overview', 'holdings', 'income'])
  assert.deepEqual(row({ income: false }), ['overview', 'holdings'])
  // The tab the reader is on is there from the start.
  assert.deepEqual(row({}, 'income'), ['overview', 'holdings', 'income'])
  assert.deepEqual(row({}, 'exposure'), ['overview', 'holdings', 'exposure'])
})

test('a tab is called by its name wherever the address alone says where the reader is', () => {
  const name = (pathname: string) => tabNameAt(readInstrumentPath(pathname)!)
  assert.equal(name('/stocks/QAF/holdings'), 'Holdings')
  assert.equal(name('/stocks/QAS/ownership'), 'Ownership & Capital')
  assert.equal(name('/stocks/QAS'), 'Overview')
  assert.equal(name('/stocks/QAS/profile'), 'Business')
  assert.equal(name('/indices/qa/value'), 'Earnings & value')
  assert.equal(name('/currencies/qa/value'), 'Value')
  // Kinds at one place: a key has one name.
  const names = new Map<string, string>()
  for (const { basePath, tabs } of Object.values(INSTRUMENT_KINDS)) for (const { key, label } of tabs) {
    assert.equal(names.get(`${basePath}/${key}`) ?? label, label)
    names.set(`${basePath}/${key}`, label)
  }
})

test('no file but `href.ts` writes or reads the address of an instrument by hand', () => {
  /** The places by their kind; the class of each page; and invented figures, whose addresses lead nowhere. */
  const own = new Set(['lib/instruments/kinds.ts', 'lib/surfaces.ts', ...readdirSync('lib/qa', { recursive: true, encoding: 'utf8' }).map((name) => `lib/qa/${name.replaceAll('\\', '/')}`)])
  const places = [...new Set(Object.values(INSTRUMENT_KINDS).map(({ basePath }) => basePath.slice(1)))].join('|')
  // As text, after another part of an address, or in a pattern. An address of the site's own API has `/api` before it, and a file of its code `@`.
  const byHand = new RegExp(`(?:['"\`=]|\\$\\{\\w+\\})/(?:${places})/|\\\\/(?:${places})\\\\/`)
  const found = ['app', 'components', 'hooks', 'lib'].flatMap((folder) => readdirSync(folder, { recursive: true, encoding: 'utf8' }).map((name) => `${folder}/${name.replaceAll('\\', '/')}`))
    .filter((file) => /\.tsx?$/.test(file) && !own.has(file))
    .flatMap((file) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, '')).split('\n').flatMap((line, at) => (byHand.test(line.replace(/(^|\s)\/\/ .*$/, '')) ? [`${file}:${at + 1} ${line.trim().slice(0, 120)}`] : [])))
  assert.deepEqual(found, [])
  for (const line of ["href={`/stocks/${ticker}`}", "'/stocks/' + ticker", "/^\\/stocks\\/([^/]+)/", '`${origin}/countries/${slug}`', '?redirect_url=/stocks/${ticker}']) assert.ok(byHand.test(line), line)
  for (const line of ["'@/components/stocks/Bar'", "'/api/stocks/x'", "'./stocks/x'", "'/countries'"]) assert.ok(!byHand.test(line), line)
})

test('a page of an instrument is made in one way: its route files only name its source and its tab', () => {
  const pages = '@/components/instruments/pages', route = '@/components/instruments/InstrumentRoute', app = 'app/(app)'
  const loading = "export { InstrumentLoading as default } from '@/components/instruments/InstrumentTabs'\n"
  const filesOf = (folder: string) => readdirSync(folder, { recursive: true, encoding: 'utf8' }).map((name) => name.replaceAll('\\', '/')).filter((name) => /\.\w+$/.test(name)).sort()
  const sourceIn = (text: string) => { const name = text.match(/^import source from '@\/components\/instruments\/pages\/([\w-]+)'$/m)?.[1]; assert.ok(name && existsSync(`components/instruments/pages/${name}.tsx`), text); return name }
  const all = Object.keys(INSTRUMENT_KINDS) as InstrumentKind[], places = new Map(all.map((kind) => [INSTRUMENT_KINDS[kind].basePath, all.filter((other) => INSTRUMENT_KINDS[other].basePath === INSTRUMENT_KINDS[kind].basePath)]))
  const folders: string[] = []
  for (const [place, kinds] of places) {
    const shared = kinds.length > 1, folder = `${app}${place}/${shared ? '[ticker]' : '[slug]'}`, read = (file: string) => readFileSync(`${folder}/${file}`, 'utf8')
    folders.push(`${folder}/`)
    const layout = read('layout.tsx'), source = sourceIn(layout)
    assert.equal(read('loading.tsx'), loading, folder)
    if (!shared) {
      assert.deepEqual(filesOf(folder), ['[[...tab]]/page.tsx', 'layout.tsx', 'loading.tsx'], folder)
      assert.equal(layout, `import { instrumentLayout } from '${route}'\nimport source from '${pages}/${source}'\n\nexport default instrumentLayout(source)\n`, folder)
      assert.equal(read('[[...tab]]/page.tsx'), `import type { Metadata } from 'next'\nimport { instrumentMetadata, instrumentPage, type InstrumentPageProps } from '${route}'\nimport source from '${pages}/${source}'\n\nexport async function generateMetadata({ params }: InstrumentPageProps): Promise<Metadata> {\n  const { title, ...rest } = await instrumentMetadata(source, params)\n  return { title, ...rest }\n}\n\nexport default instrumentPage(source)\n`, folder)
      continue
    }
    // Two kinds at one place: a file for each tab that either has, and none for a tab that is hidden.
    const first = INSTRUMENT_KINDS[kinds[0]!].tabs[0]!.key, keys = [...new Set(kinds.flatMap((kind) => INSTRUMENT_KINDS[kind].tabs.filter(({ hidden }) => !hidden).map(({ key }) => key)))]
    assert.deepEqual(filesOf(folder), ['layout.tsx', 'loading.tsx', ...keys.map((key) => (key === first ? 'page.tsx' : `${key}/page.tsx`))].sort(), folder)
    assert.equal(layout, `import { instrumentLayout, tickerMetadata } from '${route}'\nimport source from '${pages}/${source}'\n\nexport const generateMetadata = tickerMetadata\nexport default instrumentLayout(source)\n`, folder)
    for (const key of keys) {
      const own = INSTRUMENT_KINDS.company.tabs.some((tab) => tab.key === key), name = `Company${key.split('-').map((word) => word[0]!.toUpperCase() + word.slice(1)).join('')}`
      const file = key === first ? 'page.tsx' : `${key}/page.tsx`, text = read(file)
      assert.equal(text.replace("export const dynamic = 'force-dynamic'\n", ''), `${own ? `import ${name} from '${pages}/company-${key}'\n` : ''}import source from '${pages}/${source}'\nimport { tickerTab } from '${route}'\n\nconst tab = tickerTab(source, '${key}'${own ? `, ${name}` : ''})\nexport const generateMetadata = tab.metadata\nexport default tab.Page\n`, `${folder}/${file}`)
    }
  }
  // Nothing else under `app/` draws one, but the gallery, which is never on production.
  const others = filesOf('app').map((file) => `app/${file}`).filter((file) => /\.tsx?$/.test(file) && !folders.some((folder) => file.startsWith(folder)) && !file.startsWith(`${app}/qa/`))
  assert.deepEqual(others.filter((file) => /instruments\/(?:pages\/[\w-]+'|(?:Instrument(?:Route|Frame)|BandShell|CompanyBand)')/.test(readFileSync(file, 'utf8'))), [])
  assert.ok(others.length > 50)
})
