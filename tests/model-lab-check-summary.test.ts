import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { camelizeKeys } from '../lib/model-lab/case'
import { blockingGuards, groupLine, guardLine, guardsUnreported, onlyNotRun, placeboGroup, readCheckSummary, tallyOf, PICKED_AFTER_LINE, SUMMARY_UNREADABLE, type CheckSummaryRead } from '../lib/model-lab/check-summary'
import { parseVariantDetail, reasonText, reasonWord } from '../lib/model-lab/results'
import { checkSummaryOf, servedCheckSummary } from '../lib/model-lab/fixtures/check-summary'
import { DEFAULT_FIXTURE_STATE, FixtureSource } from '../lib/model-lab/fixtures/source'
import { fixtureId } from '../lib/model-lab/fixtures/random'
import type { FixtureState } from '../lib/model-lab/fixtures/source'
import * as resultsView from '../lib/model-lab/results-view'

/*
 * `check_summary` (finance-backend, behind `CHECK_SUMMARY_ENABLED`, FV-41): the reader takes the
 * served block, camelized at the edge, and every way it can be missing; it never throws, and a
 * block that does not fit fails closed. The tally's numbers come from this block only.
 * tests/fixtures/check-summary-served.json is the backend's own output for one run on each plan.
 */

type Served = Readonly<Record<'free' | 'pro' | 'internal', Readonly<{ check_summary: unknown; 'unavailable.check_summary': string | null }>>>
const SERVED: Served = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'tests/fixtures/check-summary-served.json'), 'utf8'))
const SINGLE = fixtureId('test:one-2')
const camel = (x: unknown) => camelizeKeys<Record<string, unknown>>(x)
const read = (plan: keyof Served): CheckSummaryRead => readCheckSummary(camel(SERVED[plan].check_summary), SERVED[plan]['unavailable.check_summary'], true)
const proBlock = () => camel(SERVED.pro.check_summary)
const served = (r: CheckSummaryRead) => {
  assert.equal(r.kind, 'served')
  return (r as Extract<CheckSummaryRead, { kind: 'served' }>).summary
}

test('the served block reads as served on Pro and internal, with three groups in order and the luck rows withheld on Pro', () => {
  const pro = served(read('pro'))
  assert.deepEqual(Object.keys(pro.groups), ['claim', 'stress', 'guard'])
  assert.deepEqual(pro.groups.claim, { family: 'claim', counts: { holds: 0, doesNotHold: 0, unclear: 1, notEvaluated: 2, checks: 3 }, worst: 'unclear', doesNotApply: 0, notRequested: 0, withheld: 2 })
  assert.equal(pro.groups.guard.counts.checks, 6)
  assert.deepEqual(pro.unavailable, { placebo: 'not_built' })
  assert.equal(pro.guardsReason, 'guard_does_not_hold')
  assert.equal(pro.policy?.rigor, 'standard')
  const internal = served(read('internal'))
  assert.equal(internal.groups.claim?.withheld, 0)
  assert.equal(internal.groups.claim?.counts.checks, 5)
})

test('Free: null with its plan reason reads as unavailable, and the tally is locked, never a number', () => {
  const r = read('free')
  assert.deepEqual(r, { kind: 'unavailable', reason: 'pro_plan_required' })
  const tally = tallyOf(r)
  assert.equal(tally.kind, 'locked')
  assert.deepEqual(tally.kind === 'locked' && tally.stats.map((s) => [s.label, s.figure]), [['Claims', 'Locked'], ['Stress tests', 'Locked'], ['Guards', 'Locked']])
  assert.equal(blockingGuards(r), null)
})

test('absent (flag off, older backend) and every null reason: Being built in place, never counted from rows', () => {
  assert.deepEqual(readCheckSummary(undefined, undefined, false), { kind: 'absent' })
  assert.deepEqual(readCheckSummary(undefined, undefined, true), { kind: 'absent' })
  assert.deepEqual(tallyOf({ kind: 'absent' }), { kind: 'being-built', reason: null })
  assert.deepEqual(tallyOf(undefined), { kind: 'being-built', reason: null })
  for (const reason of ['results_expired', 'not_built', 'export_invalid']) {
    const r = readCheckSummary(null, reason, true)
    assert.deepEqual(r, { kind: 'unavailable', reason })
    assert.deepEqual(tallyOf(r), { kind: 'being-built', reason })
  }
  for (const reason of ['internal_plan_required', 'pro_plan_required']) assert.equal(tallyOf(readCheckSummary(null, reason, true)).kind, 'locked')
  // A null with no reason is not a reason: it reads as unreadable.
  assert.deepEqual(readCheckSummary(null, undefined, true), { kind: 'unavailable', reason: SUMMARY_UNREADABLE })
})

test('a block that does not fit the contract fails closed to unavailable and never throws', () => {
  const base = proBlock()
  const groups = base.groups as Record<string, unknown>[]
  const misfits: Readonly<Record<string, unknown>> = {
    'not an object': 'three of five',
    'an array': [base],
    'another version': { ...base, version: 2 },
    'groups missing': { ...base, groups: undefined },
    'counts that do not add up': { ...base, groups: [{ ...groups[0], counts: { holds: 9, doesNotHold: 0, unclear: 0, notEvaluated: 0, checks: 2 } }, groups[1], groups[2]] },
    'a negative count': { ...base, groups: [{ ...groups[0], counts: { holds: -1, doesNotHold: 0, unclear: 2, notEvaluated: 2, checks: 3 } }, groups[1], groups[2]] },
    'a worst its counts do not give': { ...base, groups: [{ ...groups[0], worst: 'holds' }, groups[1], groups[2]] },
    'an unknown family': { ...base, groups: [{ ...groups[0], family: 'luck' }, groups[1], groups[2]] },
    'groups out of order': { ...base, groups: [groups[1], groups[0], groups[2]] },
    'a family twice': { ...base, groups: [groups[0], groups[0], groups[2]] },
    'no guard group': { ...base, groups: [groups[0], groups[1]] },
    'a family left out unnamed': { ...base, groups: [groups[1], groups[2]] },
    'a guard group with unclear guards': { ...base, groups: [groups[0], groups[1], { ...groups[2], counts: { holds: 3, doesNotHold: 1, unclear: 1, notEvaluated: 1, checks: 6 } }] },
    'an unknown blocking guard': { ...base, guardsBlocking: [{ id: 'made_up', state: 'does_not_hold', reason: null }] },
    'holding with a blocking guard': { ...base, guardsHold: true, guardsReason: null },
    'not holding without a reason': { ...base, guardsReason: null },
    'an unknown reason': { ...base, guardsReason: 'because' },
  }
  for (const [label, value] of Object.entries(misfits)) {
    assert.doesNotThrow(() => readCheckSummary(value, null, true), label)
    assert.deepEqual(readCheckSummary(value, null, true), { kind: 'unavailable', reason: SUMMARY_UNREADABLE }, label)
  }
})

test('four groups (placebo served under policy v3) and the guards alone (rigor not recorded) both read', () => {
  const base = proBlock()
  const groups = base.groups as Record<string, unknown>[]
  const placebo = { family: 'placebo', counts: { holds: 3, doesNotHold: 1, unclear: 1, notEvaluated: 0, checks: 5 }, worst: 'does_not_hold', doesNotApply: 0, notRequested: 0, withheld: 0 }
  const four = readCheckSummary({ ...base, groups: [...groups, placebo], unavailable: {} }, null, true)
  assert.deepEqual(Object.keys(served(four).groups), ['claim', 'stress', 'guard', 'placebo'])
  assert.equal(placeboGroup(four)?.counts.checks, 5)
  // The tally keeps three counts: the placebo group is the audit row's value, never a fourth stat or a total.
  const t = tallyOf(four)
  assert.equal(t.kind === 'served' && t.stats.length, 3)
  const guardsOnly = readCheckSummary({ ...base, policy: null, groups: [groups[2]], unavailable: { claim: 'rigor_not_recorded', stress: 'rigor_not_recorded', placebo: 'not_built' } }, null, true)
  const g = tallyOf(guardsOnly)
  assert.equal(g.kind, 'served')
  if (g.kind !== 'served') return
  assert.deepEqual(g.stats.map((s) => [s.family, s.figure]), [['claim', 'Not recorded'], ['stress', 'Not recorded'], ['guard', '3 of 6']])
  assert.equal(g.caption, 'Rigor not recorded · each group counted on its own')
})

test('the tally: three counts in page order with their states, the withheld rows, and no total', () => {
  const t = tallyOf(read('pro'))
  assert.equal(t.kind, 'served')
  if (t.kind !== 'served') return
  assert.deepEqual(t.stats.map((s) => [s.label, s.figure, s.states.map((x) => `${x.state}:${x.n}`).join(' '), s.locked]), [
    ['Claims hold', '0 of 3', 'unclear:1 not_evaluated:2', 2],
    ['Stress tests hold', '0 of 5', 'not_evaluated:5', 0],
    ['Guards hold', '3 of 6', 'does_not_hold:1 not_evaluated:2', 0],
  ])
  assert.equal(t.stats[0].name, 'Claims: 0 of 3 hold, 1 unclear, 2 not run. 2 more are locked on your plan.')
  assert.equal(t.caption, 'Standard rigor · each group counted on its own')
  assert.equal(t.picked, false)
  // No total anywhere: no stat sums two groups.
  assert.ok(!t.stats.some((s) => s.figure === '3 of 14' || s.figure.endsWith('of 14')))
  // Quick rigor: no stress checks asked for reads "None", not "0 of 0".
  const base = proBlock()
  const groups = base.groups as Record<string, unknown>[]
  const quick = tallyOf(readCheckSummary({ ...base, groups: [groups[0], { ...groups[1], counts: { holds: 0, doesNotHold: 0, unclear: 0, notEvaluated: 0, checks: 0 }, worst: null }, groups[2]] }, null, true))
  assert.equal(quick.kind === 'served' && quick.stats[1].figure, 'None')
  assert.equal(quick.kind === 'served' && quick.stats[1].label, 'Stress tests asked for')
})

test('picked after results: the whole sentence is in the Claims stat name', () => {
  const t = tallyOf(readCheckSummary({ ...proBlock(), pickedAfterResults: true }, null, true))
  assert.equal(t.kind === 'served' && t.picked, true)
  assert.ok(t.kind === 'served' && t.stats[0].name.endsWith(` ${PICKED_AFTER_LINE}`))
  assert.equal(PICKED_AFTER_LINE, 'Picked after results: can hold only on the hold-out.')
  assert.ok(t.kind === 'served' && !t.stats[1].name.includes(PICKED_AFTER_LINE))
})

test('the guard warning names every blocking guard worst first, counting guards not run', () => {
  // Served order: traded_after_signal (not run), costs_charged (not run), period_used_vs_asked (does not hold).
  const b = blockingGuards(read('pro'))!
  assert.deepEqual(b.all.map((g) => g.id), ['period_used_vs_asked', 'traded_after_signal', 'costs_charged'])
  assert.equal(b.first.id, 'period_used_vs_asked')
  assert.equal(b.more, 2)
  assert.deepEqual(guardLine(read('pro')), { text: '3 of 6 hold', states: [{ state: 'does_not_hold', n: 1 }, { state: 'not_evaluated', n: 2 }], words: '3 of 6 hold, 1 does not hold, 2 not run', withheld: 0 })
  // Holding guards warn about nothing.
  const base = proBlock()
  const groups = base.groups as Record<string, unknown>[]
  const holding = readCheckSummary({ ...base, groups: [groups[0], groups[1], { ...groups[2], counts: { holds: 6, doesNotHold: 0, unclear: 0, notEvaluated: 0, checks: 6 }, worst: 'holds' }], guardsHold: true, guardsReason: null, guardsBlocking: [] }, null, true)
  assert.equal(blockingGuards(holding), null)
  // Mixed: one guard does not hold, so the warning is a failure, not "not run".
  assert.equal(onlyNotRun(b), false)
  const notRunOnly = readCheckSummary({ ...base, guardsBlocking: (base.guardsBlocking as Record<string, unknown>[]).filter((g) => g.state === 'not_evaluated') }, null, true)
  assert.equal(onlyNotRun(blockingGuards(notRunOnly)!), true)
})

test('each phone line reads its served group, never the rows it folds; nothing served is null', () => {
  const claim = groupLine(read('pro'), 'claim')!
  assert.match(claim.text, /^\d+ of \d+ hold$|^Locked$|^None$/)
  const served = read('pro')
  assert.equal(served.kind, 'served')
  if (served.kind === 'served') {
    const c = served.summary.groups.claim!.counts
    if (c.checks) assert.equal(claim.text, `${c.holds} of ${c.checks} hold`)
    assert.equal(claim.withheld, served.summary.groups.claim!.withheld)
  }
  assert.equal(groupLine(undefined, 'claim'), null)
  assert.equal(groupLine({ kind: 'absent' }, 'stress'), null)
  assert.equal(groupLine({ kind: 'unavailable', reason: 'pro_plan_required' }, 'guard'), null)
  // A family the summary does not serve has no line: the page says "Being built" in its place.
  if (served.kind === 'served') {
    const { stress: _s, ...groups } = served.summary.groups
    void _s
    assert.equal(groupLine({ kind: 'served', summary: { ...served.summary, groups } }, 'stress'), null)
  }
})

test('the detail read carries check_summary through the edge: served, null with its reason, and absent', () => {
  // The backend's own Pro detail body (tests/fixtures/plan-reasons), with the summary as each case serves it.
  const body: Record<string, unknown> = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'tests/fixtures/plan-reasons/detail.pro.json'), 'utf8'))
  const detail = (extra: Record<string, unknown>) => {
    const { check_summary: _drop, ...rest } = body
    void _drop
    return parseVariantDetail(camel({ ...rest, ...extra, unavailable: { ...(rest.unavailable as object), ...((extra.unavailable as object) ?? {}) } }))
  }
  assert.equal(detail({ check_summary: SERVED.pro.check_summary }).checkSummary?.kind, 'served')
  assert.deepEqual(detail({ check_summary: null, unavailable: { check_summary: 'pro_plan_required' } }).checkSummary, { kind: 'unavailable', reason: 'pro_plan_required' })
  assert.deepEqual(detail({}).checkSummary, { kind: 'absent' })
  assert.deepEqual(detail({ check_summary: { version: 1 } }).checkSummary, { kind: 'unavailable', reason: SUMMARY_UNREADABLE })
})

test('the fixtures serve the shape the backend serves, through the page reader, on every plan and state', async () => {
  const sourceOf = (state: Partial<FixtureState>) => new FixtureSource({ ...DEFAULT_FIXTURE_STATE, detail: 'v2', ...state })
  // The fixture source hands the page its detail as read (no second parse), so the summary is already the reader's.
  const first = async (src: FixtureSource) => {
    const results = await src.getTestResults(SINGLE)
    return src.getVariantDetail(results.id, results.variants[0].id)
  }
  assert.equal((await first(sourceOf({ plan: 'pro' }))).checkSummary?.kind, 'served')
  assert.equal((await first(sourceOf({ plan: 'internal' }))).checkSummary?.kind, 'served')
  const free = await first(sourceOf({ plan: 'free' }))
  assert.equal(free.checkSummary?.kind, 'unavailable')
  assert.equal(tallyOf(free.checkSummary).kind, 'locked')
  // The audit is Pro's: null with the plan reason on Free.
  assert.equal(free.leakageAudit, null)
  assert.ok(free.unavailable.leakageAudit)
  assert.equal((await first(sourceOf({ summary: 'absent' }))).checkSummary?.kind, 'absent')
  assert.deepEqual((await first(sourceOf({ summary: 'malformed' }))).checkSummary, { kind: 'unavailable', reason: SUMMARY_UNREADABLE })
  assert.deepEqual((await first(sourceOf({ summary: 'expired' }))).checkSummary, { kind: 'unavailable', reason: 'results_expired' })
  // The served sample: one guard does not hold and two were not run, named worst first.
  const sample = await first(sourceOf({ guards: 'sample' }))
  assert.deepEqual(blockingGuards(sample.checkSummary)?.all.map((g) => g.id), ['period_used_vs_asked', 'traded_after_signal', 'costs_charged'])
  // The fixture's JSON is the camelized backend shape: the same reader reads the backend's own output.
  const raw = servedCheckSummary(null, [], 'pro', 'served', null)
  assert.equal(readCheckSummary(raw.value, raw.reason, true).kind, 'served')
  assert.equal(checkSummaryOf(null, [], 'free', 'served', null).kind, 'unavailable')
})

test('the page counts no check rows: the row tally is gone', () => {
  assert.ok(!('tally' in resultsView))
  const tab = fs.readFileSync(path.join(process.cwd(), 'components/model-lab/results/ChecksTab.tsx'), 'utf8')
  // The tally is drawn from `tallyOf(summary)` only.
  assert.match(tab, /tallyOf\(summary\)/)
  assert.doesNotMatch(tab, /glyph === 'holds'\)\.length/)
})

test('an old run without guard records says the served reason, never "none asked for", and names no guard', () => {
  // As finance-backend serves it: a guard group of 0 checks, guards_hold false, guards_incomplete, nothing blocking by name.
  const base = proBlock()
  const groups = base.groups as Record<string, unknown>[]
  const old = readCheckSummary({ ...base, groups: [groups[0], groups[1], { ...groups[2], counts: { holds: 0, doesNotHold: 0, unclear: 0, notEvaluated: 0, checks: 0 }, worst: null }], guardsHold: false, guardsReason: 'guards_incomplete', guardsBlocking: [] }, null, true)
  assert.equal(old.kind, 'served')
  assert.equal(guardsUnreported(old), 'guards_incomplete')
  assert.equal(blockingGuards(old), null)
  const tally = tallyOf(old)
  assert.equal(tally.kind, 'served')
  if (tally.kind !== 'served') return
  const guard = tally.stats.find((st) => st.family === 'guard')!
  assert.equal(guard.figure, reasonWord('guards_incomplete'))
  assert.equal(guard.name, `Guards: ${reasonText('guards_incomplete')}`)
  assert.doesNotMatch(`${guard.figure} ${guard.label} ${guard.name}`, /none|asked for/i)
  assert.equal(groupLine(old, 'guard')!.text, reasonWord('guards_incomplete'))
  // Guards that hold, or that are named, are not "unreported".
  assert.equal(guardsUnreported(read('pro')), null)
  // The fixture serves the same shape.
  const fixture = checkSummaryOf(null, null, 'pro', 'no-guards', null)
  assert.equal(guardsUnreported(fixture), 'guards_incomplete')
})
