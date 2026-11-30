import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import PromptPanel from '@/components/ui/PromptPanel'
import { buttonClass } from '@/components/ui/Button'
import {
  PROMPT_STATUSES,
  PROMPT_SURFACES,
  STATE_COPY,
  stateCopy,
  type PromptStatus,
  type PromptSurface,
  type ResolvedStateCopy,
  type StateId,
} from '@/lib/state-copy'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'
import DialogPreview from './DialogPreview'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'States',
  robots: { index: false, follow: false },
}

const SAMPLE = { ticker: 'AAPL', count: 120, list: 'Long-term' }

/** Where each inline state sits: the block it replaces. */
const BLOCK: Record<PromptStatus, string> = {
  invite: 'Map',
  locked: 'Ranking',
  error: 'Research',
  empty: 'Panels',
}

function entryFor(surface: PromptSurface, status: PromptStatus): StateId {
  const id = (Object.keys(STATE_COPY) as StateId[]).find(
    (key) => STATE_COPY[key].surface === surface && STATE_COPY[key].status === status,
  )
  if (!id) throw new Error(`No catalog entry for ${surface}/${status}`)
  return id
}

function Actions({ copy, size }: { copy: ResolvedStateCopy; size: 'sm' | 'md' }) {
  return (
    <>
      <button type="button" className={buttonClass({ variant: 'primary', size })}>{copy.primary}</button>
      {copy.secondary ? (
        <button type="button" className={buttonClass({ variant: 'ghost', size })}>{copy.secondary}</button>
      ) : null}
    </>
  )
}

function Panel({ copy, surface }: { copy: ResolvedStateCopy; surface: 'page' | 'inline' }) {
  return (
    <PromptPanel
      surface={surface}
      status={copy.status}
      statusLabel={copy.statusLabel}
      title={copy.title}
      description={copy.description}
      section={copy.section}
      note={copy.note}
      reference={copy.status === 'error' && surface === 'page' ? '4f1c9a07' : undefined}
      actions={<Actions copy={copy} size={surface === 'inline' ? 'sm' : 'md'} />}
    />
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
              {PROMPT_STATUSES.map((status) => (
                <td key={status}>
                  <Link href={`/qa/states?surface=${surface}&status=${status}`}>{entryFor(surface, status)}</Link>
                </td>
              ))}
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
  const surface = PROMPT_SURFACES.find((value) => value === params.surface)
  const status = PROMPT_STATUSES.find((value) => value === params.status)
  if (!surface || !status) return <Index />

  const copy = stateCopy(entryFor(surface, status), SAMPLE)

  if (surface === 'page') return <Panel copy={copy} surface="page" />

  if (surface === 'inline') {
    return (
      <div className="container-md" data-state-gallery-block="">
        <h2 className="text-section-title">{BLOCK[status]}</h2>
        <div className="mt-4">
          <Panel copy={copy} surface="inline" />
        </div>
      </div>
    )
  }

  return (
    <div className="container-md">
      <h1 className="text-section-title">{SAMPLE.ticker}</h1>
      <div className="mt-4">
        <DialogPreview copy={copy} ticker={SAMPLE.ticker} />
      </div>
    </div>
  )
}
