import assert from 'node:assert/strict'
import test from 'node:test'
import { ModelLabError, type Draft } from '../lib/model-lab/contract'
import { defaultValues } from '../lib/model-lab/params'
import type { UniverseRule } from '../lib/model-lab/read-models'
import { DEFAULT_SENTENCE } from '../lib/model-lab/thesis-sentence'
import { ruleListFollower, type RuleListState } from '../lib/model-lab/universe-follow'
import { TEST_PERIOD_LIMIT, parseUniverseResolution, type UniverseResolution } from '../lib/model-lab/universes'

/* ENG-707: how the composer's rule list follows the test it is for. */

const DELAY = 400
type Body = Readonly<{ rule: UniverseRule; draft?: Draft }>

const answerFor = (rule: UniverseRule, tickers: string[]): UniverseResolution => {
  const chosen = rule.kind === 'one' || rule.kind === 'list' || rule.kind === 'watchlist'
  return parseUniverseResolution({
    rule, resolved: { tickers, count: tickers.length, as_of: '2026-12-05', dataset_sha256: 'a', universe_sha256: 'b', membership: chosen ? 'chosen' : 'current' },
    dropped: [], size: null, availability: { state: 'available', reason: null }, limit: chosen ? null : TEST_PERIOD_LIMIT,
  }, rule)
}

/** A follower on a hand-driven clock and a platform whose answers the test lets through one by one. */
function bench() {
  const draft: Draft = {
    sentence: { ...DEFAULT_SENTENCE }, assets: ['HELD'], rigor: 'standard', values: defaultValues(), families: ['Momentum'],
    diagnostics: { scout: true, decay: true, robust: true, lookahead: true }, reuseTestId: null, thesisId: null, registerCandidate: false,
  }
  const sent: Body[] = []
  const waiting: { body: Body; answer: (r: UniverseResolution) => void; refuse: (e: unknown) => void }[] = []
  const shown: RuleListState['phase'][] = []
  let assets: string[] = ['HELD']
  let timers: { run: () => void; at: number; id: number }[] = []
  let now = 0
  let ids = 0
  const follower = ruleListFollower({
    post: (body) => new Promise((answer, refuse) => {
      sent.push(body)
      waiting.push({ body, answer, refuse })
    }),
    show: (state) => void shown.push(state.phase),
    setAssets: (tickers) => void (assets = tickers),
    delayMs: DELAY,
    timers: {
      set: (run, ms) => { ids += 1; timers.push({ run, at: now + ms, id: ids }); return ids },
      clear: (handle) => { timers = timers.filter((t) => t.id !== handle) },
    },
  })
  follower.drafted(draft)
  const settle = () => new Promise((done) => setImmediate(done))
  return {
    follower, sent, shown, draft,
    assets: () => assets,
    pendingTimers: () => timers.length,
    async wait(ms: number) {
      now += ms
      const due = timers.filter((t) => t.at <= now)
      timers = timers.filter((t) => t.at > now)
      for (const t of due) t.run()
      await settle()
    },
    /** Let the oldest unanswered request through with these tickers. */
    async answer(tickers: string[]) {
      const next = waiting.shift()!
      next.answer(answerFor(next.body.rule, tickers))
      await settle()
    },
    async refuse(error: unknown) {
      waiting.shift()!.refuse(error)
      await settle()
    },
  }
}

const sector = async (b: ReturnType<typeof bench>, ref = 'Technology', tickers = ['AAPL', 'MSFT']) => {
  const asked = b.follower.resolve('sector', ref)
  await b.answer(tickers)
  await asked
}

test('a rule is asked with the draft, without the stocks the draft holds now', async () => {
  const b = bench()
  await sector(b, ' Technology ')
  assert.equal(b.sent.length, 1)
  assert.deepEqual(b.sent[0].rule, { kind: 'sector', ref: 'Technology', cap: null })
  assert.ok(b.sent[0].draft, 'the draft goes with the rule')
  assert.deepEqual(b.sent[0].draft?.assets, [], 'the list is the answer: the stocks held now are not sent')
  assert.deepEqual(b.sent[0].draft?.values, b.draft.values)
  assert.deepEqual(b.draft.assets, ['HELD'], 'the draft itself is not changed')
  assert.deepEqual([b.shown, b.assets()], [['loading', 'answered'], ['AAPL', 'MSFT']])
})

test('when the period moves the same rule is asked again, once, after the reader stops', async () => {
  const b = bench()
  await sector(b)
  b.follower.periodMoved()
  await b.wait(DELAY - 1)
  assert.equal(b.sent.length, 1, 'not before the delay')
  // Moved again while waiting: the wait starts over and one request leaves.
  b.follower.periodMoved()
  b.follower.periodMoved()
  assert.equal(b.pendingTimers(), 1)
  await b.wait(DELAY - 1)
  assert.equal(b.sent.length, 1)
  await b.wait(1)
  assert.equal(b.sent.length, 2)
  assert.deepEqual([b.sent[1].rule, b.sent[1].draft?.assets], [{ kind: 'sector', ref: 'Technology', cap: null }, []])
  await b.wait(10 * DELAY)
  assert.equal(b.sent.length, 2, 'one request for all the changes')
})

test('the list on screen stays while it is asked again, and is replaced when the answer lands', async () => {
  const b = bench()
  await sector(b)
  b.shown.length = 0
  b.follower.periodMoved()
  await b.wait(DELAY)
  assert.deepEqual([b.shown, b.assets()], [[], ['AAPL', 'MSFT']], 'no loading state and no empty list meanwhile')
  await b.answer(['AAPL'])
  assert.deepEqual([b.shown, b.assets()], [['answered'], ['AAPL']])
})

test('a list asked again that fails is not kept: it was for another period', async () => {
  const b = bench()
  await sector(b)
  b.follower.periodMoved()
  await b.wait(DELAY)
  await b.refuse(new ModelLabError('upstream'))
  assert.deepEqual([b.shown.at(-1), b.assets()], ['failed', []])
  // And a first request that fails leaves no list either.
  const first = bench()
  const asked = first.follower.resolve('sector', 'Technology')
  await first.refuse(new ModelLabError('upstream'))
  await asked
  assert.deepEqual([first.shown, first.assets()], [['loading', 'failed'], []])
})

test('a platform that refuses the draft is asked for today\'s list', async () => {
  const b = bench()
  const asked = b.follower.resolve('sector', 'Technology')
  await b.refuse(new ModelLabError('invalid'))
  assert.deepEqual(b.sent.map((body) => 'draft' in body), [true, false])
  await b.answer(['AAPL'])
  await asked
  assert.deepEqual([b.shown.at(-1), b.assets()], ['answered', ['AAPL']])
})

test('the reader\'s own list does not follow the period', async () => {
  const b = bench()
  const asked = b.follower.resolve('watchlist', '')
  await b.answer(['AAPL', 'NVDA'])
  await asked
  b.follower.periodMoved()
  assert.equal(b.pendingTimers(), 0)
  await b.wait(10 * DELAY)
  assert.equal(b.sent.length, 1)
})

test('the rule is read when the wait ends: a list that turned out to be the reader\'s own is not asked again', async () => {
  const b = bench()
  const asked = b.follower.resolve('watchlist', '')
  // The period moves while the first answer is on its way, and the answer is the reader's own list.
  b.follower.periodMoved()
  await b.answer(['AAPL', 'NVDA'])
  await asked
  await b.wait(10 * DELAY)
  assert.equal(b.sent.length, 1)
  assert.deepEqual(b.assets(), ['AAPL', 'NVDA'])
})

test('a rule the reader left is not asked again, and its late answer does not land', async () => {
  const b = bench()
  await sector(b)
  b.follower.leave()
  b.follower.periodMoved()
  await b.wait(10 * DELAY)
  assert.equal(b.sent.length, 1, 'nothing follows a rule that was left')
  // An answer still on its way when the reader leaves.
  const late = bench()
  const asked = late.follower.resolve('sector', 'Technology')
  late.follower.leave()
  await late.answer(['AAPL'])
  await asked
  assert.deepEqual([late.shown, late.assets()], [['loading'], []])
})

test('race: the period moves, then the reader picks another kind inside the delay', async () => {
  const b = bench()
  await sector(b)
  b.follower.periodMoved()
  await b.wait(DELAY / 2)
  // "My list": the composer leaves the rule and keeps the stocks chosen by hand.
  b.follower.leave()
  assert.equal(b.pendingTimers(), 0, 'the waiting request is cancelled')
  await b.wait(10 * DELAY)
  assert.equal(b.sent.length, 1, 'the kind that was left is not asked')
  assert.deepEqual(b.assets(), ['AAPL', 'MSFT'], 'and nothing of it fills the list made by hand')
})

test('race: the period moves, then the reader builds another sector inside the delay', async () => {
  const b = bench()
  await sector(b)
  b.follower.periodMoved()
  await b.wait(DELAY / 2)
  const asked = b.follower.resolve('sector', 'Energy')
  assert.equal(b.pendingTimers(), 0, 'the new request replaces the one waiting')
  await b.wait(10 * DELAY)
  assert.deepEqual(b.sent.map((body) => body.rule.ref), ['Technology', 'Energy'], 'the old sector is not asked after the new one')
  await b.answer(['XOM'])
  await asked
  assert.deepEqual(b.assets(), ['XOM'])
  // The period moves again: the rule asked is the one on screen now.
  b.follower.periodMoved()
  await b.wait(DELAY)
  assert.equal(b.sent.at(-1)?.rule.ref, 'Energy')
})

test('only the latest request lands', async () => {
  const b = bench()
  const first = b.follower.resolve('sector', 'Technology')
  const second = b.follower.resolve('sector', 'Energy')
  await b.answer(['AAPL'])
  assert.deepEqual(b.assets(), [], 'the answer for the sector asked before is dropped')
  await b.answer(['XOM'])
  await Promise.all([first, second])
  assert.deepEqual(b.assets(), ['XOM'])
})
