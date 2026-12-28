import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { ModelLabError } from '../lib/model-lab/contract'
import { pollDelay, pollStop, runPoll } from '../lib/model-lab/run-poll'

const settled = () => new Promise<void>((resolve) => setImmediate(resolve))

/** A poll whose reads answer in turn from `answers` (the last one repeats), over a mocked clock. */
function following(t: TestContext, answers: readonly (string | Error)[]) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const seen: string[] = []
  const tab = { hidden: false }
  let reads = 0
  const poll = runPoll({
    read: async () => {
      const answer = answers[Math.min(reads++, answers.length - 1)]
      if (answer instanceof Error) throw answer
      return answer
    },
    hidden: () => tab.hidden,
    onRead: (value) => seen.push(value),
    onFail: (stopped) => seen.push(stopped ?? 'failed'),
  })
  const after = async (ms: number) => {
    t.mock.timers.tick(ms)
    await settled()
  }
  return { poll, tab, seen, after, reads: () => reads }
}

test('the run is read every 2 s while the tab is in view', async (t) => {
  const { after, reads, seen } = following(t, ['a', 'b'])
  await after(1999)
  assert.equal(reads(), 0)
  await after(1)
  await after(2000)
  assert.deepEqual(seen, ['a', 'b'])
})

test('a hidden tab reads nothing, and reads at once when it comes back', async (t) => {
  const { poll, tab, after, reads } = following(t, ['a'])
  tab.hidden = true
  await after(2000)
  await after(600_000)
  assert.equal(reads(), 0)
  tab.hidden = false
  poll.shown()
  await settled()
  assert.equal(reads(), 1)
  // Coming back while a read is still waited for adds none.
  poll.shown()
  await settled()
  assert.equal(reads(), 1)
  await after(2000)
  assert.equal(reads(), 2)
})

test('failures in a row wait longer, up to a minute, and a read that lands starts over', async (t) => {
  assert.deepEqual([1, 2, 3, 4, 5, 50].map((n) => pollDelay(n)), [6000, 12_000, 24_000, 48_000, 60_000, 60_000])
  const down = new ModelLabError('upstream')
  const { after, reads, seen } = following(t, [down, down, 'back'])
  await after(2000)
  await after(5999)
  assert.equal(reads(), 1)
  await after(1)
  await after(11_999)
  assert.equal(reads(), 2)
  await after(1)
  assert.deepEqual(seen, ['failed', 'failed', 'back'])
  await after(2000)
  assert.equal(reads(), 4)
})

test('the server\'s Retry-After is never shortened, not even by a tab that comes back', async (t) => {
  assert.equal(pollDelay(1, 90), 90_000)
  assert.equal(pollDelay(1, 1), 6000)
  const { poll, after, reads } = following(t, [new ModelLabError('rate-limited', 90)])
  await after(2000)
  poll.shown()
  await after(89_999)
  assert.equal(reads(), 1)
  await after(1)
  assert.equal(reads(), 2)
})

test('nothing is read once the page stops following', async (t) => {
  const { poll, tab, after, reads } = following(t, ['a'])
  tab.hidden = true
  await after(2000)
  tab.hidden = false
  poll.stop()
  poll.shown()
  await after(60_000)
  assert.equal(reads(), 0)
})

test('a session that ended stops the reads at the second refusal in a row, and coming back to the tab reads once more', async (t) => {
  const out = new ModelLabError('unauthenticated')
  const { poll, after, reads, seen } = following(t, [out, out, out, 'back'])
  await after(2000)
  // The first can be the old token of a tab that slept: it is read again.
  await after(6000)
  assert.deepEqual(seen, ['failed', 'signed-out'])
  await after(600_000)
  assert.equal(reads(), 2)
  // Still signed out: one read, and it stops again.
  poll.shown()
  await settled()
  await after(600_000)
  assert.deepEqual([reads(), seen.at(-1)], [3, 'signed-out'])
  // Signed in: it reads, and goes on as before.
  poll.shown()
  await settled()
  await after(2000)
  assert.deepEqual([reads(), seen.at(-1)], [5, 'back'])
})

test('two refusals apart are not a session that ended', async (t) => {
  const out = new ModelLabError('unauthenticated')
  const { after, seen } = following(t, [out, 'a', out, new ModelLabError('upstream'), out, 'b'])
  for (const ms of [2000, 6000, 2000, 6000, 12_000, 24_000]) await after(ms)
  assert.deepEqual(seen, ['failed', 'a', 'failed', 'failed', 'failed', 'b'])
})

test('a run that is gone, or refused to this account, is not read again', async (t) => {
  assert.deepEqual((['unauthenticated', 'forbidden', 'not-found', 'upstream', 'unavailable', 'rate-limited'] as const).map((code) => pollStop(new ModelLabError(code))), ['signed-out', 'gone', 'gone', null, null, null])
  assert.equal(pollStop(new Error('x')), null)
  const { poll, after, reads, seen } = following(t, [new ModelLabError('not-found')])
  await after(2000)
  poll.shown()
  await after(600_000)
  assert.deepEqual([reads(), seen], [1, ['gone']])
})

test('a read can end the poll that made it', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let reads = 0
  const poll = runPoll({ read: async () => ++reads, hidden: () => false, onRead: () => poll.stop(), onFail: () => {} })
  t.mock.timers.tick(2000)
  await settled()
  t.mock.timers.tick(600_000)
  await settled()
  assert.equal(reads, 1)
})
