import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'
import { classifyChanges as classify, readers } from '../scripts/ci-scope.mjs'

const TREE = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean), text = (file) => readFileSync(file, 'utf8')
/** This repository as it is, and one made of these texts. */
const asks = readers(TREE, text), among = (texts) => readers(Object.keys(texts), (file) => texts[file])
const classifyChanges = (files, before, after) => classify(files, before, after, asks)
const ALL = { verify: true, build: true, browser: true }, TESTS_ALONE = { verify: true, build: false, browser: false }

test('robots/sitemap and unit-test-list edits require verify/build without UI browsing', () => {
  assert.deepEqual(classifyChanges(['app/robots.ts', 'app/sitemap.ts', 'lib/crawl-policy.ts', 'tests/crawl-policy.test.ts', 'docs/operations/crawl-policy.md', 'package.json'],
    { dependencies: { next: '16' }, scripts: { test: 'old', build: 'next build' } },
    { dependencies: { next: '16' }, scripts: { test: 'new', build: 'next build' } }),
  { verify: true, build: true, browser: false })
})

test('mixing metadata with any UI path retains complete candidate QA', () => {
  for (const file of ['app/layout.tsx', 'assistant-frame/frame.mjs', 'app/(app)/stocks/[ticker]/page.tsx', 'components/Header.tsx', 'hooks/use-x.ts', 'public/hero.png', 'e2e/fixtures/ticker.mjs']) {
    assert.deepEqual(classifyChanges(['app/robots.ts', file]), { verify: true, build: true, browser: true }, file)
  }
})

test('dependency, build and harness changes cannot escape browser QA', () => {
  for (const file of ['package-lock.json', '.npmrc', 'next.config.ts', 'playwright.config.ts', 'proxy.ts', 'instrumentation-client.ts', 'vercel.json',
    'scripts/ci-scope.mjs', 'scripts/e2e-backend-stub.mjs', 'scripts/check-browser-qa.mjs',
    '.github/workflows/frontend-qa.yml', '.github/workflows/ci.yml']) {
    assert.equal(classifyChanges([file]).browser, true, file)
  }
  for (const next of [{ dependencies: { next: '17' } }, { scripts: { build: 'different' } }, { scripts: { 'qa:browser': 'different' } }]) {
    assert.equal(classifyChanges(['package.json'], {}, next).browser, true)
  }
  assert.equal(classifyChanges(['package.json'], undefined, {}).browser, true)
  assert.equal(classifyChanges(['package.json'], {}, undefined).browser, true)
})

test('unit tests keep verification and documentation needs no runtime check', () => {
  assert.deepEqual(classifyChanges(['tests/retry-policy.test.ts', 'scripts/country-outlines.mjs']), TESTS_ALONE)
  assert.deepEqual(classifyChanges(['README.md', 'docs/qa/browser-qa.md']), { verify: false, build: false, browser: false })
  assert.deepEqual(TREE.filter((file) => /^docs\/|^[^/]+\.md$/.test(file) && asks(file)), [], 'no document is taken for a file that a page reads')
})

test('a file of lib that a route reads through others asks for the browser: the files of PR 414', () => {
  assert.deepEqual(classifyChanges(['lib/instruments/without-figures.ts', 'tests/ticker-index-route.test.ts']), ALL)
})

test('what the pages for robots alone read asks for a build and no browser', () => {
  assert.deepEqual(classifyChanges(['lib/crawl-policy.ts']), { verify: true, build: true, browser: false })
})

test('a file is followed through each way to name it, and one that no page reads is left out', () => {
  const found = among({
    'app/page.tsx': "import { a } from '@/lib/a'\nconst late = () => import('../lib/late')\nimport '../lib/plain.js'\nread('','@/lib/after-empty')",
    'proxy.ts': "export * from './lib/folder'", 'e2e/one.spec.ts': "readFileSync('lib/by-path.json')",
    'lib/a.ts': 'import type { B } from "./b"', 'lib/b.ts': "import './a'", 'lib/late.tsx': "require('../data/rows.csv')", 'lib/plain.ts': '', 'lib/after-empty.ts': '',
    'lib/folder/index.ts': "import json from './words.json' with { type: 'json' }", 'lib/folder/words.json': '{}', 'lib/by-path.json': '{}', 'data/rows.csv': '',
    'lib/unread.ts': "import './only-by-unread'", 'lib/only-by-unread.ts': '', 'tests/unread.test.ts': "import '../lib/unread'",
  })
  for (const file of ['lib/a.ts', 'lib/b.ts', 'lib/late.tsx', 'lib/plain.ts', 'lib/after-empty.ts', 'lib/folder/index.ts', 'lib/folder/words.json', 'lib/by-path.json', 'data/rows.csv']) assert.equal(found(file), 'browser', file)
  for (const file of ['lib/unread.ts', 'lib/only-by-unread.ts', 'tests/unread.test.ts']) assert.equal(found(file), null, file)
  assert.deepEqual(classify(['lib/unread.ts'], undefined, undefined, found), TESTS_ALONE)
})

test('a file that is gone asks for the browser, unless it was a unit test or a document', () => {
  for (const file of ['lib/gone.ts', 'data/gone.csv', 'tests/fixtures/gone.json']) assert.deepEqual(classifyChanges([file]), ALL, file)
  assert.deepEqual(classifyChanges(['tests/gone.test.ts']), TESTS_ALONE)
  assert.deepEqual(classifyChanges(['docs/gone.md']), { verify: false, build: false, browser: false })
})

test('every file that TypeScript finds from the pages, the routes and the browser tests asks for the browser', () => {
  const { options } = ts.parseJsonConfigFileContent(JSON.parse(text('tsconfig.json')), ts.sys, '.'), all = new Set(TREE), source = /\.[cm]?[jt]sx?$/
  const found = new Set(TREE.filter((file) => source.test(file) && /^(app|components|hooks|e2e|assistant-frame)\/|^(proxy|instrumentation|instrumentation-client|next\.config|playwright\.config)\.ts$/.test(file) && asks(file) === 'browser'))
  for (const file of found) if (source.test(file)) for (const { fileName } of ts.preProcessFile(text(file), true, true).importedFiles) {
    const target = ts.resolveModuleName(fileName, resolve(file), options, ts.sys).resolvedModule, path = target && relative('.', target.resolvedFileName)
    if (all.has(path)) found.add(path)
  }
  assert.ok([...found].filter((file) => file.startsWith('lib/')).length > 100, 'the files of lib are found')
  assert.deepEqual([...found].filter((file) => asks(file) !== 'browser'), [])
})
