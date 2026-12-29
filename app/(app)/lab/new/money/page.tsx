import type { Metadata } from 'next'
import Link from 'next/link'
import Composer, { type ComposerInitial } from '@/components/model-lab/Composer'
import Problem from '@/components/model-lab/Problem'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import StatePrompt from '@/components/ui/StatePrompt'
import { PricesTo } from '@/components/model-lab/composer/BoardParts'
import { ResolvedDatasetProvider } from '@/components/model-lab/composer/ResolvedDataset'
import { buttonClass } from '@/components/ui/Button'
import { composerStart } from '@/lib/model-lab/composer-start'
import { labContext, load } from '@/lib/model-lab/context'
import { LONG_STOCK_LIST } from '@/lib/model-lab/fixtures/quote'
import { ideaByKey } from '@/lib/model-lab/ideas'
import { doesOfJob, jobSelectable } from '@/lib/model-lab/composer-steps'
import { DEFAULT_SENTENCE } from '@/lib/model-lab/thesis-sentence'
import { labHref } from '@/lib/model-lab/ia'
import { surfaceMetadata } from '@/lib/surface-access'

export const dynamic = 'force-dynamic'

type Search = { idea?: string; job?: string; thesis?: string; reuse?: string; edit?: string; step?: string; again?: string }

const BACK = { href: labHref.home(), label: 'All theses' } as const

const TITLE: Readonly<Record<ComposerInitial['mode'], string>> = { new: 'New thesis', again: 'Test again', edit: 'Edit thesis' }

/** What the address asks for: a new thesis, or another run of one that exists. */
function modeOf({ again, reuse, thesis, edit }: Search): ComposerInitial['mode'] {
  if (again === undefined && reuse === undefined && thesis === undefined) return 'new'
  return edit === '1' ? 'edit' : 'again'
}

/** The tab says what the page's heading says, read from the address alone. */
export async function generateMetadata({ searchParams }: { searchParams: Promise<Search> }): Promise<Metadata> {
  return surfaceMetadata('/lab/new/money', { title: TITLE[modeOf(await searchParams)] })
}

/**
 * `/lab/new/money`: the composer as a stepper (FO-3). The page reads, on the server, the run it starts
 * from with every setting of it (`composerStart`), and the capabilities payload every step is
 * drawn from; the form is one client island (`Composer`). There is no form for a signal test, which has no
 * strategy. Without the payload there is no form either: a platform that does not serve it (404) gets an honest
 * page, any other failure the Lab's error prompt.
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

  const start = await load(() => composerStart(source, query))
  if (!start.ok) return <Problem error={start.error} back={BACK} />
  if (start.data?.kind === 'signal-test') {
    const { thesisId } = start.data
    const title = TITLE[modeOf(query)]
    return (
      <PageFrame title={title} path={{ steps: [{ label: title }] }}>
        <StatePrompt
          id="lab.composer.signal-test"
          actions={(copy) => (
            <>
              <Link href={labHref.thesis(thesisId)} className={buttonClass()}>{copy.primary}</Link>
              <Link href={labHref.newThesis()} className={buttonClass({ variant: 'secondary' })}>{copy.secondary}</Link>
            </>
          )}
        />
      </PageFrame>
    )
  }
  if (start.data) {
    const { thesisId, sentence, assets, settings, testId, context, title } = start.data
    initial = {
      sentence, assets, thesisId, context, settings,
      reuse: query.reuse !== undefined ? { testId: query.reuse } : null,
      mode: modeOf(query),
      againOf: testId,
      thesisTitle: title,
    }
  }
  const defaults = start.data?.defaults ?? null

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
        {defaults ? (
          <div className="mb-6" data-composer-defaults={defaults}>
            <StatePrompt
              compact
              id={defaults === 'no-run' ? 'lab.composer.defaults.no-run' : 'lab.composer.defaults.unread'}
              actions={(copy) => (
                <Link href={defaults === 'unread' && initial.againOf ? labHref.run(initial.againOf) : labHref.thesis(initial.thesisId!)} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{copy.primary}</Link>
              )}
            />
          </div>
        ) : null}
        <Composer initial={initial} capabilities={capabilities.data} plan={viewer.plan} quota={viewer.quota} settings={settings} />
      </PageFrame>
    </ResolvedDatasetProvider>
  )
}
