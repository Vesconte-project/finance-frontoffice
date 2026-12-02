import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { ModelLabError, type Draft } from '../lib/model-lab/contract'
import { DEFAULT_FIXTURE_STATE, FixtureSource, parseFixtureState, resetFixtureWorld, serializeFixtureState } from '../lib/model-lab/fixtures/source'
import { defaultValues } from '../lib/model-lab/params'
import { DEFAULT_SENTENCE } from '../lib/model-lab/thesis-sentence'

let clock = 0
const now = () => clock
const make = (patch: Partial<typeof DEFAULT_FIXTURE_STATE> = {}) => new FixtureSource({ ...DEFAULT_FIXTURE_STATE, ...patch }, undefined, now)

function draft(patch: Partial<Draft> = {}): Draft {
  return {
    sentence: { ...DEFAULT_SENTENCE },
    assets: ['AAPL', 'MSFT', 'NVDA', 'COST', 'V', 'LLY'],
    rigor: 'standard',
    values: defaultValues(),
    families: ['Momentum'],
    diagnostics: { scout: true, decay: true, robust: true, lookahead: true },
    reuseTestId: null,
    thesisId: null,
    registerCandidate: false,
    ...patch,
  }
}

async function code(promise: Promise<unknown>): Promise<string> {
  try {
    await promise
  } catch (error) {
    if (error instanceof ModelLabError) return error.code
    throw error
  }
  return 'none'
}

beforeEach(() => {
  resetFixtureWorld()
  clock = 1_000_000
})

test('the preview state survives a round trip and ignores anything unknown', () => {
  const state = { ...DEFAULT_FIXTURE_STATE, role: 'admin', plan: 'free', data: 'stale' } as const
  assert.deepEqual(parseFixtureState(serializeFixtureState(state)), state)
  assert.deepEqual(parseFixtureState('role=root;plan=pro;x=1;data'), DEFAULT_FIXTURE_STATE)
  assert.deepEqual(parseFixtureState(undefined), DEFAULT_FIXTURE_STATE)
})

test('an empty account has no theses, no panels and no alerts', async () => {
  const source = make({ account: 'empty' })
  assert.equal((await source.listTheses()).length, 0)
  assert.equal((await source.listPanels()).length, 0)
  assert.equal((await source.listAlerts()).length, 0)
})

test('evidence is served as the platform builds it: no checks, no count, no variant picked from a set', async () => {
  const source = make()
  const statuses = new Set<string>()
  for (const thesis of await source.listTheses()) {
    const evidence = await source.getEvidence(thesis.id)
    statuses.add(evidence.status)
    // Checks are not built: none listed, none counted, the reason named (finance-backend PR #129).
    assert.equal(evidence.checks.length, 0)
    assert.equal(evidence.unavailable.checks, 'not_built')
    assert.equal(thesis.checksTotal, 0)
    assert.equal(evidence.change, null)
    assert.equal(evidence.watch, null)
    assert.ok(!('strength' in thesis) && !('verdict' in evidence))
    const latest = (await source.getThesis(thesis.id)).tests.find((t) => t.status === 'completed' || t.status === 'expired')
    assert.equal(evidence.testId, latest?.id ?? null)
    if (latest?.kind === 'set') {
      assert.equal(evidence.performance, null)
      assert.equal(evidence.unavailable.performance, 'test_is_a_set')
    }
    if (evidence.performance) {
      // Signed shares: the magnitudes add up to 1, and a loss-maker stays negative.
      const total = evidence.contributions.reduce((sum, c) => sum + Math.abs(c.share ?? 0), 0)
      assert.ok(Math.abs(total - 1) < 0.01, `shares add to ${total}`)
      assert.ok(evidence.contributions.some((c) => (c.share ?? 0) < 0))
      assert.equal(evidence.performance.series.baseline, null)
      // A single run opens at the results the evidence names.
      assert.ok(evidence.testId)
      assert.equal((await source.getTestResults(evidence.testId)).variants.length, 1)
    }
  }
  assert.ok(statuses.has('available'))
})

test('a thesis with no finished run reads untested', async () => {
  const [first] = await make().listTheses()
  const evidence = await make({ thesis: 'new' }).getEvidence(first.id)
  assert.equal(evidence.status, 'untested')
  assert.equal(evidence.testId, null)
  assert.equal(evidence.performance, null)
})

test('a new thesis has nothing calculated: an admin reads no lineage', async () => {
  const [first] = await make().listTheses()
  assert.ok((await make({ role: 'admin' }).getThesis(first.id)).lineage)
  assert.equal((await make({ role: 'admin', thesis: 'new' }).getThesis(first.id)).lineage, null)
})

test('lineage is for admins only; ordering is not built for anyone', async () => {
  const investor = make()
  const admin = make({ role: 'admin' })
  const [first] = await investor.listTheses()
  assert.equal((await investor.getEvidence(first.id)).ordering, null)
  assert.equal((await investor.getThesis(first.id)).lineage, null)
  assert.equal((await admin.getEvidence(first.id)).ordering, null)
  assert.ok((await admin.getThesis(first.id)).lineage)
})

test('stale and partial data show up in the evidence', async () => {
  const [first] = await make().listTheses()
  assert.equal((await make({ data: 'stale' }).getEvidence(first.id)).staleDays, 2)
  const partial = await make({ data: 'partial' }).getEvidence(first.id)
  assert.ok(partial.coverage)
  assert.equal(partial.coverage.left.length, 2)
  assert.equal(partial.coverage.used, partial.coverage.total - 2)
})

test('a quote prices a set above a single test, and reuse below a new model', async () => {
  const source = make()
  const single = await source.quote(draft())
  const set = await source.quote(draft({ values: { ...draft().values, model: ['logit', 'forest', 'gbm'], horizon: [5, 10, 20] }, sentence: { ...DEFAULT_SENTENCE, horizons: [5, 10, 20] } }))
  assert.ok(set.total > single.total)
  assert.equal(set.variants, 9)
  const reuse = await source.quote(draft({ reuseTestId: '3f2b8c1e-6d4a-4b7e-9c10-2a5d7e8f9b01' }))
  assert.ok(reuse.total < single.total)
  assert.equal(reuse.trainings, 0)
})

test('a quote blocks on too few stocks, too little history and too little credit', async () => {
  const source = make({ credits: 'low' })
  const few = await source.quote(draft({ assets: ['AAPL'] }))
  assert.ok(few.findings.some((f) => f.severity === 'block' && f.title.includes('at least two')))
  const short = await source.quote(draft({ values: { ...draft().values, history: [1] } }))
  assert.ok(short.findings.some((f) => f.severity === 'block' && f.title.includes('history')))
  const costly = await source.quote(draft({ rigor: 'thorough' }))
  assert.ok(costly.findings.some((f) => f.severity === 'block' && f.title === 'Not enough credit'))
})

test('a free account can read but not run, and the quote says why', async () => {
  const source = make({ plan: 'free' })
  assert.ok((await source.quote(draft())).findings.some((f) => f.severity === 'block' && f.title.includes('Pro')))
  assert.equal(await code(source.submitRun(draft(), 'run-free-0001')), 'forbidden')
})

test('a run progresses, finishes, creates a thesis, and charges once', async () => {
  const source = make()
  const before = (await source.viewer()).quota.remaining
  const run = await source.submitRun(draft(), 'run-ok-00001')
  assert.equal(run.state, 'running')
  assert.equal(run.stages.length, 5)
  clock += 4_000
  const mid = await source.getRun(run.id)
  assert.equal(mid.state, 'running')
  assert.ok(mid.progress > 30 && mid.progress < 70)
  clock += 10_000
  const done = await source.getRun(run.id)
  assert.equal(done.state, 'completed')
  assert.ok(done.thesisId && done.resultTestId)
  assert.equal((await source.getRun(run.id)).thesisId, done.thesisId)
  const after = (await source.viewer()).quota.remaining
  assert.equal(Math.round((before - after) * 10), Math.round(done.cost * 10))
  const detail = await source.getThesis(done.thesisId!)
  assert.equal(detail.tests[0].id, done.resultTestId)
})

test('the same idempotency key returns the same run, and a different body conflicts', async () => {
  const source = make()
  const a = await source.submitRun(draft(), 'run-idem-0001')
  const b = await source.submitRun(draft(), 'run-idem-0001')
  assert.equal(a.id, b.id)
  assert.equal(await code(source.submitRun(draft({ rigor: 'quick' }), 'run-idem-0001')), 'conflict')
})

test('a failing run stops half way, says where, and refunds', async () => {
  const source = make({ run: 'fail' })
  const before = (await source.viewer()).quota.remaining
  const run = await source.submitRun(draft(), 'run-fail-0001')
  clock += 20_000
  const failed = await source.getRun(run.id)
  assert.equal(failed.state, 'failed')
  assert.equal(failed.failure?.refunded, true)
  assert.equal((await source.viewer()).quota.remaining, before)
  assert.equal(failed.resultTestId, null)
})

test('cancelling a running test refunds it, and a finished one stays finished', async () => {
  const source = make()
  const before = (await source.viewer()).quota.remaining
  const run = await source.submitRun(draft(), 'run-cancel-001')
  clock += 1_000
  const cancelled = await source.cancelRun(run.id)
  assert.equal(cancelled.state, 'cancelled')
  assert.equal((await source.viewer()).quota.remaining, before)
  const other = await source.submitRun(draft({ rigor: 'quick' }), 'run-cancel-002')
  clock += 20_000
  assert.equal((await source.cancelRun(other.id)).state, 'completed')
})

test('a set of tests produces a results grid with one variant per combination', async () => {
  const source = make()
  const values = { ...draft().values, model: ['logit', 'gbm'], conf: [50, 55, 60] }
  const run = await source.submitRun(draft({ values }), 'run-set-00001')
  clock += 20_000
  const done = await source.getRun(run.id)
  const results = await source.getTestResults(done.resultTestId!)
  assert.equal(results.variants.length, 6)
  assert.deepEqual(results.dimensions.map((d) => d.id), ['model', 'conf'])
})

test('notes are kept with the checks that held when they were written', async () => {
  const source = make()
  const [first] = await source.listTheses()
  const note = await source.addNote(first.id, '  Wait for the next test  ')
  assert.equal(note.text, 'Wait for the next test')
  assert.equal(note.checksHolding, first.checksHolding)
  assert.equal((await source.getThesis(first.id)).notes[0].id, note.id)
  assert.equal(await code(source.addNote(first.id, '   ')), 'invalid')
})

test('only an admin shares, and the share marks that thesis and nothing else', async () => {
  const investor = make()
  const [first, second] = await investor.listTheses()
  assert.equal(await code(investor.shareThesis(first.id)), 'forbidden')
  const admin = make({ role: 'admin' })
  assert.equal(first.sharedAt, null)
  assert.ok((await admin.shareThesis(first.id)).sharedAt)
  const again = await admin.listTheses()
  assert.ok(again[0].sharedAt)
  assert.equal(again[1].sharedAt, null)
  assert.equal(again[1].id, second.id)
  assert.equal((await investor.listTheses())[0].sharedAt, null)
})

test('panels validate their members and clamp the agreement needed', async () => {
  const source = make()
  const library = await source.libraryModels()
  assert.equal(await code(source.createPanel({ name: 'x', memberRunIds: [library[0].runId], rule: 'agree', agreementNeeded: 1, assets: [] })), 'invalid')
  assert.equal(await code(source.createPanel({ name: 'x', memberRunIds: [library[0].runId, 'nope'], rule: 'agree', agreementNeeded: 1, assets: [] })), 'invalid')
  const panel = await source.createPanel({ name: '  Crisis aware ', memberRunIds: library.slice(0, 3).map((m) => m.runId), rule: 'spec', agreementNeeded: 6, assets: [] })
  assert.equal(panel.name, 'Crisis aware')
  assert.equal(panel.agreementNeeded, 3)
  const updated = await source.updatePanel(panel.id, { agreementNeeded: 2, alerts: { flip: false } })
  assert.equal(updated.agreementNeeded, 2)
  assert.equal(updated.alerts.flip, false)
  assert.equal(updated.alerts.reached, true)
})

test('a panel reads in flags and keeps its held-out check apart from the early months', async () => {
  const source = make()
  const [panel] = await source.listPanels()
  const today = await source.panelToday(panel.id)
  assert.equal(today.rows.length, panel.assets.length)
  assert.ok(today.rows.every((r) => r.flagged.length === panel.members.length))
  const evidence = await source.panelEvidence(panel.id)
  assert.equal(evidence.heldOut.rows[0].isPanel, true)
  assert.equal(evidence.heldOut.rows.length, panel.members.length + 1)
  assert.equal(evidence.agreement.length, panel.members.length + 1)
  assert.ok(evidence.independentOpinions > 0 && evidence.independentOpinions <= panel.members.length)
  const alerts = await source.panelAlerts(panel.id)
  assert.equal(alerts.replays.length, 5)
})

test('alerts can be marked read one at a time or all at once', async () => {
  const source = make()
  const alerts = await source.listAlerts()
  const unread = alerts.filter((a) => !a.read)
  assert.ok(unread.length > 0)
  await source.markAlertsRead([unread[0].id])
  assert.equal((await source.listAlerts()).filter((a) => !a.read).length, unread.length - 1)
  await source.markAlertsRead('all')
  assert.equal((await source.listAlerts()).filter((a) => !a.read).length, 0)
  assert.equal((await source.viewer()).unreadAlerts, 0)
})

test('the alert scenarios: a few, a busy two months, none and a failed read', async () => {
  const DAY = 86_400_000
  const ageDays = (iso: string) => Math.floor((Date.now() - Date.parse(iso)) / DAY)
  const some = await make().listAlerts()
  const many = await make({ alerts: 'many' }).listAlerts()
  assert.ok(some.length >= 8 && some.length <= 12, `some: ${some.length}`)
  assert.ok(many.length >= 35, `many: ${many.length}`)
  assert.ok(many.some((a) => ageDays(a.at) > 30), 'many reaches back further than 30 days')
  for (const list of [some, many]) {
    assert.deepEqual([...list].sort((a, b) => b.at.localeCompare(a.at)).map((a) => a.id), list.map((a) => a.id))
    assert.equal(new Set(list.map((a) => a.id)).size, list.length)
    assert.ok(new Set(list.filter((a) => a.kind === 'thesis').map((a) => a.sourceId)).size >= 3, 'several theses')
    for (const a of list) {
      if (a.before && a.after) assert.equal(a.before.of, a.after.of)
      if (a.before && a.after) assert.notEqual(a.before.count, a.after.count)
    }
  }
  // The panel never goes past its weekly limit in any seven days.
  const source = make({ alerts: 'many' })
  const [panel] = await source.listPanels()
  const days = many.filter((a) => a.kind === 'panel').map((a) => ageDays(a.at))
  for (let start = 0; start < 60; start++) {
    assert.ok(days.filter((d) => d >= start && d <= start + 6).length <= panel.weeklyCap, `days ${start}–${start + 6}`)
  }
  // A thesis alert never carries a count of checks: checks are not built.
  for (const thesis of await source.listTheses()) {
    const latest = many.find((a) => a.sourceId === thesis.id && a.after)
    assert.equal(latest, undefined)
  }
  assert.equal((await make({ alerts: 'none' }).listAlerts()).length, 0)
  await assert.rejects(() => make({ alerts: 'fail' }).listAlerts(), (e: unknown) => e instanceof ModelLabError && e.code === 'upstream')
  assert.equal((await make({ alerts: 'fail' }).viewer()).unreadAlerts, 0)
})

test('the admin tools are closed to everyone else', async () => {
  const investor = make()
  const [first] = await investor.listTheses()
  for (const call of [() => investor.adminShared(), () => investor.adminCandidates(), () => investor.selectCandidate(first.id), () => investor.adminPipeline('panel')])
    assert.equal(await code(call()), 'forbidden')
})

test('shared models list what admins shared, yours first', async () => {
  const admin = make({ role: 'admin' })
  const before = await admin.adminShared()
  assert.ok(before.length > 0 && before.every((m) => !m.mine))
  const [first] = await admin.listTheses()
  await admin.shareThesis(first.id)
  const after = await admin.adminShared()
  assert.equal(after[0].thesisId, first.id)
  assert.ok(after[0].mine)
  assert.equal(after.length, before.length + 1)
})

test('an admin selects their own or a shared model as a candidate, once', async () => {
  const admin = make({ role: 'admin' })
  const [first] = await admin.listTheses()
  const [other] = await admin.adminShared()
  const count = (await admin.adminCandidates()).length
  const mine = await admin.selectCandidate(first.id)
  assert.equal(mine.review, 'waiting')
  assert.equal(mine.thesisId, first.id)
  assert.equal((await admin.selectCandidate(first.id)).id, mine.id)
  // Another admin's shared model that is already a candidate is not added twice.
  assert.equal((await admin.selectCandidate(other.thesisId)).thesisId, other.thesisId)
  assert.equal((await admin.adminCandidates()).length, count + 1)
  assert.equal(await code(admin.selectCandidate('3f2b8c1e-6d4a-4b7e-9c10-2a5d7e8f9b01')), 'not-found')
})

test('admins see a budget, everyone else sees credits', async () => {
  assert.equal((await make().viewer()).quota.kind, 'credits')
  assert.equal((await make({ role: 'admin' }).viewer()).quota.kind, 'budget')
})
