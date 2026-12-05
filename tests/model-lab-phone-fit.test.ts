import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { parseCapabilities, type Capabilities, type CapabilityJob } from '../lib/model-lab/capabilities'
import {
  JOB_NO_VERB_REASON,
  PHONE_OPEN_SETTINGS,
  PHONE_OPEN_TILES,
  PHONE_OPEN_UNIVERSES,
  jobAvailability,
  jobSelectable,
  phoneFolded,
  requestGate,
  stepOfCompared,
} from '../lib/model-lab/composer-steps'
import { MAX_HUES_PER_SCREEN, heldHue, screenHues } from '../lib/model-lab/frame'
import { CAPABILITIES_V1 } from '../lib/model-lab/fixtures/capabilities-v1'
import { cn } from '../lib/utils'
import { PHONE_OPEN_NOTES, PHONE_OPEN_RUNS, phoneFoldAttr, phoneFoldCount } from '../lib/model-lab/phone-fold'
import { TICK_LABEL_GAP, visibleTickLabels } from '../lib/model-lab/value-track'

/*
 * FIX-P: the Lab on a phone (FV-35, one screen plus at most one fold), the stale universe
 * answer, "Change values" across steps, a job that cannot be picked, the three-hue cap and
 * the class merge that dropped the type tokens.
 */

const caps = (): Capabilities => parseCapabilities(structuredClone(CAPABILITIES_V1))
const read = (relativePath: string) => fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8')

/* ---------- phone length ---------- */

test('a phone folds past the cap, keeps the chosen item open, and folds nothing under the cap', () => {
  assert.deepEqual([...phoneFolded(7, 2)], [2, 3, 4, 5, 6])
  assert.deepEqual([...phoneFolded(7, 2, [5])], [2, 3, 4, 6])
  assert.equal(phoneFolded(2, 2).size, 0)
  assert.equal(phoneFolded(3, 4).size, 0)
  // A chosen index of -1 (nothing chosen) keeps nothing extra.
  assert.deepEqual([...phoneFolded(5, 4, [-1])], [4])
  assert.ok(PHONE_OPEN_SETTINGS >= 1 && PHONE_OPEN_TILES >= 2 && PHONE_OPEN_UNIVERSES >= 2)
})

test('the composer folds on a phone only, and keeps every control rendered', () => {
  const steps = read('components/model-lab/composer/Steps.tsx')
  const composer = read('components/model-lab/Composer.tsx')
  // The fold is a phone-only class: md and up (and lg for Your run) draw everything.
  assert.match(steps, /'max-md:hidden'/)
  assert.match(steps, /data-phone-more=""[\s\S]*?md:hidden/)
  assert.match(steps, /aria-expanded=\{open\}/)
  assert.match(steps, /\{open \? 'Show fewer' : `Show \$\{folded\} more`\}/)
  // "Every setting" stays a closed disclosure; on a phone it sits behind the same "Show N more"
  // (one line, not two) unless one of its settings is compared.
  assert.match(steps, /<details id=\{everyId\} className=\{cn\('rounded-md border border-\[var\(--line\)\]', foldEvery && !more && 'max-md:hidden'\)\} data-every-setting="">/)
  assert.match(steps, /const foldEvery = folded\.size > 0 && expert\.length > 0 && !expert\.some\(\(s\) => valuesFor\(s, ctx\)\.length > 1\)/)
  // The one "Show N more" controls the list, "Every setting" and the settings off for this setup it opens.
  assert.match(steps, /const controls = \[listId, foldEvery \? everyId : null, foldOff \? offId : null\]\.filter\(Boolean\)\.join\(' '\)/)
  assert.match(steps, /const foldOff = folded\.size > 0 && off\.length > 0/)
  assert.match(steps, /<PhoneMore folded=\{reached\} open=\{more\} onToggle=\{\(\) => setMore\(\(m\) => !m\)\} controls=\{controls\} \/>/)
  // The stocks step's run size reads in Your run on a phone, not twice.
  assert.match(composer, /<div className="max-md:hidden">\s*<RunSizeMeter size=\{size\} \/>/)
  // Your run: a Details toggle, hidden at lg, folds run size, allowance and variants on a phone only.
  assert.match(composer, /const runFolded = runOpen \? undefined : 'max-lg:hidden'/)
  assert.match(composer, /data-composer-run-toggle=""/)
  assert.match(composer, /data-composer-run-details=""/)
  // Start run is never folded: the spend block keeps the button outside any folded wrapper.
  assert.match(composer, /<div className="space-y-4 border-t border-\[var\(--line\)\] pt-4" data-composer-spend="">/)
  // A blocking finding stays in view.
  assert.match(composer, /shownQuote\.findings\.some\(\(f\) => f\.severity === 'block'\) \? undefined : runFolded/)
  // Review on a phone: the checks and the price open from one line each.
  assert.match(composer, /data-review-checks-toggle=""/)
  assert.match(composer, /className=\{checksOpen \? undefined : 'max-md:hidden'\} data-review-checks=""/)
  assert.match(composer, /data-review-quote-toggle=""/)
  // Stocks and Features draw their own block first, so their settings fold from the start:
  // Features through its list, Stocks inside the one fold with prices on file and what is stored.
  assert.equal(composer.match(/phoneOpen=\{0\}/g)?.length, 1)
  assert.match(composer, /<PhoneFold count=\{editorSettings\(section\)\.length \+ 2\} className="md:contents"[\s\S]*?>\s*<div className="min-w-0 space-y-4 md:col-start-2 md:row-start-1">\s*<SettingsList settings=\{editorSettings\(section\)\}/)
})

test('heavy Runs on a phone: one-line group heads, and the job heading leaves only to the switcher', () => {
  const page = read('app/(app)/lab/runs/page.tsx')
  const table = read('components/model-lab/runs/RunsTable.tsx')
  assert.match(page, /choices\.length > 1 && !tag && 'max-sm:sr-only'\)\} data-runs-heading=""/)
  assert.match(table, /className="flex flex-nowrap items-center gap-x-3 gap-y-1 sm:flex-wrap"/)
})

/* ---------- the stale universe answer ---------- */

test('only the latest universe request may land; switching kind drops a late answer', () => {
  const gate = requestGate()
  const sector = gate.open()
  assert.equal(gate.current(sector), true)
  // The reader switches to "One stock" before the sector list arrives.
  gate.cancel()
  assert.equal(gate.current(sector), false)
  const etfs = gate.open()
  const again = gate.open()
  assert.equal(gate.current(etfs), false)
  assert.equal(gate.current(again), true)
})

test('the composer checks the gate before applying a resolver answer, and pickKind cancels', () => {
  const composer = read('components/model-lab/Composer.tsx')
  const resolve = composer.slice(composer.indexOf('async function resolve('), composer.indexOf('function pickKind('))
  assert.match(resolve, /const ticket = resolveGate\.current\.open\(\)/)
  const answered = resolve.indexOf("setUniverseState({ phase: 'answered'")
  const guard = resolve.indexOf('if (!resolveGate.current.current(ticket)) return')
  assert.ok(guard > 0 && guard < answered, 'the guard comes before the answer is applied')
  assert.equal(resolve.match(/if \(!resolveGate\.current\.current\(ticket\)\) return/g)?.length, 2, 'the failure path is guarded too')
  const pick = composer.slice(composer.indexOf('function pickKind('), composer.indexOf('function applyFix('))
  assert.match(pick, /resolveGate\.current\.cancel\(\)/)
})

/* ---------- "Change values" reaches a setting on another step ---------- */

test('a compared setting maps to the step that draws it', () => {
  const c = caps()
  assert.equal(stepOfCompared(c, {}), null)
  assert.equal(stepOfCompared(c, { model: ['ridge'] }), null)
  assert.equal(stepOfCompared(c, { model: ['ridge', 'gbm'] }), 'model')
  assert.equal(stepOfCompared(c, { history: [3, 5] }), 'stocks')
  // A sentence field compared over several values (the horizon) belongs to the Target step.
  const target = c.sections.find((s) => s.id === 'target')!.settings.find((s) => s.mirrors === 'sentence.horizons' || s.draft === 'sentence.horizons')
  if (target) assert.equal(stepOfCompared(c, {}, { horizons: [5, 10] }), 'target')
})

test('Change values opens the owning step when its control is not drawn', () => {
  const composer = read('components/model-lab/Composer.tsx')
  const fn = composer.slice(composer.indexOf('function focusCompared('), composer.indexOf('function focusStocks('))
  assert.match(fn, /stepOfCompared\(capabilities, draft\.values, sentence\)/)
  assert.match(fn, /if \(owner\) go\(owner, focus\)/)
  assert.match(fn, /block\.open = true/)
})

/* ---------- a job that cannot be picked ---------- */

test('a job served available without a verb reads "Not yet" with a reason, never "Available"', () => {
  const c = caps()
  const base = c.jobs.find((j) => jobSelectable(j))!
  const noVerb: CapabilityJob = { ...base, id: 'fair_value_x', derivedFrom: null }
  assert.equal(jobSelectable(noVerb), false)
  const tag = jobAvailability(noVerb)
  assert.equal(tag.state, 'not_yet')
  assert.equal(tag.reason, JOB_NO_VERB_REASON)
  assert.ok(JOB_NO_VERB_REASON.split(/\s+/).length <= 14)
  // A pickable job and a job served not available keep their own tags.
  assert.deepEqual(jobAvailability(base), base.availability)
  const notYet = c.jobs.find((j) => j.availability.state !== 'available')
  if (notYet) assert.deepEqual(jobAvailability(notYet), notYet.availability)
})

/* ---------- at most three family hues a screen ---------- */

test('the first three distinct hues in render order keep their colour; later families draw in ink', () => {
  const held = screenHues(['Momentum', 'Other', 'Momentum', 'Volatility', 'Liquidity', 'Quality', 'Value'])
  assert.equal(MAX_HUES_PER_SCREEN, 3)
  assert.deepEqual([...held], ['momentum', 'calm', 'volume'])
  assert.equal(heldHue('Momentum', held), 'momentum')
  assert.equal(heldHue('Quality', held), null)
  assert.equal(heldHue('Other', held), null)
  // Without a cap a mark keeps its own hue (single-mark screens).
  assert.equal(heldHue('Quality'), 'quality')
  // Families with no hue never use up a place.
  assert.deepEqual([...screenHues([null, 'Macro', undefined, 'Growth'])], ['growth'])
})

test('every Lab screen with family hues passes its held set to the marks', () => {
  const sites: readonly [string, RegExp][] = [
    ['app/(app)/lab/page.tsx', /const held = screenHues\(/],
    ['components/model-lab/home/LabHome.tsx', /<FamilyMark family=\{thesisFamily\(t\)\} held=\{held\}/],
    ['components/model-lab/home/LabHome.tsx', /<FamilyMark family=\{families\.get\(m\.thesisId\) \?\? 'Other'\} held=\{held\}/],
    ['components/model-lab/runs/RunsTable.tsx', /const held = screenHues\(/],
    // Models (round 3): each model's family mark, as on the board, no longer the job heading (review "passes blindly").
    ['app/(app)/lab/models/page.tsx', /const held = screenHues\(shown\.flatMap\(\(s\) => s\.rows\.map\(\(r\) => r\.family\)\)\)/],
    ['components/model-lab/models/ModelsParts.tsx', /<FamilyMark family=\{row\.family\} held=\{held\}>/],
    ['components/model-lab/composer/Steps.tsx', /<FamilyMark family=\{family\.id\} held=\{held\} \/>/],
    ['app/(app)/lab/features/page.tsx', /const held = groupHues\(view\.groups\)/],
    ['app/(app)/lab/features/sets/page.tsx', /const held = groupHues\(sets\)/],
  ]
  for (const [file, pattern] of sites) assert.match(read(file), pattern, file)
})

/* ---------- the class merge ---------- */

test('cn keeps a type token beside a text colour, and a later size still wins', () => {
  assert.equal(cn('text-caption text-content-muted', undefined), 'text-caption text-content-muted')
  assert.equal(cn('text-label-sm', 'text-content-primary'), 'text-label-sm text-content-primary')
  assert.equal(cn('text-content-primary', 'text-caption'), 'text-content-primary text-caption')
  assert.equal(cn('text-sm', 'text-caption'), 'text-caption')
  assert.equal(cn('text-caption', 'text-body-sm'), 'text-body-sm')
  assert.equal(cn('text-content-muted', 'text-content-primary'), 'text-content-primary')
})

test('availability tags are at least 12px (FV-35)', () => {
  assert.match(read('components/model-lab/frame/AvailTag.tsx'), /font-mono text-\[12px\]/)
})

test('the composer draws rail, step, then Your run, so Tab follows the reading order at every width', () => {
  const composer = read('components/model-lab/Composer.tsx')
  const rail = composer.indexOf('<StepRail')
  const step = composer.indexOf('data-composer-step={step}')
  const aside = composer.indexOf('<aside aria-label={SUMMARY}')
  assert.ok(rail > 0 && rail < step && step < aside)
  assert.doesNotMatch(composer, /className="contents lg:/)
})

/* ---------- POLISH: the thesis page and the dossier on a phone, 12 px text, value lines ---------- */

test('a thesis list opens its first items on a phone and marks the rest', () => {
  assert.deepEqual(phoneFoldAttr(true), { 'data-phone-fold': '' })
  assert.deepEqual(phoneFoldAttr(false), {})
  assert.equal(phoneFoldCount(12, PHONE_OPEN_RUNS), 12 - PHONE_OPEN_RUNS)
  assert.equal(phoneFoldCount(1, PHONE_OPEN_NOTES), 0)
  assert.ok(PHONE_OPEN_RUNS >= 1 && PHONE_OPEN_NOTES >= 1)
})

test('the phone folds are below md only, keep focus in place, and drop nothing', () => {
  const fold = read('components/model-lab/PhoneFold.tsx')
  // The toggles hide at md; the folded content hides below md only.
  assert.match(fold, /focus-visible:outline-\[var\(--accent\)\] md:hidden'/)
  assert.match(fold, /!open && 'max-md:hidden'/)
  assert.match(fold, /!open && 'max-md:\[&_\[data-phone-fold\]\]:hidden'/)
  assert.match(fold, /aria-expanded=\{open\} aria-controls=\{id\}/)
  assert.match(fold, /\{open \? 'Hide' : summary\}/)
  assert.match(fold, /\{open \? 'Show fewer' : `Show \$\{folded\} more`\}/)
})

test('the thesis page folds on a phone: drivers, extra runs, notes, the note form and versions', () => {
  const latest = read('components/model-lab/thesis/LatestRun.tsx')
  const runs = read('components/model-lab/thesis/RunsBlock.tsx')
  const notes = read('components/model-lab/thesis/NotesBlock.tsx')
  const page = read('app/(app)/lab/theses/[id]/page.tsx')
  // Which stocks drove it opens from one line that keeps its count in view.
  assert.match(latest, /<PhoneGroup label="Stocks and data" summary=\{dataSummary\(e\)\} data="stocks-data">/)
  assert.match(latest, /<PhoneFolded first=\{[^}]+\}>\s*<Contributions rows=\{e\.contributions\} \/>\s*<\/PhoneFolded>/)
  // The figures, the chart and the checks stay in view; the checks are never folded.
  assert.doesNotMatch(latest, /<PhoneLine[^>]*>\s*<RunOutcome/)
  assert.doesNotMatch(latest, /<PhoneLine[^>]*>\s*<Facts/)
  // Runs listed from the thesis: the first open, the rest behind "Show N more".
  assert.match(runs, /<PhoneMoreList folded=\{phoneFoldCount\(tests\.length, PHONE_OPEN_RUNS\)\}/)
  assert.match(runs, /\{\.\.\.phoneFoldAttr\(index >= PHONE_OPEN_RUNS\)\}/)
  // Stocks left out and stale prices stay in view on a phone; only the routine data facts fold.
  assert.match(latest, /const Used = partial \? 'div' : PhoneFolded/)
  assert.match(latest, /\{e\.staleDays \? \(\s*<div className="space-y-1">/)
  // Runs from the run index: the same cap; the shared table folds nothing unless asked.
  const table = read('components/model-lab/runs/RunsTable.tsx')
  assert.match(page, /<PhoneMoreList folded=\{phoneFoldCount\(runIndex\.data\.items\.length, PHONE_OPEN_RUNS\)\}/)
  assert.match(page, /phoneOpen=\{PHONE_OPEN_RUNS\}\s*phoneHeads=\{false\}/)
  assert.match(table, /!phoneHeads && 'max-md:hidden'/)
  // The benchmark days fold with the stocks and data; the stats and the chart stay.
  assert.match(latest, /<RunOutcome perf=\{perf\} depth=\{depth\} days=\{false\} \/>/)
  assert.match(latest, /<PhoneFolded first className="md:-mt-1">\s*<BenchmarkDays perf=\{perf\} \/>/)
  assert.match(table, /folded=\{phoneOpen !== undefined && before\[g\] \+ i >= phoneOpen\}/)
  assert.match(table, /data-run-row=\{item\.testId\} \{\.\.\.phoneFoldAttr\(folded\)\}/)
  // Notes: the newest open, the form behind "New note" once notes exist, versions on one line.
  assert.match(notes, /<PhoneMoreList folded=\{phoneFoldCount\(list\.length, PHONE_OPEN_NOTES\)\}>/)
  assert.match(notes, /\{\.\.\.phoneFoldAttr\(index >= PHONE_OPEN_NOTES\)\}/)
  assert.match(notes, /const formFolded = notes\.length > 0 && !phoneForm/)
  assert.match(notes, /className=\{formFolded \? 'max-md:hidden' : undefined\} data-note-form=""/)
  assert.match(notes, /'md:hidden'\)\}\s*data-note-toggle=""/)
  assert.match(notes, /<PhoneLine label="Versions" summary=\{currentVersion\(versions\)\} data="versions">/)
  // A phone-only rhythm; md and up keep the desktop spacing.
  assert.match(page, /<div className="space-y-4 md:space-y-5">/)
})

test('the versions line names how many and the current one', () => {
  const src = read('components/model-lab/thesis/NotesBlock.tsx')
  assert.match(src, /return current \? `\$\{versions\.length\} · \$\{current\.label\} current` : `\$\{versions\.length\}`/)
})

test('the dossier facts sit two across on a phone, five at lg (round-3 FeaturesDossier)', () => {
  const src = read('components/model-lab/features/DossierParts.tsx')
  assert.match(src, /className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-\[var\(--line\)\] bg-\[var\(--line\)\] lg:grid-cols-5"/)
  // The fifth fact takes the whole last row on a phone.
  assert.match(src, /wide && 'col-span-2 lg:col-span-1'/)
  assert.match(src, /label="Kept models using it"\n\s+wide\n/)
})

test('Lab text is at least 12px: no 9, 10 or 11 px class, micro token or small SVG font', () => {
  const roots = ['components/model-lab', 'app/(app)/lab']
  const files: string[] = []
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(path.join(process.cwd(), dir), { withFileTypes: true })) {
      const rel = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(rel)
      else if (/\.tsx?$/.test(entry.name)) files.push(rel)
    }
  }
  roots.forEach(walk)
  assert.ok(files.length > 50)
  for (const file of files) {
    const src = read(file)
    assert.doesNotMatch(src, /text-\[(?:[0-9]|1[01])(?:\.\d+)?px\]/, `${file}: a text size under 12px`)
    assert.doesNotMatch(src, /\btext-(?:micro|2xs)\b/, `${file}: a type token under 12px`)
    assert.doesNotMatch(src, /fontSize=\{(?:[0-9]|1[01])\}/, `${file}: an SVG font size under 12`)
  }
})

test('the equity chart is shorter on a phone and its labels are 12px', () => {
  const src = read('components/model-lab/EquityChart.tsx')
  assert.match(src, /const height = narrow \? Math\.min\(fullHeight, PHONE_HEIGHT\) : fullHeight/)
  assert.match(src, /export const PHONE_HEIGHT = 150/)
  assert.doesNotMatch(src, /text-\[\d+px\]/)
})

test('value-line labels thin out so they never run together; the chosen value and the ends stay first', () => {
  const tick = (x: number, chosen = false) => ({ x, width: 30, chosen })
  // Wide line: everything fits.
  assert.deepEqual([...visibleTickLabels([tick(0), tick(100), tick(200)])].sort(), [0, 1, 2])
  // "252d 504d 756d" on a phone: 20 px apart, 30 px labels. The chosen middle wins over the ends.
  assert.deepEqual([...visibleTickLabels([tick(0), tick(20, true), tick(40)])], [1])
  // Nothing chosen: the two ends, then a middle label only where it clears both.
  assert.deepEqual([...visibleTickLabels([tick(0), tick(20), tick(80)])].sort(), [0, 2])
  assert.deepEqual([...visibleTickLabels([tick(0), tick(30 + TICK_LABEL_GAP), tick(200)])].sort(), [0, 1, 2])
  // Every kept pair clears its labels plus the gap.
  const many = Array.from({ length: 12 }, (_, i) => tick(i * 25, i === 7))
  const kept = [...visibleTickLabels(many)]
  assert.ok(kept.includes(7) && kept.includes(0) && kept.includes(11))
  for (const a of kept) for (const b of kept) if (a !== b) assert.ok(Math.abs(many[a].x - many[b].x) >= 30 + TICK_LABEL_GAP)
})

test('a value line hides a dropped label visually only; its button keeps the full name', () => {
  const src = read('components/model-lab/ValueTrack.tsx')
  assert.match(src, /aria-label=\{format\(preset\)\}/)
  assert.match(src, /shownTicks && !shownTicks\.has\(preset\) && 'invisible'/)
  assert.match(src, /new ResizeObserver/)
})

test('the "click or drag" help is a description in settings, written once in the sentence editor', () => {
  const track = read('components/model-lab/ValueTrack.tsx')
  const editor = read('components/model-lab/ParamEditor.tsx')
  const sentence = read('components/model-lab/SentenceBuilder.tsx')
  assert.match(track, /className=\{help === 'visible' \? 'text-caption text-content-muted' : 'sr-only'\} data-track-help=\{help\}/)
  assert.match(track, /aria-describedby=\{helpId\}/)
  assert.match(editor, /help="described"/)
  assert.doesNotMatch(sentence, /help="described"/)
})
