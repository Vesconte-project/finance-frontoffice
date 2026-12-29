import { ModelLabError, type Draft } from './contract'
import { isSignalTest } from './jobs'
import type { ModelLabSource } from './source'
import { unreadContext, type ThesisContext } from './theses'
import type { ThesisSentence } from './thesis-sentence'
import { isUuid } from './validate'

/*
 * What the composer opens on for a thesis that exists. Every way in that starts from a run (Test
 * again, Change run, Edit thesis) reads that run's own draft, the permanent record the platform
 * keeps (`run-settings.ts`), so a new run changes only what the reader changes. The page never
 * fills a setting it did not read: it says so (`defaults`) when the default settings are shown.
 *
 * The composer writes strategies. A signal test has none, and the sentence of a thesis it started
 * holds none of a strategy's words, so there is no form for it (`SignalStart`).
 */

/** Why the default settings are shown: the thesis has no run, or its run's settings cannot be read. */
export type DefaultsReason = 'no-run' | 'unread'

export type FormStart = Readonly<{
  kind: 'form'
  thesisId: string
  sentence: ThesisSentence
  assets: readonly string[]
  context: ThesisContext | null
  /** The thesis's statement; null when only the run could be read. */
  title: string | null
  /** The run the settings come from: the one asked for, else the thesis's newest strategy run. */
  testId: string | null
  /** That run's whole draft, or null with the reason in `defaults`. */
  settings: Draft | null
  defaults: DefaultsReason | null
}>

/** The run asked for is a signal test, or its thesis has only signal tests. */
export type SignalStart = Readonly<{ kind: 'signal-test'; thesisId: string }>

export type ComposerStart = FormStart | SignalStart

/** The address's ids: a thesis, a run of it (`again`), or a run whose trained model is reused. */
export type StartQuery = Readonly<{ thesis?: string; again?: string; reuse?: string }>

type Reads = Pick<ModelLabSource, 'getThesis' | 'getTestResults' | 'runSettings'>

/** Null for an address that names no thesis and no run: a new thesis. Throws when neither can be read. */
export async function composerStart(source: Reads, query: StartQuery): Promise<ComposerStart | null> {
  const asked = query.again ?? query.reuse
  if (asked === undefined && query.thesis === undefined) return null
  for (const id of [asked, query.thesis]) if (id !== undefined && !isUuid(id)) throw new ModelLabError('not-found')

  // A run that cannot be read is no failure of the page: its thesis still opens, on the default settings.
  const read = async (testId: string) => {
    const run = await source.runSettings(testId).catch(() => null)
    return run?.outcome === 'ready' ? run : null
  }
  const named = asked === undefined ? null : await read(asked)
  const thesisId = named?.thesisId ?? query.thesis ?? (await source.getTestResults(asked!)).thesisId
  const detail = await source.getThesis(thesisId).catch((error: unknown) => {
    if (named) return null
    throw error
  })
  const asksSignal = detail?.tests.some((test) => test.id === asked && isSignalTest(test)) ?? false
  if (!named && (asksSignal || isSignalTest(detail!.summary))) return { kind: 'signal-test', thesisId }
  // A signal test that joined a strategy's thesis has no settings for it: the newest run is the newest strategy run.
  const testId = asked ?? detail?.tests.find((test) => !isSignalTest(test))?.id ?? null
  const run = named ?? (asked === undefined && testId !== null ? await read(testId) : null)
  // The run's sentence and stocks go with its settings: never one run's settings under another's sentence.
  const { sentence, assets } = run?.draft ?? detail!.summary
  return {
    kind: 'form',
    thesisId,
    sentence,
    assets,
    context: detail ? detail.context ?? null : unreadContext(),
    title: detail?.summary.statement ?? null,
    testId,
    settings: run?.draft ?? null,
    defaults: run ? null : testId === null ? 'no-run' : 'unread',
  }
}
