import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'

// The real hook over a made-up window and router: what it opens, what it remembers and where Back leads.
const built = createRequire(import.meta.url)
const { companyPage } = built('../.test-build/components/assistant/pages/company.js')
const currency = built('../.test-build/lib/display-currency.js')

function setUp({ seen = () => true, path = '/stocks/QAS', outcome = 'done', late = new Promise(() => {}), target = null } = {}) {
  const calls = []
  const window = {
    location: Object.assign(new URL(path, 'http://site.test'), {}), scrollY: 640,
    scrollTo({ top }) { this.scrollY = top },
    history: {
      pushState: (_state, _title, href) => { assert.equal(window.scrollY, 640, 'the browser keeps the height left with the address left'); calls.push(['pushState', href]); window.location = new URL(href, 'http://site.test') },
      replaceState: (_state, _title, href) => { window.location = new URL(href, 'http://site.test') },
      back: () => calls.push(['history.back']),
    },
  }
  const load = (file, imports) => {
    const code = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
    const exports = {}
    runInNewContext(code, { exports, window, URL, URLSearchParams, require(name) { assert.ok(Object.hasOwn(imports, name), `Unexpected import: ${name}`); return imports[name] } }, { filename: file })
    return exports
  }
  const trail = load('components/arrival/jump-trail.ts', {})
  const { usePageJump: pageJump } = load('components/arrival/usePageJump.ts', {
    react: { useCallback: (fn) => fn, useSyncExternalStore: (_subscribe, read) => read() },
    'next/navigation': { useRouter: () => ({ push: (href, options) => { calls.push(['push', href, options?.scroll]); window.location = new URL(href, 'http://site.test') } }) },
    '@/components/motion/ScrollRuntime': { useScrollRuntime: () => ({ reducedMotion: false, runtime: { scrollTo() {} } }) },
    '@/lib/display-currency': currency,
    './arrival': {
      decoded: (text) => text, inView: seen, onlyBeingBuilt: () => false, targetOnPage: () => target,
      endLateArrival: () => calls.push(['end late']),
      arrive: (at, to, glide) => { calls.push(['arrive', at, to.id ?? to.top, Boolean(glide), ...(to.show ? [to.show] : [])]); return { outcome: Promise.resolve(outcome), late, cancel() {} } },
    },
    './jump-trail': trail,
  })
  trail.setJumpState({ company: { ticker: 'QAS', kind: 'equity' } })
  const place = (id) => companyPage.read('/stocks/QAS', trail.readPageFacts()).places.find((place) => place.id === id)
  /** The page a jump opened is there: `HashArrival` gives it the whole address. */
  const arrived = (address) => {
    assert.equal(trail.jumpArrivingAt(window.location.pathname), address)
    window.location = new URL(address, 'http://site.test')
  }
  return { calls, window, trail, arrived, jump: () => pageJump(), place, go: (id, options) => pageJump().go(place(id), options) }
}

test('a jump to another tab opens its address with the currency and arrives there; Back returns to the height left', async () => {
  const page = setUp({ path: '/stocks/QAS?currency=EUR&from=screener' })
  assert.equal(await page.go('valuation.multiples'), 'done')
  assert.deepEqual(page.calls, [['arrive', '/stocks/QAS/valuation', 'multiples', false], ['push', '/stocks/QAS/valuation?currency=EUR', false]])
  assert.equal(page.window.location.hash, '#multiples', 'a page without `HashArrival` has the whole address too')
  page.arrived('/stocks/QAS/valuation?currency=EUR#multiples')
  assert.equal(page.trail.jumpArrivingAt('/stocks/QAS/valuation'), null, 'the same address opened later places its own hash')
  assert.equal(page.jump().canGoBack, true)
  page.calls.length = 0
  assert.equal(await page.jump().back(), 'done')
  assert.deepEqual(page.calls, [['arrive', '/stocks/QAS', 640, false], ['history.back']])
  assert.equal(page.jump().canGoBack, false)
  assert.equal(await page.jump().back(), 'already_visible')
})

test('a currency the page does not know does not travel', async () => {
  const page = setUp({ path: '/stocks/QAS?currency=nope' })
  await page.go('valuation.multiples')
  assert.deepEqual(page.calls.at(-1), ['push', '/stocks/QAS/valuation', false])
})

test('the same jump asked for twice opens its page once and leaves one step to go back', async () => {
  const page = setUp()
  const { location } = page.window
  await page.go('valuation.multiples')
  page.window.location = location // The router has not opened the page yet.
  await page.go('valuation.multiples')
  assert.equal(page.calls.filter(([name]) => name === 'push').length, 1)
  assert.equal(page.trail.readJumpState().trail.length, 1)
})

test('Back opens the page left when the reader has moved on since the jump', async () => {
  const page = setUp()
  await page.go('valuation.multiples')
  page.window.location = new URL('http://site.test/stocks/QAS/events')
  page.calls.length = 0
  await page.jump().back()
  assert.deepEqual(page.calls, [['arrive', '/stocks/QAS', 640, false], ['push', '/stocks/QAS', false]])
})

test('inside the tab it scrolls, and only a jump that arrived changes the address', async () => {
  const page = setUp()
  assert.equal(await page.go('overview.technicals'), 'done')
  assert.deepEqual(page.calls, [['arrive', '/stocks/QAS', 'signals', true], ['pushState', '/stocks/QAS#signals']])
  const stopped = setUp({ outcome: 'cancelled' })
  assert.equal(await stopped.go('overview.technicals'), 'cancelled')
  assert.deepEqual(stopped.calls, [['arrive', '/stocks/QAS', 'signals', true]])
  assert.equal(stopped.jump().canGoBack, false)
})

test('a place in view ends the wait for one that is late', async () => {
  const page = setUp({ target: {} })
  assert.equal(await page.go('overview.price'), 'already_visible')
  assert.deepEqual(page.calls, [['end late']])
})

test('a place in view, or that the page does not have, moves nothing', async () => {
  const page = setUp({ target: {} })
  assert.equal(await page.go('overview.price'), 'already_visible')
  page.calls.length = 0
  assert.equal(page.place('business.what-it-holds'), undefined, 'a company has no holdings')
  page.trail.setJumpState({ company: null })
  assert.equal(await page.go('overview.price'), 'not_on_this_page')
  assert.deepEqual(page.calls, [])
})

test('a late page can be asked for again, and is still where the jump arrives', async () => {
  const page = setUp({ outcome: 'timeout' })
  const { location } = page.window
  assert.equal(await page.go('valuation.multiples'), 'timeout')
  page.window.location = location
  await page.go('valuation.multiples')
  assert.equal(page.calls.filter(([name]) => name === 'push').length, 2)
  page.arrived('/stocks/QAS/valuation#multiples')
})

test('a late section of the open page changes the address once it is in place, and is told of', async () => {
  for (const [ended, address] of [['done', '/stocks/QAS#signals'], ['cancelled', null]]) {
    const page = setUp({ outcome: 'timeout', late: Promise.resolve(ended) })
    const told = []
    assert.equal(await page.go('overview.technicals', { onLate: (outcome) => told.push(outcome) }), 'timeout')
    await new Promise(setImmediate)
    assert.deepEqual(told, [ended])
    assert.deepEqual(page.calls.filter(([name]) => name === 'pushState'), address ? [['pushState', address]] : [])
  }
})

test('a jump that shows the block asks for the block, not only for its chapter', async () => {
  const asked = []
  const page = setUp({ target: {}, seen: (_target, show) => { asked.push(show); return show !== 'block' } })
  assert.equal(await page.go('overview.technicals'), 'already_visible')
  assert.equal(await page.go('overview.technicals', { show: 'block' }), 'done')
  assert.deepEqual(asked, [undefined, 'block'])
  assert.deepEqual(page.calls[1], ['arrive', '/stocks/QAS', 'signals', true, 'block'])
})
