import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import Problem from '@/components/model-lab/Problem'
import { ExpiredResults, ResultsNotShown } from '@/components/model-lab/ResultStates'
import SetResults from '@/components/model-lab/SetResults'
import { labContext, load } from '@/lib/model-lab/context'
import { ModelLabError } from '@/lib/model-lab/contract'
import { isUuid } from '@/lib/model-lab/validate'

export const dynamic = 'force-dynamic'

export default async function TestResultsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const back = { href: '/models', label: 'All theses' }
  if (!isUuid(id)) return <Problem error={new ModelLabError('not-found')} back={back} />
  const { source } = await labContext()
  const results = await load(() => source.getTestResults(id))
  if (!results.ok) return <ResultsNotShown error={results.error} />
  const r = results.data
  return (
    <div className="space-y-5">
      <Link href={`/models/theses/${r.thesisId}`} className="inline-flex min-h-6 items-center gap-1.5 text-label-sm text-content-secondary hover:text-content-primary">
        <ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
        Thesis
      </Link>
      <header className="max-w-4xl space-y-2">
        <h1 className="text-page-title text-content-primary">{r.dimensions.length ? 'Set of variants' : 'Test results'}</h1>
        <p className="font-[var(--font-display)] text-lg leading-snug text-content-primary">{r.statement}</p>
        {r.dimensions.length ? (
          <p className="flex flex-wrap gap-x-2 text-caption text-content-muted">
            <span>{r.status === 'expired' ? 'Settings varied:' : `${r.variants.length} variants from`}</span>
            <span className="text-content-primary">{r.dimensions.map((d) => `${d.label} (${d.values.length})`).join(' × ')}</span>
          </p>
        ) : null}
      </header>
      {r.status === 'expired' ? <ExpiredResults results={r} /> : <SetResults results={r} />}
    </div>
  )
}
