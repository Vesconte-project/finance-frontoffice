import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

/* What the site puts between Clerk and its provider (components/auth/SignInInTurn.tsx), with a sign-in of our own. */

let inTransition = false
const MODULES = {
  react: { startTransition: (act) => { inTransition = true; act(); inTransition = false }, useLayoutEffect: (effect) => effect() },
  '@clerk/nextjs': {},
}
const exported = {}
new Function('exports', 'require', ts.transpileModule(readFileSync('components/auth/SignInInTurn.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText)(exported, (name) => MODULES[name])
/** The component drawn with a sign-in, as the provider's first child. */
function drawnWith(clerk) {
  MODULES['@clerk/nextjs'].useClerk = () => clerk
  exported.default()
  return clerk
}
function signIn() {
  const told = new Map(), asked = []
  return {
    asked, say: (event, what) => { for (const tell of told.get(event) ?? []) tell(what) }, listeners: (event) => told.get(event) ?? [],
    on: (event, tell, options) => { told.set(event, [...(told.get(event) ?? []), tell]); if (options?.notify) tell('ready') },
    off: (event, tell) => { told.set(event, (told.get(event) ?? []).filter((one) => one !== tell)) },
    addListener: (tell, options) => { asked.push(options); return () => 'ended' },
  }
}

test('the state of the sign-in is told in a transition, and once', () => {
  const clerk = drawnWith(signIn()), heard = [], tell = (status) => heard.push([status, inTransition])
  clerk.on('status', tell)
  clerk.say('status', 'ready')
  assert.deepEqual(heard, [['ready', true]])
  // The sign-in hands over what it was given to its script, which tells it at once.
  const [given] = clerk.listeners('status')
  clerk.off('status', given)
  clerk.on('status', given, { notify: true })
  assert.deepEqual(heard, [['ready', true], ['ready', true]])
})

test('one that stops listening hears nothing more, and hears again when it comes back', () => {
  const clerk = drawnWith(signIn()), heard = [], tell = (status) => heard.push(status)
  clerk.on('status', tell)
  clerk.off('status', tell)
  clerk.say('status', 'loading')
  assert.deepEqual([heard, clerk.listeners('status')], [[], []])
  clerk.on('status', tell)
  clerk.say('status', 'ready')
  assert.deepEqual(heard, ['ready'])
  // Drawn again, with the same sign-in: nobody is told twice.
  drawnWith(clerk)
  clerk.say('status', 'degraded')
  assert.deepEqual(heard, ['ready', 'degraded'])
})

test('another event, and a sign-in without these ways in, are left as they are', () => {
  const clerk = drawnWith(signIn()), heard = []
  clerk.on('other', (what) => heard.push([what, inTransition]))
  clerk.say('other', 'x')
  assert.deepEqual(heard, [['x', false]])
  for (const way of ['on', 'off', 'addListener']) {
    const without = { ...signIn(), [way]: undefined }, before = { ...without }
    assert.deepEqual(drawnWith(without), before)
  }
})

test('who listens for the reader is told as soon as it is known, and can stop', () => {
  const clerk = drawnWith(signIn())
  assert.equal(clerk.addListener(() => {}, { skipInitialEmit: true })(), 'ended')
  assert.deepEqual(clerk.asked, [undefined])
})
