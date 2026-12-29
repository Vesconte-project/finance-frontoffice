import type { Capabilities, CapabilityJob, CapabilitySetting, CapabilityStart } from './capabilities'
import { RIGOR_WORDS } from './check-policy'
import { BOARD_WORDS, benchmarkBlock } from './composer-board'
import { COMPOSER_STEPS, bindingOf, constraintChoices, editorSettings, paramFromSetting, sectionOf, settingApplies, shownValues, type ComposerStep } from './composer-steps'
import type { ParamValue } from './contract'
import { doesNeedsBenchmark } from './thesis-sentence'
import { PARAMS, countCombinations, formatValue, type ParamDef } from './params'
import { draftSearch, rangeText, type SearchDraft } from './search'
import { formatSetting, modelSpec, presetSpec, type SettingsCatalogue } from './settings'

/*
 * "What this test uses" (components/model-lab/ReviewSummary.tsx): the draft on screen in words.
 * The question's own choices always, then every setting that is not where a new test starts, so
 * nothing set elsewhere is left for the reader to find. Read from the draft itself, never from
 * where it came from.
 */

export type ReviewRow = Readonly<{
  id: string
  label: string
  text: string
  /** The step that changes it; null when no control on the page does. */
  step: ComposerStep | null
  /** The sentence above the steps says it in full: on a phone it opens from the list's own line. */
  said?: true
  /** Set when the choice makes past results look better than trading would: read first. */
  note?: string
}>

const EARLIER = 'As trained in the earlier run'

/** Choices that make past results look better: each with the value that does it and one line that says why. */
export const FLATTERING: Readonly<Record<string, Readonly<{ value: ParamValue; note: string }>>> = {
  cost: { value: 0, note: 'Real trades cost something.' },
  slip: { value: 0, note: 'Real prices move as you trade.' },
  exec: { value: 'signal_close', note: 'Real trades come after the signal.' },
  lag: { value: 0, note: 'Real data arrives later.' },
}

const sameValues = (a: readonly ParamValue[], b: readonly ParamValue[]) => a.length === b.length && a.every((v) => b.includes(v))

function listText(parts: readonly string[]): string {
  return parts.length <= 1 ? parts[0] ?? '' : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

/** "10 days", "5, 10 and 20 days", "55% and 60%": each value in its setting's own words. */
function valuesText(param: ParamDef | null, values: readonly ParamValue[], options?: Readonly<Record<string, string>>): string {
  if (!param) return listText(values.map(String))
  if (param.kind === 'num' && values.length > 1 && (param.unit === 'days' || param.unit === 'years' || param.unit === 'bps')) return `${listText(values.map(String))} ${param.unit}`
  return listText(values.map((v) => options?.[String(v)] ?? formatValue(param, v)))
}

export function reviewRows(args: Readonly<{
  draft: SearchDraft
  /** Where a new test starts (`composer-steps.ts` `startOf`). */
  start: CapabilityStart
  capabilities: Capabilities
  job: CapabilityJob | null
  settings: SettingsCatalogue | null
  /** The quote says that the months asked for are not kept apart. */
  notKept?: boolean
}>): readonly ReviewRow[] {
  const { draft, start, capabilities, job, settings, notKept = false } = args
  const { values, sentence } = draft
  const reused = draft.reuseTestId !== null
  const served = new Map<string, Readonly<{ setting: CapabilitySetting; step: ComposerStep }>>()
  for (const step of COMPOSER_STEPS) for (const setting of editorSettings(sectionOf(capabilities, step))) {
    const binding = bindingOf(setting)
    if (binding.kind !== 'other' && binding.param !== null) served.set(binding.param, { setting, step })
  }
  const stepLabel = (step: ComposerStep, fallback: string) => sectionOf(capabilities, step)?.label ?? fallback
  /** Costs and the trading moment are drawn on Review itself. */
  const stepOf = (id: string, step: ComposerStep): ComposerStep => (id === 'cost' || id === 'slip' || id === 'exec' ? 'review' : step)

  /** Where a setting stands: the values' own, else its served default. A choice the sentence repeats is in the values too. */
  const standing = (id: string, from: SearchDraft['values']) => {
    const entry = served.get(id)
    return from[id] ?? (entry ? shownValues(entry.setting, from) : [])
  }

  function row(id: string): ReviewRow | null {
    const entry = served.get(id)
    const param = (entry ? paramFromSetting(entry.setting) : null) ?? PARAMS.find((p) => p.id === id) ?? null
    const words = BOARD_WORDS[id]
    const shown = standing(id, values)
    if (shown.length === 0) return null
    const flattering = FLATTERING[id]
    return {
      id,
      label: words?.label ?? param?.label ?? id,
      text: valuesText(param, shown, words?.options),
      step: entry ? stepOf(id, entry.step) : null,
      ...(flattering && shown.includes(flattering.value) ? { note: flattering.note } : {}),
    }
  }

  const bench = benchmarkBlock(job)
  const core: (ReviewRow | null)[] = [
    { id: 'job', label: stepLabel('job', 'Job'), text: job?.name ?? 'Not chosen', step: 'job' },
    row('horizon'),
    bench
      ? {
          id: 'bench',
          label: bench.words.label ?? 'Benchmark',
          text: sentence.benchmark === 'ticker' ? draft.benchmarkSymbol ?? 'Not chosen' : bench.words.options?.[sentence.benchmark] ?? row('bench')?.text ?? sentence.benchmark,
          step: 'target',
        }
      : null,
    { id: 'families', label: stepLabel('features', 'Features'), text: reused ? EARLIER : listText(draft.families) || 'Not chosen', step: reused ? null : 'features' },
    reused ? { id: 'model', label: stepLabel('model', 'Model'), text: EARLIER, step: null } : row('model'),
    row('conf'),
  ]

  /** Said beside the horizon, as a question and its answer: no day, gain or loss of the question sells a stock. */
  const horizon = row('horizon')
  if (horizon) {
    const days = horizon.text.replace(' and ', ' or ')
    core.splice(2, 0, sentence.does === 'barrier' ? { id: 'held', label: 'Sells at gain or loss', text: `No, nor after ${days}`, step: null } : { id: 'held', label: `Sells after ${days}`, text: 'No', step: null })
  }

  const choices = constraintChoices(values, draft.rigor, countCombinations(values))
  // A new test of the same question: what it does not have at all (how many to hold, without "the best few") is a change at any value.
  const fresh: SearchDraft['values'] = { ...start.values, label: values.label ?? [sentence.does], bench: values.bench ?? [sentence.benchmark] }
  const freshChoices = constraintChoices(fresh, start.rigor, countCombinations(fresh))
  const named = new Set(['label', 'horizon', 'model', 'conf', ...(bench ? ['bench'] : [])])
  const barrier = sentence.does === 'barrier'
  const changed: (ReviewRow | null)[] = []
  // In the steps' order, then anything the draft carries that no step draws.
  for (const id of [...served.keys(), ...Object.keys(values).filter((key) => !served.has(key))]) {
    if (named.has(id) || ((id === 'gain' || id === 'loss') && !barrier)) continue
    const entry = served.get(id)
    if (entry && !settingApplies(entry.setting, choices)) continue
    const added = entry !== undefined && !settingApplies(entry.setting, freshChoices)
    const found = row(id)
    if (found && (barrier && (id === 'gain' || id === 'loss') || found.note || added || !sameValues(standing(id, values), standing(id, start.values)))) changed.push(found)
  }
  if (draft.holdout) changed.push({ id: 'holdout', label: 'Months kept apart', text: notKept ? 'None: the history is too short' : `${draft.holdout.months} months`, step: 'model' })
  if (draft.rigor !== start.rigor) changed.push({ id: 'rigor', label: 'Check depth', text: RIGOR_WORDS[draft.rigor].label, step: 'review' })
  const checks = (['scout', 'decay', 'robust', 'lookahead'] as const).filter((key) => draft.diagnostics[key] !== start.diagnostics[key])
  if (checks.length > 0) changed.push({ id: 'diagnostics', label: 'Extra checks', text: listText(checks.map((key) => `${CHECK_NAME[key]} ${draft.diagnostics[key] ? 'on' : 'off'}`)), step: null })

  // The sentence names a benchmark only for a job that is asked against one, and never a picked ticker's symbol;
  // a reused model's sentence names neither the model nor how sure it buys.
  const said = new Set(['job', 'horizon', ...(doesNeedsBenchmark(sentence.does) && sentence.benchmark !== 'ticker' ? ['bench'] : []), ...(reused ? [] : ['model', 'conf'])])
  const asked = core.map((r) => (r && said.has(r.id) ? { ...r, said: true as const } : r))
  const rows = [...asked, ...changed, ...modelRows(draft, start, settings)].filter((r): r is ReviewRow => r !== null)
  return [...rows.filter((r) => r.note), ...rows.filter((r) => !r.note)]
}

const CHECK_NAME = { scout: 'Scouting', decay: 'Fading', robust: 'Robustness', lookahead: 'Look-ahead' } as const

/** The model's own settings: another preset than a new test's, each value changed from it, and the search. */
function modelRows(draft: SearchDraft, start: CapabilityStart, settings: SettingsCatalogue | null): ReviewRow[] {
  const rows: ReviewRow[] = []
  /** "Boosting · Depth" and its setting, or the key as written when the catalogue was not read. */
  const named = (key: string) => {
    const [model, id] = key.split('.')
    const spec = settings ? modelSpec(settings, model) : null
    const setting = spec?.settings.find((s) => s.id === id) ?? null
    return { setting, label: spec && setting ? `${spec.label} · ${setting.label}` : key }
  }
  const hyper = draft.hyper ?? null
  const preset = start.hyper?.preset ?? settings?.defaultPreset ?? null
  if (hyper && hyper.preset !== preset) rows.push({ id: 'preset', label: 'Model preset', text: (settings && presetSpec(settings, hyper.preset)?.label) ?? hyper.preset, step: 'model' })
  if (!hyper && settings && draft.reuseTestId === null) rows.push({ id: 'preset', label: 'Model preset', text: 'Library defaults', step: 'model' })
  for (const [key, list] of Object.entries(hyper?.values ?? {})) {
    const { setting, label } = named(key)
    rows.push({ id: `hyper:${key}`, label, text: listText(list.map((v) => (setting ? formatSetting(setting, v) : String(v)))), step: 'model' })
  }
  const search = draftSearch(draft)
  if (search) {
    rows.push({ id: 'search', label: 'Search settings', text: `${search.budget} tries`, step: 'model' })
    for (const [key, range] of Object.entries(search.space)) rows.push({ id: `search:${key}`, label: `Search · ${named(key).label}`, text: 'options' in range ? listText(range.options) : rangeText(range), step: 'model' })
  }
  return rows
}
