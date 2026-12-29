import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import PromptPanel from '@/components/ui/PromptPanel'
import RankingPreview from '@/components/picks/RankingPreview'
import { promptMeasures } from '@/components/picks/ranking/measure-icons'
import RunPreview from '@/components/model-lab/composer/RunPreview'
import { buttonClass } from '@/components/ui/Button'
import {
  PROMPT_STATUSES,
  PROMPT_SURFACES,
  STATE_COPY,
  stateCopy,
  type PromptStatus,
  type PromptSurface,
  type ResolvedAnyStateCopy,
  type StateId,
} from '@/lib/state-copy'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'
import DialogPreview from './DialogPreview'
import styles from './StateSheet.module.css'
import MissingValue from '@/components/ui/MissingValue'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'States',
  robots: { index: false, follow: false },
}

const SAMPLE = { ticker: 'AAPL', count: 120, list: 'Long term', sector: 'Health Care', name: 'RSI', wait: 'in about 3 hours', day: 'Jan 1, 2020' }

/** Where each inline state sits: the block it replaces. */
const BLOCK: Record<PromptStatus, string> = {
  invite: 'Map',
  locked: 'Ranking',
  error: 'Research',
  empty: 'Panels',
  warning: 'Run',
}

/** The first entry of a surface and status; none for a pair no state uses (a whole route locked). */
function entryFor(surface: PromptSurface, status: PromptStatus): StateId | undefined {
  return (Object.keys(STATE_COPY) as StateId[]).find(
    (key) => STATE_COPY[key].surface === surface && STATE_COPY[key].status === status,
  )
}

function Actions({ copy, size }: { copy: ResolvedAnyStateCopy; size: 'sm' | 'md' }) {
  return (
    <>
      {copy.primary ? <button type="button" className={buttonClass({ variant: 'primary', size })}>{copy.primary}</button> : null}
      {copy.secondary ? (
        <button type="button" className={buttonClass({ variant: 'ghost', size })}>{copy.secondary}</button>
      ) : null}
    </>
  )
}

function Panel({ copy, surface, ticker }: { copy: ResolvedAnyStateCopy; surface: PromptSurface; ticker?: string }) {
  return (
    <PromptPanel
      surface={surface}
      status={copy.status}
      statusLabel={copy.statusLabel}
      title={copy.title}
      description={copy.description}
      short={copy.short}
      section={copy.section}
      ticker={ticker}
      note={copy.note}
      reference={copy.status === 'error' && surface === 'page' ? '4f1c9a07' : undefined}
      // An overlay locks a ranking or, on Free, the composer's run block; the gallery draws the same made-up picture.
      preview={surface === 'overlay' ? copy.id === 'lab.composer.pro' ? <RunPreview /> : <RankingPreview seed={SAMPLE.list} /> : undefined}
      // A ranking's lock names what the list weighs and what is free this week.
      measures={copy.offer ? promptMeasures('longTerm') : undefined}
      offer={copy.offer ? { ...copy.offer, href: '/picks/weekly' } : undefined}
      actions={<Actions copy={copy} size={surface === 'inline' || surface === 'overlay' ? 'sm' : 'md'} />}
    />
  )
}

/** Every catalog entry at once, grouped by surface; a dialog is drawn in its frame, not opened. */
function Sheet() {
  const ids = Object.keys(STATE_COPY) as StateId[]
  return (
    <div className={`container-md ${styles.sheet}`} data-state-sheet="">
      <h1 className="text-section-title">States</h1>
      {PROMPT_SURFACES.map((surface) => (
        <section key={surface} className={styles.group} data-sheet-surface={surface}>
          <h2 className={styles.groupTitle}>{surface}</h2>
          <div className={styles.grid} data-surface={surface}>
            {ids.filter((id) => STATE_COPY[id].surface === surface).map((id) => {
              const copy = stateCopy(id, SAMPLE)
              return (
                <div key={id} className={styles.cell}>
                  <p className={styles.id}>{id}</p>
                  {surface === 'dialog' ? (
                    <div className={styles.dialogFrame}>
                      <Panel copy={copy} surface="dialog" ticker={copy.section ? undefined : SAMPLE.ticker} />
                    </div>
                  ) : (
                    <Panel copy={copy} surface={surface} />
                  )}
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}

function Index() {
  return (
    <div className="container-md">
      <h1 className="text-section-title">States</h1>
      <table className="data-table mt-6 w-full">
        <thead>
          <tr>
            <th scope="col">Surface</th>
            {PROMPT_STATUSES.map((status) => <th key={status} scope="col">{status}</th>)}
          </tr>
        </thead>
        <tbody>
          {PROMPT_SURFACES.map((surface) => (
            <tr key={surface}>
              <th scope="row">{surface}</th>
              {PROMPT_STATUSES.map((status) => {
                const id = entryFor(surface, status)
                return <td key={status}>{id ? <Link href={`/qa/states?id=${id}`}>{id}</Link> : <MissingValue reason="No entry" variant="label" />}</td>
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default async function StateGalleryPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  if (!stateGalleryEnabled()) notFound()
  const params = await searchParams
  if (params.sheet === '1') return <Sheet />
  // `?id=` draws one catalog entry on its own surface; `?surface=&status=` the first of that pair.
  const named = (Object.keys(STATE_COPY) as StateId[]).find((key) => key === params.id)
  const surface = named ? STATE_COPY[named].surface : PROMPT_SURFACES.find((value) => value === params.surface)
  const status = named ? STATE_COPY[named].status : PROMPT_STATUSES.find((value) => value === params.status)
  if (!surface || !status) return <Index />

  const id = named ?? entryFor(surface, status)
  if (!id) return <Index />
  const copy = stateCopy(id, SAMPLE)

  if (surface === 'page') return <Panel copy={copy} surface="page" />

  if (surface === 'inline' || surface === 'overlay') {
    return (
      <div className="container-md" data-state-gallery-block="">
        <h2 className="text-section-title">{BLOCK[status]}</h2>
        <div className="mt-4">
          <Panel copy={copy} surface={surface} />
        </div>
      </div>
    )
  }

  return (
    <div className="container-md">
      <h1 className="text-section-title">{SAMPLE.ticker}</h1>
      <div className="mt-4">
        <DialogPreview copy={copy} ticker={copy.section ? undefined : SAMPLE.ticker} />
      </div>
    </div>
  )
}
