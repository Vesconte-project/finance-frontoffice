import type { Metadata } from 'next'
import Link from 'next/link'
import Composer, { type ComposerOrigin } from '@/components/model-lab/Composer'
import LinkArrival from '@/components/model-lab/LinkArrival'
import Problem from '@/components/model-lab/Problem'
import FocusOnArrival from '@/components/model-lab/results/FocusOnArrival'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import StatePrompt from '@/components/ui/StatePrompt'
import { PricesTo } from '@/components/model-lab/composer/BoardParts'
import { ResolvedDatasetProvider } from '@/components/model-lab/composer/ResolvedDataset'
import { buttonClass } from '@/components/ui/Button'
import { labContext, load } from '@/lib/model-lab/context'
import { ModelLabError, type Draft } from '@/lib/model-lab/contract'
import { OWN_START } from '@/lib/model-lab/draft-link'
import { LONG_STOCK_LIST } from '@/lib/model-lab/fixtures/quote'
import { ideaByKey } from '@/lib/model-lab/ideas'
import { doesOfJob, jobSelectable, startDraft, startOf } from '@/lib/model-lab/composer-steps'
import { DEFAULT_SENTENCE } from '@/lib/model-lab/thesis-sentence'
import { isUuid } from '@/lib/model-lab/validate'
import { labHref } from '@/lib/model-lab/ia'
import { unreadContext, type ThesisContext } from '@/lib/model-lab/theses'
import { openFeatures, surfaceMetadata } from '@/lib/surface-access'

export const dynamic = 'force-dynamic'

type Search = { idea?: string; job?: string; thesis?: string; reuse?: string; edit?: string; step?: string; again?: string; from?: string }

const BACK = { href: labHref.home(), label: 'All theses' } as const

type Mode = 'new' | 'again' | 'edit'
const TITLE: Readonly<Record<Mode, string>> = { new: 'New thesis', again: 'Test again', edit: 'Edit thesis' }

/** What the address asks for, for the tab and the page's heading alike. */
function modeOf({ again, reuse, thesis, edit }: Search): Mode {
  if (reuse !== undefined || (again === undefined && thesis !== undefined)) return edit === '1' ? 'edit' : 'again'
  return again !== undefined ? 'again' : 'new'
}

/** Whether prepared tests are open to the reader. Who may run one is the quota's to say. */
const preparedOpen = async () => (await openFeatures(['model_lab.prepared_tests'])).has('model_lab.prepared_tests')

/** `?from=link`: a test prepared outside this page. Every address that names its own start opens as it always has. */
function fromLink(query: Search, open: boolean): boolean {
  return open && query.from === 'link' && OWN_START.every((name) => query[name] === undefined)
}

const titleOf = (query: Search, open: boolean) => (fromLink(query, open) ? 'Prepared test' : TITLE[modeOf(query)])

export async function generateMetadata({ searchParams }: { searchParams: Promise<Search> }): Promise<Metadata> {
  return surfaceMetadata('/lab/new', { title: titleOf(await searchParams, await preparedOpen()) })
}

/**
 * `/lab/new`: the composer as a stepper (FO-3). The page reads, on the server, the thesis
 * or run it starts from and the capabilities payload every step is drawn from; the form is
 * one client island (`Composer`). Without the payload there is no form: a platform that does
 * not serve it (404) gets an honest page, any other failure the Lab's error prompt.
 */
export default async function NewTestPage({ searchParams }: { searchParams: Promise<Search> }) {
  const query = await searchParams
  const { source, viewer, fixtureState } = await labContext()

  // The board's default job is Beat a benchmark (Composer1); `outperform` is served available.
  let sentence = ideaByKey(query.idea)?.sentence ?? { ...DEFAULT_SENTENCE, does: 'outperform' as const }
  // Fixture review only: a long list of stocks already chosen ("States" → Composer → Long list).
  let assets: readonly string[] = fixtureState?.composer === 'long-list' ? LONG_STOCK_LIST : []
  /** An earlier run's whole draft; without one the draft starts from the platform's own starting point. */
  let again: Draft | null = null
  let origin: ComposerOrigin = { kind: 'blank' }
  let context: ThesisContext | null = null
  /** The thesis this test belongs to; null starts a new one. */
  let landsIn: string | null = null

  let thesisId = query.thesis
  // BE-41 "Test again": every setting of that run, read back from the platform, never guessed.
  if (query.again !== undefined) {
    if (!isUuid(query.again)) return <Problem error={new ModelLabError('not-found')} back={BACK} />
    const read = await load(() => source.runSettings(query.again!))
    if (!read.ok) return <Problem error={read.error} back={BACK} />
    if (read.data.outcome === 'refused') {
      const results = await load(() => source.getTestResults(query.again!))
      const thesisHref = results.ok ? labHref.thesis(results.data.thesisId) : null
      return (
        <PageFrame title={TITLE.again} path={{ steps: [{ label: TITLE.again }] }}>
          <StatePrompt
            id="lab.composer.again.refused"
            actions={(copy) => (
              <>
                {thesisHref ? <Link href={thesisHref} className={buttonClass()}>{copy.primary}</Link> : null}
                <Link href={labHref.newThesis()} className={buttonClass({ variant: thesisHref ? 'secondary' : 'primary' })}>{copy.secondary}</Link>
              </>
            )}
          />
        </PageFrame>
      )
    }
    again = read.data.draft
    sentence = again.sentence
    assets = again.assets
    landsIn = read.data.thesisId
    origin = { kind: 'run', testId: read.data.testId, mode: 'again', thesisTitle: null }
    thesisId = undefined
  }
  if (query.reuse !== undefined) {
    if (!isUuid(query.reuse)) return <Problem error={new ModelLabError('not-found')} back={BACK} />
    const results = await load(() => source.getTestResults(query.reuse!))
    if (!results.ok) return <Problem error={results.error} back={BACK} />
    thesisId = results.data.thesisId
    if (!again) origin = { kind: 'run', testId: query.reuse, mode: 'reuse', thesisTitle: null }
  }

  if (thesisId !== undefined) {
    if (!isUuid(thesisId)) return <Problem error={new ModelLabError('not-found')} back={BACK} />
    const detail = await load(() => source.getThesis(thesisId!))
    if (!detail.ok) return <Problem error={detail.error} back={BACK} />
    const summary = detail.data.summary
    sentence = summary.sentence
    assets = summary.assets
    landsIn = thesisId
    context = detail.data.context ?? null
    origin = origin.kind === 'run' ? { ...origin, thesisTitle: summary.statement } : { kind: 'thesis', thesisTitle: summary.statement }
  } else if (landsIn !== null && origin.kind === 'run') {
    // "Test again" read the run's settings, not its thesis: the run context is one more read, fail-open.
    const id = landsIn
    const detail = await load(() => source.getThesis(id))
    context = detail.ok ? detail.data.context ?? null : unreadContext()
    origin = { ...origin, thesisTitle: detail.ok ? detail.data.summary.statement : null }
  }

  const capabilities = await load(() => source.capabilities())
  if (!capabilities.ok) {
    if (capabilities.error.code === 'not-found') {
      return (
        <StatePrompt
          id="lab.composer.unavailable"
          actions={(copy) => <Link href={labHref.home()} className={buttonClass()}>{copy.primary}</Link>}
        />
      )
    }
    return <Problem error={capabilities.error} back={BACK} />
  }

  // "Start by job" on the home: a new thesis opens on the job asked for, when the payload serves it as one a draft can say.
  if (origin.kind === 'blank' && query.idea === undefined && query.job !== undefined) {
    const asked = capabilities.data.jobs.find((j) => j.id === query.job && jobSelectable(j))
    const does = asked ? doesOfJob(asked) : null
    if (does) sentence = { ...sentence, does }
  }

  // B4.8: read on the server; a missing or unreadable catalogue leaves the model settings out.
  const settings = query.reuse !== undefined ? null : await source.settings().catch(() => null)

  const draftLink = await preparedOpen()
  const asked = { sentence, assets, thesisId: landsIn, reuseTestId: query.reuse ?? null }
  const arriving = fromLink(query, draftLink)
  const start: Draft = again ? { ...again, ...asked } : startDraft(startOf(capabilities.data, draftLink ? capabilities.data.start : null), asked)
  const title = titleOf(query, draftLink)

  return (
    <ResolvedDatasetProvider>
      <PageFrame
        title={title}
        path={{ steps: [{ label: title }] }}
        // Composer boards: "Prices to Nov 11, 2026", the capabilities' research dataset cutoff (finance-backend #207) on every step, the resolution's once the stocks resolve (ENG-827).
        actions={<PricesTo stamp={capabilities.data.dataset} first={arriving ? 'review' : undefined} />}
      >
        {/* A new page to a reader who came from another one: its keys scroll it and its name is read. */}
        {arriving ? <FocusOnArrival target="link" within="[data-page-frame] > header" /> : null}
        {arriving ? (
          <LinkArrival key={source.reader} reader={source.reader} capabilities={capabilities.data} plan={viewer.plan} quota={viewer.quota} settings={settings} />
        ) : (
          <Composer initial={{ start, origin, context }} capabilities={capabilities.data} plan={viewer.plan} quota={viewer.quota} settings={settings} draftLink={draftLink} />
        )}
      </PageFrame>
    </ResolvedDatasetProvider>
  )
}
