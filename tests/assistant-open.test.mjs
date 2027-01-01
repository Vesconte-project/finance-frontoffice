import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import * as JSXRuntime from 'react/jsx-runtime'
import ts from 'typescript'

/*
 * From the server's answer to the panel: what of the assistant a reader has, how it reaches the
 * host outside the page, and when it goes. The real sources over made-up hooks.
 */
function load(file, imports = {}) {
  const code = ts.transpileModule(readFileSync(file, 'utf8'), { fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText
  const exports = {}
  runInNewContext(code, { exports, setTimeout, clearTimeout,
    require(name) { assert.ok(Object.hasOwn(imports, name), `Unexpected import: ${name}`); return imports[name] } }, { filename: file })
  return exports
}
const plain = (value) => JSON.parse(JSON.stringify(value))
/** The answer to a request with no session: it opens what everyone has. */
const FRAME = 'https://ai.site.example'
const CHAT = { open: { chat: FRAME }, read: true, reader: null }

test('an answer that did not come leaves what is open, and opens nothing', () => {
  const { readAssistantOpen, setAssistantOpen, subscribeAssistantOpen } = load('components/assistant/open.ts')
  const told = []
  subscribeAssistantOpen(() => told.push(readAssistantOpen()))
  setAssistantOpen({ open: null, read: false })
  assert.equal(readAssistantOpen(), null)
  setAssistantOpen(CHAT)
  setAssistantOpen({ open: null, read: false })
  setAssistantOpen({ open: { chat: null }, read: false })
  // The same answer again changes nothing for who listens.
  setAssistantOpen({ open: { chat: FRAME }, read: true })
  assert.deepEqual(plain(readAssistantOpen()), { chat: FRAME })
  assert.equal(told.length, 1)
  setAssistantOpen({ open: { chat: null }, read: true })
  setAssistantOpen({ open: null, read: true })
  assert.deepEqual(plain(told), [{ chat: FRAME }, { chat: null }, null])
  // What is released is there though the account could not be read.
  setAssistantOpen({ open: { chat: null }, read: false })
  assert.deepEqual(plain(readAssistantOpen()), { chat: null })
})

/** The host over the real store, drawn again with another reader or answer. */
function host() {
  const store = load('components/assistant/open.ts')
  const last = {}
  const readers = []
  let userId
  const react = {
    useSyncExternalStore: (_subscribe, read) => read(),
    useLayoutEffect: (run, [reader]) => { if (!('reader' in last) || last.reader !== reader) { last.reader = reader; run() } },
  }
  const { default: Host } = load('components/assistant/AssistantHost.tsx', { react, 'react/jsx-runtime': JSXRuntime,
    'next/dynamic': () => 'panel', '@clerk/nextjs': { useAuth: () => ({ userId }) }, './open': store, '@/lib/assistant/connection': { setConnectionReader: (reader) => { readers.push(reader) } } })
  const draw = (reader) => { userId = reader; Host(); const drawn = Host(); return drawn && { key: drawn.key, ...drawn.props } }
  return { draw, answer: store.setAssistantOpen, readers }
}

test('nothing is drawn until the server says the reader has the assistant, and it goes with the reader', () => {
  const { draw, answer } = host()
  assert.equal(draw(undefined), null)
  answer(CHAT)
  const drawn = draw(undefined)
  assert.deepEqual(plain(drawn), { key: FRAME, chat: FRAME })
  // The sign-in is read in the browser after the page came: that is no other reader.
  assert.deepEqual(plain(draw('user_one')), plain(drawn))
  assert.equal(draw(null), null)
  // The next page asks for whoever reads it, and its answer counts though it says the same.
  answer(CHAT)
  assert.deepEqual(plain(draw(null)), plain(drawn))
  assert.deepEqual(plain(draw('user_two')), plain(drawn))
  assert.equal(draw('user_three'), null)
})

test('the connection of the AI hears who reads, with the assistant or without it', () => {
  const { draw, readers } = host()
  for (const reader of [undefined, 'user_one', 'user_one', null]) draw(reader)
  assert.deepEqual(readers, [undefined, 'user_one', null])
})

test('an answer counts only for the reader it was given to', () => {
  const to = (reader, open = { chat: FRAME }) => ({ open, read: true, reader })
  const { draw, answer } = host()
  answer(to('user_one'))
  assert.ok(draw(undefined), 'before the browser knows who reads')
  assert.ok(draw('user_one'))
  // Signed out with no new page: Back brings the earlier page, with the answer it came with.
  assert.equal(draw(null), null)
  answer(to('user_one'))
  assert.equal(draw(null), null)
  // The same for another person, and for an answer asked for before the change.
  assert.equal(draw('user_two'), null)
  answer(to('user_one'))
  assert.equal(draw('user_two'), null)
  answer(to('user_two'))
  assert.ok(draw('user_two'))
  // Nor does it close what they have, be it another person's or a visitor's.
  for (const other of ['user_one', null]) answer(to(other, null))
  assert.ok(draw('user_two'))
  answer(to('user_two', null))
  assert.equal(draw('user_two'), null)
  // What a visitor has, everyone has.
  answer(to(null))
  assert.ok(draw('user_two'))
})

test('an answer that came before the browser knew who reads goes when it was someone else’s', () => {
  for (const reader of [null, 'user_two']) {
    const { draw, answer } = host()
    draw(undefined)
    answer({ ...CHAT, reader: 'user_one' })
    assert.ok(draw(undefined))
    assert.equal(draw(reader), null)
  }
  // The same answer again is the new reader's from then on.
  const { draw, answer } = host()
  answer(CHAT)
  answer({ ...CHAT, reader: 'user_one' })
  assert.equal(draw('user_two'), null)
})

test('the page hands over every answer of the server, and takes none back', () => {
  const seen = []
  let effect
  const { default: Answered } = load('components/assistant/AssistantAnswered.tsx', {
    react: { useEffect: (run, on) => { effect = { on, end: run() } } }, './open': { setAssistantOpen: (answer) => { seen.push(answer) } } })
  assert.equal(Answered({ answer: CHAT }), null)
  assert.deepEqual(plain([seen, effect.on]), [[CHAT], [CHAT]])
  assert.equal(effect.end, undefined)
})

test('the chat is never open without the panel, and what the page reads for it is read only with it', async () => {
  const drawn = async (open, read = true, frame = FRAME) => {
    const { default: ForReader } = load('components/assistant/AssistantForReader.tsx', { react: { Suspense: 'suspense' }, 'react/jsx-runtime': JSXRuntime,
      '@/lib/surface-access': { readOpenFeatures: async (keys, limitMs) => {
        assert.deepEqual(plain(keys), ['assistant.jumps', 'assistant.chat'])
        assert.ok(limitMs <= 5_000, 'the document would load for as long as the backend hangs')
        return { open: new Set(open), read }
      } },
      '@/lib/assistant/addresses': { chatFrameOrigin: () => frame },
      '@/lib/auth': { getViewerUserId: async () => 'user_one' }, './AssistantAnswered': 'answered' })
    const boundary = ForReader({ children: 'filings' })
    assert.deepEqual([boundary.type, boundary.props.fallback], ['suspense', null])
    const { props } = await boundary.props.children.type(boundary.props.children.props)
    const [answered, children = null] = props.children ?? [{ props }]
    return plain([answered.props.answer, children])
  }
  const reader = 'user_one'
  assert.deepEqual(await drawn([]), [{ open: null, read: true, reader }, null])
  assert.deepEqual(await drawn(['assistant.chat']), [{ open: null, read: true, reader }, null])
  assert.deepEqual(await drawn(['assistant.jumps']), [{ open: { chat: null }, read: true, reader }, 'filings'])
  assert.deepEqual(await drawn(['assistant.jumps', 'assistant.chat']), [{ ...CHAT, reader }, 'filings'])
  // Without an address for its frame there is no chat, and the panel stays.
  assert.deepEqual(await drawn(['assistant.jumps', 'assistant.chat'], true, null), [{ open: { chat: null }, read: true, reader }, 'filings'])
  assert.deepEqual(await drawn([], false), [{ open: null, read: false, reader }, null])
})

/** Whether everyone has the assistant, from the real module over a made-up answer. */
const releasedOver = (released, frame = FRAME) => load('lib/assistant/released.ts', { 'server-only': {}, './addresses': { chatFrameOrigin: () => frame }, '../surface-access': { releasedToEveryone: () => released } })

test('the AI Research tab stays until the chat is released', async () => {
  const takes = (released) => releasedOver(Promise.resolve(released)).assistantReleased()
  assert.equal(await takes(new Set(['assistant.jumps', 'assistant.chat'])), true)
  for (const released of [null, new Set(), new Set(['assistant.jumps']), new Set(['assistant.chat'])]) assert.equal(await takes(released), false)
})

test('a deployment without a frame keeps the AI Research tab', async () => {
  assert.equal(await releasedOver(Promise.resolve(new Set(['assistant.jumps', 'assistant.chat'])), null).assistantReleased(), false)
})

test('what is the same for every reader is drawn as not yet when the released list hangs', async () => {
  const hangs = releasedOver(new Promise(() => {}))
  const imports = { 'react/jsx-runtime': JSXRuntime, '@/lib/assistant/released': hangs }
  const { default: Faq } = load('app/(marketing)/faq/page.tsx', { ...imports,
    '@/components/analytics/TrackEventOnMount': 'track', '@/components/marketing/FaqPage': 'faq', '@/lib/page-title': { brandedTitle: String },
    '@/lib/faq-content': { faqGroups: (assistant) => ({ assistant }), faqPageJsonLd: JSON.stringify } })
  const { default: AiResearch } = load('app/(app)/stocks/[ticker]/ai-research/page.tsx', { ...imports,
    'next/navigation': { redirect: () => assert.fail('no answer sends nobody away') },
    '@/components/stocks/StockAiResearch': 'research', '@/components/stocks/ResearchFailed': 'failed', '@/lib/stock-research': { getStockResearchData: async (ticker) => ticker },
    // Compiled by `npm test` before this file runs.
    '@/lib/instruments/href': createRequire(import.meta.url)('../.test-build/lib/instruments/href.js') })
  const soon = (page) => Promise.race([page, new Promise((resolve) => setTimeout(resolve, 2_000, null))])
  const [faq, research] = await Promise.all([soon(Faq()), soon(AiResearch({ params: Promise.resolve({ ticker: 'acme' }), searchParams: Promise.resolve({}) }))])
  assert.ok(faq, 'the FAQ waits for the list')
  assert.deepEqual(plain(faq.props.children.find(({ type }) => type === 'faq').props), { groups: { assistant: false } })
  assert.ok(research, 'the AI Research page waits for the list')
  assert.deepEqual(plain([research.type, research.props]), ['research', { data: 'ACME' }])
})
