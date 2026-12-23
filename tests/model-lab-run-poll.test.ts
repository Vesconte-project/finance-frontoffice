import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { ModelLabError } from '../lib/model-lab/contract'
import { pollDelay, runPoll } from '../lib/model-lab/run-poll'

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
    onFail: () => seen.push('failed'),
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
