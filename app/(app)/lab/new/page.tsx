import type { Metadata } from 'next'
import Link from 'next/link'
import Composer, { type ComposerInitial } from '@/components/model-lab/Composer'
import Problem from '@/components/model-lab/Problem'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import StatePrompt from '@/components/ui/StatePrompt'
import { PricesTo } from '@/components/model-lab/composer/BoardParts'
import { ResolvedDatasetProvider } from '@/components/model-lab/composer/ResolvedDataset'
import { buttonClass } from '@/components/ui/Button'
import { labContext, load } from '@/lib/model-lab/context'
import { ModelLabError } from '@/lib/model-lab/contract'
import { LONG_STOCK_LIST } from '@/lib/model-lab/fixtures/quote'
import { ideaByKey } from '@/lib/model-lab/ideas'
import { doesOfJob, jobSelectable } from '@/lib/model-lab/composer-steps'
import { DEFAULT_SENTENCE } from '@/lib/model-lab/thesis-sentence'
import { isUuid } from '@/lib/model-lab/validate'
import { labHref } from '@/lib/model-lab/ia'
import { unreadContext } from '@/lib/model-lab/theses'
import { surfaceMetadata } from '@/lib/surface-access'

export const dynamic = 'force-dynamic'

type Search = { idea?: string; job?: string; thesis?: string; reuse?: string; edit?: string; step?: string; again?: string }

const BACK = { href: labHref.home(), label: 'All theses' } as const

const TITLE: Readonly<Record<ComposerInitial['mode'], string>> = { new: 'New thesis', again: 'Test again', edit: 'Edit thesis' }

/** The tab says what the page's heading says, read from the address alone: the same choice of mode as below. */
export async function generateMetadata({ searchParams }: { searchParams: Promise<Search> }): Promise<Metadata> {
  const { again, reuse, thesis, edit } = await searchParams
  const fromThesis = reuse !== undefined || (again === undefined && thesis !== undefined)
  const mode = fromThesis ? (edit === '1' ? 'edit' : 'again') : again !== undefined ? 'again' : 'new'
  return surfaceMetadata('/lab/new', { title: TITLE[mode] })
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

  let initial: ComposerInitial = {
    // The board's default job is Beat a benchmark (Composer1); `outperform` is served available.
    sentence: ideaByKey(query.idea)?.sentence ?? { ...DEFAULT_SENTENCE, does: 'outperform' },
    // Fixture review only: a long list of stocks already chosen ("States" → Composer → Long list).
    assets: fixtureState?.composer === 'long-list' ? LONG_STOCK_LIST : [],
    thesisId: null,
    reuse: null,
    mode: 'new',
  }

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
    const { draft } = read.data
    initial = { ...initial, sentence: draft.sentence, assets: draft.assets, thesisId: read.data.thesisId, mode: 'again', settings: draft, againOf: read.data.testId }
    thesisId = undefined
  }
  if (query.reuse !== undefined) {
    if (!isUuid(query.reuse)) return <Problem error={new ModelLabError('not-found')} back={BACK} />
    const results = await load(() => source.getTestResults(query.reuse!))
    if (!results.ok) return <Problem error={results.error} back={BACK} />
    thesisId = results.data.thesisId
    initial = { ...initial, reuse: { testId: query.reuse } }
  }

  if (thesisId !== undefined) {
    if (!isUuid(thesisId)) return <Problem error={new ModelLabError('not-found')} back={BACK} />
    const detail = await load(() => source.getThesis(thesisId!))
    if (!detail.ok) return <Problem error={detail.error} back={BACK} />
    const { sentence, assets } = detail.data.summary
    initial = { ...initial, sentence, assets, thesisId, mode: query.edit === '1' ? 'edit' : 'again', context: detail.data.context ?? null, thesisTitle: detail.data.summary.statement }
  } else if (initial.thesisId !== null) {
    // "Test again" read the run's settings, not its thesis: the run context is one more read, fail-open.
    const id = initial.thesisId
    const detail = await load(() => source.getThesis(id))
    initial = { ...initial, context: detail.ok ? detail.data.context ?? null : unreadContext(), thesisTitle: detail.ok ? detail.data.summary.statement : null }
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
  if (initial.mode === 'new' && initial.thesisId === null && query.idea === undefined && query.job !== undefined) {
    const asked = capabilities.data.jobs.find((j) => j.id === query.job && jobSelectable(j))
    const does = asked ? doesOfJob(asked) : null
    if (does) initial = { ...initial, sentence: { ...initial.sentence, does } }
  }

  // B4.8: read on the server; a missing or unreadable catalogue leaves the model settings out.
  const settings = initial.reuse ? null : await source.settings().catch(() => null)

  return (
    <ResolvedDatasetProvider>
      <PageFrame
        title={TITLE[initial.mode]}
        path={{ steps: [{ label: TITLE[initial.mode] }] }}
        // Composer boards: "Prices to Nov 11, 2026", the capabilities' research dataset cutoff (finance-backend #207) on every step, the resolution's once the stocks resolve (ENG-827).
        actions={<PricesTo stamp={capabilities.data.dataset} />}
      >
        <Composer initial={initial} capabilities={capabilities.data} plan={viewer.plan} quota={viewer.quota} settings={settings} />
      </PageFrame>
    </ResolvedDatasetProvider>
  )
}
