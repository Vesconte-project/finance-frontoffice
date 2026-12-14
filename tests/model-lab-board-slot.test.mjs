import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import * as JSXRuntime from 'react/jsx-runtime'
import { renderToStaticMarkup } from 'react-dom/server'

// ENG-890 U5: the composer's BoardSlot draws "Being built" only when its served link is absent.
// Renders the real component; the placeholders are stubbed to their data attributes.
function load(file, imports) {
  const code = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const exports = {}
  runInNewContext(code, { exports, require(name) { assert.ok(Object.hasOwn(imports, name), `Unexpected import: ${name}`); return imports[name] } }, { filename: file })
  return exports
}

const h = React.createElement
const BeingBuilt = ({ element, label, children }) => h('div', { 'data-being-built': element ?? 'true', 'data-label': label }, children)
const BeingBuiltCell = ({ element, subject }) => h('span', { 'data-being-built': element ?? 'true', 'data-size': 'cell' }, subject)
const BeingBuiltHead = ({ children }) => h('span', { 'data-being-built-head': '' }, children)

const board = load('lib/model-lab/board-elements.ts', {})
const slot = load('components/model-lab/composer/BoardSlot.tsx', {
  react: React,
  'react/jsx-runtime': JSXRuntime,
  '@/components/ui/BeingBuilt': { __esModule: true, default: BeingBuilt, BeingBuiltCell, BeingBuiltHead },
  '@/lib/model-lab/board-elements': board,
})
const BoardSlot = slot.default
const { ServedProvider } = slot

const chart = { kind: 'chart', label: 'Block', text: 'What will appear.', height: 200 }
const served = () => h('p', { 'data-served': '' }, 'served content')
const render = (props, payload) => renderToStaticMarkup(payload === undefined ? h(BoardSlot, props, served) : h(ServedProvider, { value: payload }, h(BoardSlot, props, served)))

/** The payload that serves exactly this link. */
function payloadOf(link) {
  if ('setting' in link) return board.servedPayload({ settings: [link.setting] })
  if ('route' in link) return board.servedPayload({ routes: [link.route] })
  if ('field' in link) return board.servedPayload({ fields: [link.field] })
  return board.servedPayload()
}

const composer = board.BOARD_PAGES.filter((p) => p.startsWith('composer-')).flatMap((p) => board.BOARD_ELEMENTS[p]).filter((e) => e.served)

test('an element whose served link is in the payload is drawn as its content, never as Being built', () => {
  const linked = composer.filter((e) => !('none' in e.served))
  assert.ok(linked.length >= 15, `found ${linked.length}`)
  for (const e of linked) {
    const html = render({ element: e.id, placeholder: chart }, payloadOf(e.served))
    assert.doesNotMatch(html, /data-being-built/, `${e.id} drawn as Being built while ${JSON.stringify(e.served)} is served`)
    assert.match(html, /data-served/, `${e.id} did not draw its content`)
  }
})

test('an element whose link is absent stands in place as Being built, with its id; a none link always does', () => {
  for (const e of composer) {
    const html = render({ element: e.id, placeholder: chart }, board.servedPayload())
    assert.match(html, new RegExp(`data-being-built="${e.id.replace('.', '\\.')}"`), `${e.id} not drawn as Being built when unserved`)
    assert.doesNotMatch(html, /data-served/)
  }
  const none = composer.filter((e) => 'none' in e.served)
  assert.ok(none.length >= 2)
  // Everything else served still leaves a none link Being built.
  const full = board.servedPayload({ settings: ['margin', 'model'], routes: ['settings'], fields: ['job.facts', 'features'] })
  for (const e of none) assert.match(render({ element: e.id, placeholder: chart }, full), /data-being-built/)
})

test('a part with its own link: a cell or a column head, served or not; an explicit payload wins', () => {
  const cell = { kind: 'cell', subject: 'Search settings for me', width: 110 }
  assert.match(render({ link: { setting: 'search' }, placeholder: cell }, board.servedPayload({ settings: ['search'] })), /data-served/)
  assert.match(render({ link: { setting: 'search' }, placeholder: cell }, board.servedPayload()), /data-size="cell"/)
  assert.match(render({ link: { field: 'job.facts' }, placeholder: { kind: 'head', text: 'Measure' } }, board.servedPayload()), /data-being-built-head/)
  // No provider: the slot's own payload decides.
  assert.match(render({ link: { field: 'dataset' }, payload: board.servedPayload({ fields: ['dataset'] }), placeholder: cell }), /data-served/)
  assert.match(render({ link: { field: 'dataset' }, payload: board.servedPayload(), placeholder: cell }, board.servedPayload({ fields: ['dataset'] })), /data-being-built/)
})

test('a slot with no link or no payload is an error, never a silent Being built', () => {
  assert.throws(() => render({ element: 'composer-job.ideas', placeholder: chart }, board.servedPayload()), /no served link/)
  assert.throws(() => render({ link: { field: 'dataset' }, placeholder: chart }), /no served payload/)
})
