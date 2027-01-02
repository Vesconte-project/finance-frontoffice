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
import { composerStart } from '@/lib/model-lab/composer-start'
import { labContext, load } from '@/lib/model-lab/context'
import type { Draft } from '@/lib/model-lab/contract'
import { OWN_START } from '@/lib/model-lab/draft-link'
import { LONG_STOCK_LIST } from '@/lib/model-lab/fixtures/quote'
import { ideaByKey } from '@/lib/model-lab/ideas'
import { doesOfJob, jobSelectable, startDraft, startOf } from '@/lib/model-lab/composer-steps'
import { DEFAULT_SENTENCE } from '@/lib/model-lab/thesis-sentence'
import { labHref } from '@/lib/model-lab/ia'
import type { ThesisContext } from '@/lib/model-lab/theses'
import { openFeatures, surfaceMetadata } from '@/lib/surface-access'

export const dynamic = 'force-dynamic'

type Search = { idea?: string; job?: string; thesis?: string; reuse?: string; edit?: string; step?: string; again?: string; from?: string }

const BACK = { href: labHref.home(), label: 'All theses' } as const

type Mode = 'new' | 'again' | 'edit'
const TITLE: Readonly<Record<Mode, string>> = { new: 'New thesis', again: 'Test again', edit: 'Edit thesis' }

/** What the address asks for, for the tab and the page's heading alike. */
function modeOf({ again, reuse, thesis, edit }: Search): Mode {
  if (again === undefined && reuse === undefined && thesis === undefined) return 'new'
  return edit === '1' ? 'edit' : 'again'
}

/** Whether prepared tests are open to the reader. Who may run one is the quota's to say. */
const preparedOpen = async () => (await openFeatures(['model_lab.prepared_tests'])).has('model_lab.prepared_tests')

/** `?from=link`: a test prepared outside this page. Every address that names its own start opens as it always has. */
function fromLink(query: Search, open: boolean): boolean {
  return open && query.from === 'link' && OWN_START.every((name) => query[name] === undefined)
}

const titleOf = (query: Search, open: boolean) => (fromLink(query, open) ? 'Prepared test' : TITLE[modeOf(query)])

export async function generateMetadata({ searchParams }: { searchParams: Promise<Search> }): Promise<Metadata> {
  return surfaceMetadata('/lab/new/money', { title: titleOf(await searchParams, await preparedOpen()) })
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

  const read = await load(() => composerStart(source, query))
  if (!read.ok) return <Problem error={read.error} back={BACK} />
  const found = read.data
  if (found?.kind === 'signal-test') {
    const title = TITLE[modeOf(query)]
    return (
      <PageFrame title={title} path={{ steps: [{ label: title }] }}>
        <StatePrompt
          id="lab.composer.signal-test"
          actions={(copy) => (
            <>
              <Link href={labHref.thesis(found.thesisId)} className={buttonClass()}>{copy.primary}</Link>
              <Link href={labHref.newThesis()} className={buttonClass({ variant: 'secondary' })}>{copy.secondary}</Link>
            </>
          )}
        />
      </PageFrame>
    )
  }
  if (found) {
    again = found.settings
    sentence = found.sentence
    assets = found.assets
    landsIn = found.thesisId
    context = found.context
    origin = { kind: 'thesis', testId: found.settings ? found.testId : null, thesisTitle: found.title }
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
        {found?.defaults ? (
          <div className="mb-6" data-composer-defaults={found.defaults}>
            <StatePrompt
              compact
              id={found.defaults === 'no-run' ? 'lab.composer.defaults.no-run' : 'lab.composer.defaults.unread'}
              actions={(copy) => (
                <Link href={found.defaults === 'unread' && found.testId ? labHref.run(found.testId) : labHref.thesis(found.thesisId)} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{copy.primary}</Link>
              )}
            />
          </div>
        ) : null}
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
