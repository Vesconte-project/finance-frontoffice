import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as React from 'react'
import * as JSXRuntime from 'react/jsx-runtime'
import { renderToStaticMarkup } from 'react-dom/server'

// Renders the Lab frame primitives to markup; imports outside the file under test are
// stubbed or loaded from the real source, and an unlisted import fails the test.
function load(file, imports) {
  const code = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const exports = {}
  runInNewContext(code, { exports, require(name) { assert.ok(Object.hasOwn(imports, name), `Unexpected import: ${name}`); return imports[name] } }, { filename: file })
  return exports
}

const cn = (...args) => args.flat().filter((a) => typeof a === 'string' && a).join(' ')
const Link = ({ href, children, ...rest }) => React.createElement('a', { href, ...rest }, children)
const Tag = ({ children, className }) => React.createElement('span', { className }, children)
const render = (type, props) => renderToStaticMarkup(React.createElement(type, props))

const react = { react: React, 'react/jsx-runtime': JSXRuntime }
const frame = load('lib/model-lab/frame.ts', {})
const availability = load('lib/model-lab/availability.ts', {})
const AvailTag = load('components/model-lab/frame/AvailTag.tsx', {
  ...react, '@/lib/model-lab/availability': availability, '@/lib/model-lab/frame': frame, '@/lib/utils': { cn }, '../ui': { Tag },
}).default
const FamilyMark = load('components/model-lab/frame/FamilyMark.tsx', {
  ...react, '@/lib/model-lab/frame': frame, '@/lib/utils': { cn },
}).default
const StepRail = load('components/model-lab/frame/StepRail.tsx', {
  ...react, 'next/link': Link, 'lucide-react': { Check: () => React.createElement('svg', { 'data-tick': '' }) }, '@/lib/utils': { cn },
}).default

test('StepRail marks the current step, ticks earlier ones, and renders links when steps have an address', () => {
  const steps = [
    { key: 'job', label: 'Job', href: '/lab/new?step=job', value: 'Beat a benchmark' },
    { key: 'stocks', label: 'Stocks', href: '/lab/new?step=stocks' },
    { key: 'target', label: 'Target', href: '/lab/new?step=target' },
  ]
  const html = render(StepRail, { steps, current: 'stocks' })
  assert.match(html, /<nav aria-label="Steps"/)
  assert.equal(html.match(/aria-current="step"/g)?.length, 1)
  assert.match(html, /<a href="\/lab\/new\?step=stocks" aria-current="step"/)
  assert.equal(html.match(/<a href=/g)?.length, 3)
  assert.doesNotMatch(html, /<button/)
  // Only the step before the current one is done: one tick and one ", done".
  assert.equal(html.match(/data-tick/g)?.length, 1)
  assert.equal(html.match(/, done/g)?.length, 1)
  assert.match(html, /Beat a benchmark/)
})

test('StepRail without addresses renders native buttons, disabled until a handler is given', () => {
  const steps = [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }]
  const inert = render(StepRail, { steps, current: 'a' })
  assert.equal(inert.match(/<button type="button"/g)?.length, 2)
  assert.equal(inert.match(/disabled=""/g)?.length, 2)
  const live = render(StepRail, { steps, current: 'a', onSelect: () => {} })
  assert.doesNotMatch(live, /disabled=""/)
  assert.equal(live.match(/aria-current="step"/g)?.length, 1)
})

test('AvailTag draws each of the five tags once with its own ink shape and no action', () => {
  assert.equal(availability.AVAILABILITY_TAGS.length, 5)
  const shapes = []
  for (const tag of availability.AVAILABILITY_TAGS) {
    const html = render(AvailTag, { tag, reason: 'One line.' })
    assert.ok(html.includes(tag), tag)
    assert.doesNotMatch(html, /<(a|button)\b/, tag)
    assert.match(html, /title="One line\."/)
    assert.match(html, /<span class="sr-only">\. One line\.<\/span>/)
    assert.doesNotMatch(html, /var\(--(up|down|accent)\)/, tag)
    shapes.push(html.match(/data-shape="(\w+)"/)?.[1])
  }
  assert.deepEqual(shapes, ['dot', 'half', 'ring', 'diamond', 'square'])
})

test('FamilyMark puts the hue on the mark only and keeps the name in ink', () => {
  const html = render(FamilyMark, { family: 'Momentum' })
  assert.match(html, /data-family="momentum"/)
  assert.equal(html.match(/var\(--fam-momentum\)/g)?.length, 1)
  assert.match(html, /<span aria-hidden="true" title="Momentum"[^>]*style="border-color:var\(--fam-momentum\)"/)
  // The name sits outside the mark, in the primary ink class.
  assert.match(html, /^<span class="[^"]*text-content-primary/)
  assert.match(html, /<span class="min-w-0 truncate">Momentum<\/span>/)
  // A named child keeps the family for assistive technology; an unknown family is drawn in ink.
  const named = render(FamilyMark, { family: 'Volatility', shape: 'dot', children: 'Calm score' })
  assert.match(named, /data-family="calm"/)
  assert.match(named, /<span class="sr-only">Volatility: <\/span>Calm score/)
  assert.match(named, /style="background:var\(--fam-calm\)"/)
  // A named pair (Compare): A is ink, B the accent; the family's hue is not used.
  const a = render(FamilyMark, { family: 'Beat', tone: 'ink', children: 'A' })
  const b = render(FamilyMark, { family: 'Beat', tone: 'accent', children: 'B' })
  assert.match(a, /data-family="ink"[\s\S]*border-color:var\(--text\)/)
  assert.match(b, /data-family="accent"[\s\S]*border-color:var\(--color-accent\)/)
  const unknown = render(FamilyMark, { family: 'Macro' })
  assert.match(unknown, /data-family="ink"/)
  assert.doesNotMatch(unknown, /--fam-/)
})
