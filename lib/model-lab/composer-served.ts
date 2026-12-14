import { servedPayload, type ServedPayload } from './board-elements'
import type { Capabilities } from './capabilities'
import type { ConfidenceRead } from './confidence'
import type { Quote } from './contract'
import type { ThesisContext } from './theses'
import { runContextView } from './thesis-context-view'

/*
 * What the platform serves the New thesis composer, read once from what it sent (ENG-890 U5).
 * `BoardSlot` checks each element's served link (`board-elements.ts`) against this payload and
 * draws "Being built" only when the link is absent. Every name below is read from a served
 * payload; none is assumed.
 *
 * Settings: every setting id of the capabilities. Routes: `settings` (the settings catalogue)
 * and `predictions` (the rules chart's run series). Fields:
 * - `dataset`: the capabilities' research dataset stamp;
 * - `job.facts`, `job.facts:<job>`: the jobs' measure, classes and benchmark role;
 * - `result_blocks`: the report blocks;
 * - `features`, `features.catalogue`, `feature.measures:<column>`;
 * - `model.what_it_does:<model>`, `model.flexibility:<model>`, `quote.per_model`;
 * - `resolved.price_spans`: the stocks' price spans in the latest resolution;
 * - `thesis.context`, `context.tried`, `context.next_run`, `context.last_run`, `context.last_result`;
 * - `holdout`: the sealed final year is offered.
 * (A check's row reads `check:<id>` from the quote's policy in ChecksSection.)
 */

export type ComposerServedInput = Readonly<{
  capabilities: Capabilities
  /** The settings catalogue route answered. */
  settingsRoute: boolean
  /** The selected feature columns the catalogue describes. */
  describedColumns: readonly string[]
  /** The resolution on screen sent `resolved.price_spans`. */
  priceSpans: boolean
  quote: Quote | null
  /** A new thesis: where the run lands is known (run 1), with nothing tried before. */
  newThesis: boolean
  context: ThesisContext | null
  holdout: boolean
  /** The rules chart's read: a platform without the route answers `not-served`. */
  confidence: ConfidenceRead | 'loading' | null
}>

export function composerServed(input: ComposerServedInput): ServedPayload {
  const caps = input.capabilities
  const settings = caps.sections.flatMap((s) => s.settings.map((x) => x.id))
  const routes: string[] = []
  if (input.settingsRoute) routes.push('settings')
  if (!(input.confidence && input.confidence !== 'loading' && input.confidence.state === 'not-served')) routes.push('predictions')
  const fields: string[] = ['features']
  if (caps.dataset.state !== 'not-served') fields.push('dataset')
  const factJobs = caps.jobs.filter((j) => j.facts !== null)
  if (factJobs.length > 0) fields.push('job.facts')
  for (const job of factJobs) fields.push(`job.facts:${job.id}`)
  if (caps.resultBlocks.length > 0) fields.push('result_blocks')
  if (caps.features.catalogue && caps.features.catalogue.length > 0) fields.push('features.catalogue')
  for (const column of input.describedColumns) fields.push(`feature.measures:${column}`)
  const models = caps.sections.flatMap((s) => s.settings).find((s) => s.id === 'model')?.options ?? []
  for (const option of models) {
    if (option.whatItDoes !== undefined) fields.push(`model.what_it_does:${option.id}`)
    if (option.flexibility !== undefined) fields.push(`model.flexibility:${option.id}`)
  }
  // No quote yet is a served answer ("Not calculated"); only a quote without per_model owes it.
  if (!input.quote || input.quote.perModel !== undefined) fields.push('quote.per_model')
  if (input.priceSpans) fields.push('resolved.price_spans')
  if (input.newThesis) fields.push('thesis.context')
  else if (input.context) {
    const view = runContextView(input.context)
    fields.push('thesis.context')
    if (view.tried.kind !== 'being-built') fields.push('context.tried')
    if (view.nextRun.kind !== 'being-built') fields.push('context.next_run')
    if (view.lastRun.kind !== 'being-built') fields.push('context.last_run')
    if (view.lastResult.kind !== 'being-built') fields.push('context.last_result')
  }
  if (input.holdout) fields.push('holdout')
  return servedPayload({ settings, routes, fields })
}
