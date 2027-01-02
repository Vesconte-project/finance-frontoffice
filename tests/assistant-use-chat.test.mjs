import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'

const code = ts.transpileModule(readFileSync('components/assistant/useChat.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
const page = { context: { subject: 'company:QAS', noun: 'company', name: 'Qa Short Inc.', short: 'QAS', about: [] }, theme: 'light', destinations: [] }

/** The real hook over a made-up React and bridge. Each `draw` is a render with the state so far. */
function hook(props, served = [], connection = null) {
  const cells = []
  let cell = 0
  const keep = (value) => { const at = cell++; if (!(at in cells)) cells[at] = value(); return at }
  const seen = { bridge: undefined, shows: [], kept: connection, unkept: null, destroyed: 0, opens: 0, disconnected: 0, questions: [] }
  const modules = {
    react: {
      useCallback: (fn) => fn,
      useEffect: (run) => { run() },
      useRef: (current) => cells[keep(() => ({ current }))],
      useSyncExternalStore: (_subscribe, read) => read(),
      useState: (value) => { const at = keep(() => value); return [cells[at], (next) => { cells[at] = typeof next === 'function' ? next(cells[at]) : next }] },
    },
    '@clerk/nextjs': { useAuth: () => ({ userId: 'user_one', getToken: async () => 'fixture' }) },
    '@/lib/market-limit': {},
    '@/lib/assistant/connection': {
      readConnection: () => (seen.kept?.box && !seen.kept.stuck ? seen.kept : null), keptFor: () => seen.kept, connectionEnded: () => seen.kept?.box === null,
      subscribeConnection() {}, boxOf: () => seen.kept?.box ?? null, boxWas: (...of) => { seen.boxWas = of },
      keepConnection: (reader, made) => { seen.made = [reader, made]; if (made.box === null) seen.unkept = made; return made.box !== null },
      unkeptFor: () => seen.unkept, letGo: () => { seen.unkept = null }, disconnect: () => { seen.disconnected += 1; seen.kept = null; seen.unkept = null },
    },
    '@/lib/assistant/tools-client': {
      createToolsClient: () => ({ list: async () => ({ tools: served }) }), ToolsError: Error,
    },
    '@/lib/platform-client': { createPlatformClient: () => ({}) },
    './chat-bridge': { ChatBridge: class {
      state = { ready: false, connected: false }
      constructor(options) {
        seen.bridge = { ...options, onChange: (state) => { this.state = state; options.onChange(state) } }
      }
      update({ tools }) { if (tools) seen.tools = tools }
      show(view) { seen.shows.push(view) }
      open() { seen.opens += 1 }
      destroy() { seen.destroyed += 1 }
      ask(question) { seen.questions.push(question); return 'sent' }
    } },
    './frame/protocol': { looksLikeKey: () => false },
  }
  const exports = {}
  runInNewContext(code, { exports, window: { setTimeout, clearTimeout }, require: (name) => { assert.ok(Object.hasOwn(modules, name), `Unexpected import: ${name}`); return modules[name] } })
  const draw = () => { cell = 0; return exports.useChat({ origin: 'https://ai.site.example', container: { current: {} }, page, goTo: async () => 'done', openTest() {}, onLeft() {}, onShortLived() {}, onUnanswered() {}, onAgain() {}, onEscape() {}, ...props }) }
  /** Opens the conversation, up to its frame in the page. */
  const start = async () => { draw().start(); await settle() }
  return { draw, seen, start }
}
const settle = () => new Promise((resolve) => setImmediate(resolve))
const STATE = { ready: true, connected: true, view: 'talk', busy: false, outcome: null, height: 100 }
const KEPT = { box: 'box', until: Date.now() + 86_400_000, worksUntil: 1_800_000_000_000 }

test('Escape pressed inside the frame reaches the page', async () => {
  let escapes = 0
  const { seen, start } = hook({ onEscape: () => { escapes += 1 } })
  await start()
  seen.bridge.onEscape()
  assert.equal(escapes, 1)
})

test('the panel follows the step the frame draws, and asks it for its settings', async () => {
  const { draw, seen, start } = hook({})
  assert.equal(draw().view, null)
  await start()
  const state = { ready: true, connected: true, busy: false, outcome: null, height: 100 }
  seen.bridge.onChange({ ...state, view: 'settings' })
  assert.equal(draw().view, 'settings')
  draw().show('talk')
  assert.deepEqual(seen.shows, ['talk'])
})

test('the AI is offered the tools the backend lists, whichever they are, and the button of a prepared test reaches the page', async () => {
  const opened = []
  for (const served of [['company_brief', 'prepare_lab_test'], ['company_brief']]) {
    const { seen, start } = hook({ openTest: (link) => opened.push(link) }, served.map((name) => ({ name })))
    await start()
    seen.bridge.onChange({ ready: true, connected: true, view: 'talk', busy: false, outcome: null, height: 100 })
    await new Promise((resolve) => setImmediate(resolve))
    assert.deepEqual([...seen.tools], served)
    seen.bridge.openTest('v=1&c=5f2c1b')
  }
  assert.deepEqual(opened, ['v=1&c=5f2c1b', 'v=1&c=5f2c1b'])
})

test('without an address for the frame nothing starts', async () => {
  const { draw, seen, start } = hook({ origin: null }, [], KEPT)
  assert.equal(draw().returning, false)
  await start()
  assert.equal(seen.bridge, undefined)
})

test('a browser that is connected hands its box over, and a question asked before the frame answers waits for it', async () => {
  const { draw, seen, start } = hook({}, [{ name: 'company_brief' }], KEPT)
  assert.equal(draw().returning, true)
  await start()
  assert.equal(seen.bridge.box(), 'box')
  const outcome = draw().ask('Is it growing?')
  await settle()
  assert.equal(draw().waiting, true)
  assert.deepEqual(seen.questions, [])
  seen.bridge.onChange(STATE)
  assert.equal(await outcome, 'sent')
  assert.deepEqual([seen.questions, draw().waiting, draw().returning], [['Is it growing?'], false, false])
})

test('a box that did not open leaves the question with the reader', async () => {
  const { draw, seen, start } = hook({}, [], KEPT)
  await start()
  const outcome = draw().ask('Is it growing?')
  seen.bridge.onChange({ ...STATE, connected: false, view: 'connect' })
  assert.equal(await outcome, 'not_connected')
  assert.deepEqual(seen.questions, [])
})

test('forgetting the key ends the conversation and says until when the key works', async () => {
  const forgotten = []
  const { draw, seen, start } = hook({ onLeft: (here) => forgotten.push(here) }, [], KEPT)
  await start()
  seen.bridge.onChange(STATE)
  seen.bridge.onForget(1_900_000_000_000, true)
  assert.deepEqual([forgotten, seen.disconnected, seen.destroyed], [[true], 1, 1])
  assert.equal(draw().left.worksUntil, 1_900_000_000_000)
})

test('what another tab does to the connection is followed here', async () => {
  const forgotten = []
  const { draw, seen, start } = hook({ onLeft: (here) => forgotten.push(here) }, [], KEPT)
  await start()
  seen.bridge.onChange(STATE)
  draw()
  seen.kept = null
  draw()
  assert.deepEqual([forgotten, seen.destroyed, draw().left.worksUntil], [[false], 1, KEPT.worksUntil])
  // At the connect step, a connection made elsewhere is taken up.
  await start()
  seen.bridge.onChange({ ...STATE, connected: false, view: 'connect' })
  draw()
  seen.kept = { ...KEPT }
  draw()
  assert.equal(seen.opens, 1)
})

test('a key that ended ends the conversation in every tab, without a word of a disconnection', async () => {
  const [forgotten, back] = [[], []]
  const { draw, seen, start } = hook({ onLeft: (here) => forgotten.push(here), onUnanswered: (...of) => back.push(of) }, [], KEPT)
  await start()
  seen.bridge.onChange(STATE)
  await draw().ask('Is it growing?')
  seen.kept = { ...KEPT, box: null }
  draw()
  assert.deepEqual([forgotten, seen.destroyed, draw().left, draw().over, draw().returning], [[false], 1, null, true, false])
  assert.deepEqual(back, [['Is it growing?', 'nowhere']])
})

test('a box that did not open in another tab leaves the conversation of this one', async () => {
  const forgotten = []
  const { draw, seen, start } = hook({ onLeft: (here) => forgotten.push(here) }, [], KEPT)
  await start()
  seen.bridge.onChange(STATE)
  draw()
  seen.kept = { ...KEPT, stuck: true }
  draw()
  assert.deepEqual([forgotten, seen.destroyed, seen.opens], [[], 0, 0])
  // What happens to the box after that is still followed.
  seen.kept = null
  draw()
  assert.deepEqual([forgotten, seen.destroyed], [[false], 1])
})

test('a question that found the key ended is in no conversation', async () => {
  const back = []
  const { draw, seen, start } = hook({ onUnanswered: (...of) => back.push(of) }, [], KEPT)
  await start()
  for (const connected of [true, false]) {
    seen.bridge.onChange(STATE)
    await draw().ask('Is it growing?')
    seen.bridge.onChange({ ...STATE, connected, outcome: 'failed' })
  }
  assert.deepEqual(back, [['Is it growing?', 'conversation'], ['Is it growing?', 'nowhere']])
})

test('the page keeps a box, and where the browser keeps no secret the reader is told', async () => {
  let told = 0
  const { seen, start } = hook({ onShortLived: () => { told += 1 } })
  await start()
  seen.bridge.onKeep({ ...KEPT, box: null })
  assert.deepEqual([seen.made, told], [['user_one', { ...KEPT, box: null }], 1])
  seen.bridge.onKeep({ ...KEPT, box: 'made' })
  assert.deepEqual([seen.made, told], [['user_one', { ...KEPT, box: 'made' }], 1])
})

test('where the browser kept nothing, the connection is the conversation: each ends with the other', async () => {
  const forgotten = []
  const { draw, seen, start } = hook({ onLeft: (here) => forgotten.push(here) })
  const connect = async () => {
    await start()
    seen.bridge.onChange(STATE)
    seen.bridge.onKeep({ ...KEPT, box: null })
    draw()
    assert.ok(seen.unkept)
  }
  // The account page disconnects it.
  await connect()
  seen.unkept = null
  draw()
  assert.deepEqual([forgotten, seen.destroyed, draw().left.worksUntil], [[false], 1, KEPT.worksUntil])
  // The key ended: the conversation goes back to its connect step by itself.
  await connect()
  seen.bridge.onChange({ ...STATE, connected: false, view: 'connect' })
  draw()
  assert.deepEqual([seen.unkept, forgotten.length, seen.destroyed], [null, 1, 1])
  // The frame is gone, and the key with it.
  await connect()
  seen.bridge.onOtherVersion()
  draw()
  assert.deepEqual([seen.unkept, forgotten.length, draw().failure], [null, 1, 'version'])
})

test('a frame of another version ends the opening and says to reload', async () => {
  const { draw, seen, start } = hook({})
  await start()
  seen.bridge.onOtherVersion()
  assert.deepEqual([draw().failure, draw().opening, seen.destroyed], ['version', false, 1])
})
