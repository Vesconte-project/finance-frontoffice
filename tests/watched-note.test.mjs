import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

/* The note under the watchlist, drawn as the site draws it. Its height in a browser is in e2e/watchlist.spec.ts. */

const packages = createRequire(import.meta.url)
const loaded = new Map()
function load(file) {
  if (loaded.has(file)) return loaded.get(file)
  const exports = {}
  loaded.set(file, exports)
  const code = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText
  const require = (name) => {
    const base = name.startsWith('@/') ? name.slice(2) : name.startsWith('.') ? path.join(path.dirname(file), name) : null
    if (!base) return packages(name)
    if (base.endsWith('.module.css')) return { default: new Proxy({}, { get: (_, key) => String(key) }) }
    return load([`${base}.tsx`, `${base}.ts`].find((candidate) => existsSync(candidate)) ?? assert.fail(`${file} imports ${name}`))
  }
  runInNewContext(code, { exports, require, process: { env: {} }, console, Intl }, { filename: file })
  return exports
}
const Note = load('components/watched/Note.tsx').default
const draw = (sources) => renderToStaticMarkup(React.createElement(Note, { figures: 2, order: { by: 'added' }, sources }))
const textOf = (html) => html.replace(/<[^>]+>/g, '').trim()
const OWN = 'You chose the figures. We own shares in at least one company shown on this site.'

test('while the figures load the note keeps the room of the sentence on their sources, without its words', () => {
  assert.equal(textOf(draw(['filings', 'yahoo'])), `${OWN} Figures from company filings and Yahoo Finance.`)
  assert.equal(textOf(draw(null)), OWN)
  assert.match(draw(null), /data-room="Figures from company filings and Yahoo Finance\."/)
  // With the figures here, or when they did not come, there is no room to keep.
  for (const sources of [['filings', 'yahoo'], ['Another source'], []]) assert.doesNotMatch(draw(sources), /data-room/)
  assert.equal(textOf(draw([])), OWN)
})
