import Composer, { type ComposerInitial } from '@/components/model-lab/Composer'
import Problem from '@/components/model-lab/Problem'
import { labContext, load } from '@/lib/model-lab/context'
import { ModelLabError } from '@/lib/model-lab/contract'
import { LONG_STOCK_LIST } from '@/lib/model-lab/fixtures/quote'
import { ideaByKey } from '@/lib/model-lab/ideas'
import { DEFAULT_SENTENCE } from '@/lib/model-lab/thesis-sentence'
import { isUuid } from '@/lib/model-lab/validate'
import { labHref } from '@/lib/model-lab/ia'

export const dynamic = 'force-dynamic'

type Search = { idea?: string; thesis?: string; reuse?: string; edit?: string }

const BACK = { href: labHref.home(), label: 'All theses' } as const

export default async function NewTestPage({ searchParams }: { searchParams: Promise<Search> }) {
  const query = await searchParams
  const { source, depth, viewer, fixtureState } = await labContext()

  let initial: ComposerInitial = {
    sentence: ideaByKey(query.idea)?.sentence ?? DEFAULT_SENTENCE,
    // Fixture review only: a long list of stocks already chosen ("States" → Composer → Long list).
    assets: fixtureState?.composer === 'long-list' ? LONG_STOCK_LIST : [],
    thesisId: null,
    reuse: null,
    mode: 'new',
  }

  let thesisId = query.thesis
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
    initial = { ...initial, sentence, assets, thesisId, mode: query.edit === '1' ? 'edit' : 'again' }
  }

  // B4.8: read on the server; a missing or unreadable catalogue leaves the model settings out.
  const settings = initial.reuse ? null : await source.settings().catch(() => null)

  return <Composer initial={initial} depth={depth} isAdmin={viewer.role === 'admin'} plan={viewer.plan} quota={viewer.quota} settings={settings} />
}
