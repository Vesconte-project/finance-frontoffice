import Problem from '@/components/model-lab/Problem'
import MeasuresPage from '@/components/model-lab/question/measures/MeasuresPage'
import { load } from '@/lib/model-lab/context'
import { labHref } from '@/lib/model-lab/ia'
import { questionContext } from '@/lib/model-lab/question/server'
import { surfaceMetadata } from '@/lib/surface-access'

export const dynamic = 'force-dynamic'

export async function generateMetadata() {
  return surfaceMetadata('/lab/measures', { title: 'Everything we have' })
}

export default async function AllMeasuresPage() {
  const { api } = await questionContext()
  const first = await load(() => api.measures({ limit: 50 }))
  if (!first.ok) return <Problem error={first.error} back={{ href: labHref.ask(), label: 'Ask' }} />
  return <MeasuresPage first={first.data} />
}
