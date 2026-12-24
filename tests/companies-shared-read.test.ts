import assert from 'node:assert/strict'
import test from 'node:test'
import { LOADING, sharedFigures } from '../lib/companies/shared-read'
import { readRepoFile } from './copy-scan'

const EXAMPLE = readRepoFile('tests/fixtures/company-figures.json')
const good = () => new Response(EXAMPLE)
const limited = () => new Response('{}', { status: 429, headers: { 'retry-after': '120' } })
const down = () => new Response('{}', { status: 502 })
const settled = () => new Promise((resolve) => setImmediate(resolve))

/** One visit, with a server that gives `answers` in turn and a clock the test moves. */
async function visit(answers: (() => Response)[], run: (it: { figures: ReturnType<typeof sharedFigures>; asked: (string | undefined)[]; later: (minutes: number) => void }) => Promise<void>) {
  const kept = { fetch: globalThis.fetch, now: Date.now }
  const asked: (string | undefined)[] = []
  let time = kept.now()
  Date.now = () => time
  globalThis.fetch = async (input, init) => {
    assert.equal(String(input), '/api/companies/figures', 'nothing the reader chose is in the request')
    asked.push(init?.cache)
    return answers.shift()!()
  }
  try {
    await run({ figures: sharedFigures(), asked, later: (minutes) => { time += minutes * 60_000 } })
  } finally {
    globalThis.fetch = kept.fetch
    Date.now = kept.now
  }
}
const quiet = () => undefined

test('the pages of a visit share one read, on its way and once it came', async () => {
  await visit([good], async ({ figures, asked, later }) => {
    assert.equal(figures.current(), LOADING)
    const leave = figures.subscribe(quiet)
    leave()
    figures.subscribe(quiet)
    await settled()
    assert.equal(figures.current().status, 'ready')
    later(9)
    const answer = figures.current()
    figures.subscribe(quiet)()
    assert.equal(figures.current(), answer, 'the same object: nothing is worked out again')
    assert.deepEqual(asked, ['default'], 'the browser may answer with the copy it kept')
  })
})

test('ten minutes later the next page asks anew, and shows nothing old meanwhile', async () => {
  await visit([good, good], async ({ figures, asked, later }) => {
    const leave = figures.subscribe(quiet)
    await settled()
    later(10)
    assert.equal(figures.current().status, 'ready', 'a page in use keeps its answer')
    leave()
    assert.equal(figures.current(), LOADING)
    figures.subscribe(quiet)
    await settled()
    assert.equal(figures.current().status, 'ready')
    assert.equal(asked.length, 2)
  })
})

test('a refusal holds for every page until its time, and is not asked again before', async () => {
  await visit([limited, good], async ({ figures, asked, later }) => {
    figures.subscribe(quiet)()
    await settled()
    const refused = figures.current()
    assert.ok(refused.status === 'failed' && refused.againAt === Date.now() + 120_000)
    later(1)
    figures.subscribe(quiet)()
    await settled()
    assert.equal(figures.current(), refused)
    assert.equal(asked.length, 1)
    later(1)
    figures.subscribe(quiet)
    await settled()
    assert.equal(figures.current().status, 'ready')
  })
})

test('Try again asks once, past the copy the browser kept', async () => {
  for (const failure of [down, () => new Response('{"version":"1"}'), () => { throw new TypeError('offline') }]) {
    await visit([failure, good], async ({ figures, asked }) => {
      const seen: string[] = []
      figures.subscribe(() => seen.push(figures.current().status))
      await settled()
      assert.deepEqual(figures.current(), { status: 'failed', againAt: null })
      figures.retry()
      figures.retry()
      await settled()
      assert.deepEqual(seen, ['loading', 'failed', 'loading', 'ready'])
      assert.deepEqual(asked, ['default', 'reload'])
    })
  }
})
