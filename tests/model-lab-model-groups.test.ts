import assert from 'node:assert/strict'
import test from 'node:test'
import { DEFAULT_FIXTURE_STATE, FixtureSource, resetFixtureWorld } from '../lib/model-lab/fixtures/source'
import { applyJobFilter, groupModelsByJob, jobFilter, JOB_MEASURE, NOT_RECORDED, NOT_RECORDED_NAME } from '../lib/model-lab/model-groups'
import { parseModels, type ModelSummary } from '../lib/model-lab/models'

const T = '3b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed'
const model = (n: number, job: string | null | undefined): ModelSummary => ({
  id: `${T}-v00${n}`, thesisId: T, testId: T, variantId: `v00${n}`, statement: 'A thesis', mine: true, standing: n === 1,
  kept: { keepIndex: n, keptBy: 'user_x', keptAt: '2026-12-01T10:00:00Z' }, job,
})

test('models group by job in the catalogue order, a not recorded job last', () => {
  const groups = groupModelsByJob([model(1, null), model(2, 'rise'), model(3, 'beat'), model(4, 'newer_job'), model(5, 'beat'), model(6, undefined)])
  assert.deepEqual(groups.map((g) => g.key), ['beat', 'rise', 'newer_job', NOT_RECORDED])
  assert.deepEqual(groups.map((g) => g.models.length), [2, 1, 1, 2])
  assert.equal(groups[3].name, NOT_RECORDED_NAME)
  assert.equal(groups[3].measure, null)
})

test('each group carries its own job measure and the capabilities words', () => {
  const groups = groupModelsByJob([model(1, 'beat'), model(2, 'rise')], { beat: { name: 'Beat a benchmark', question: 'Will it do better than SPY?' } })
  assert.equal(groups[0].name, 'Beat a benchmark')
  assert.equal(groups[0].measure, JOB_MEASURE.beat)
  assert.equal(groups[0].question, 'Will it do better than SPY?')
  // Without served words a job is named plainly, and a job with no known measure shows none.
  assert.equal(groups[1].name, 'Rise')
  assert.equal(groups[1].measure, JOB_MEASURE.rise)
  assert.equal(groupModelsByJob([model(1, 'rank')])[0].measure, null)
})

test('the job filter needs two jobs with models (FV-29)', () => {
  assert.equal(jobFilter(groupModelsByJob([model(1, 'beat'), model(2, 'beat')])), null)
  assert.equal(jobFilter(groupModelsByJob([model(1, null)])), null)
  const two = jobFilter(groupModelsByJob([model(1, 'beat'), model(2, null)]))
  assert.deepEqual(two?.map((c) => c.value), ['all', 'beat', NOT_RECORDED])
  assert.equal(two?.[0].label, 'All jobs')
})

test('the filter keeps one group, and an unknown value keeps all', () => {
  const groups = groupModelsByJob([model(1, 'beat'), model(2, 'rise')])
  assert.deepEqual(applyJobFilter(groups, 'rise').map((g) => g.key), ['rise'])
  assert.equal(applyJobFilter(groups, 'all').length, 2)
  assert.equal(applyJobFilter(groups, 'nope').length, 2)
  assert.equal(applyJobFilter(groups, undefined).length, 2)
})

test('an empty list has no groups and no filter', () => {
  assert.deepEqual(groupModelsByJob([]), [])
  assert.equal(jobFilter([]), null)
})

test('the reader keeps the served job and reads an absent one as null', () => {
  const served = { id: `${T}-v001`, thesisId: T, testId: T, variantId: 'v001', statement: 's', mine: true, standing: true, kept: { keepIndex: 1, keptBy: 'u', keptAt: '2026-12-01T10:00:00Z' } }
  const [a, b, c] = parseModels({ models: [{ ...served, job: 'beat' }, served, { ...served, job: 'Not A Job' }] })
  assert.equal(a.job, 'beat')
  assert.equal(b.job, null)
  assert.equal(c.job, null)
})

test('the fixture serves the viewer two jobs, so the filter shows', async () => {
  resetFixtureWorld()
  const source = new FixtureSource({ ...DEFAULT_FIXTURE_STATE })
  const groups = groupModelsByJob(await source.listModels())
  assert.deepEqual(groups.map((g) => g.key), ['beat', 'rise'])
  assert.notEqual(jobFilter(groups), null)
  const empty = new FixtureSource({ ...DEFAULT_FIXTURE_STATE, account: 'empty' })
  assert.equal((await empty.listModels()).length, 0)
})
