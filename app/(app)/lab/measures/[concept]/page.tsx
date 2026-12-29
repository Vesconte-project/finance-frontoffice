import Problem from '@/components/model-lab/Problem'
import MeasurePage from '@/components/model-lab/question/measures/MeasurePage'
import { load } from '@/lib/model-lab/context'
import { ModelLabError } from '@/lib/model-lab/contract'
import { labHref } from '@/lib/model-lab/ia'
import { questionContext } from '@/lib/model-lab/question/server'
import { surfaceMetadata } from '@/lib/surface-access'

export const dynamic = 'force-dynamic'
type Search = Record<string, string | string[] | undefined>
const one = (value: string | string[] | undefined) => (typeof value === 'string' && value ? value : null)

export async function generateMetadata() {
  return surfaceMetadata('/lab/measures/[concept]', { title: 'Explore this' })
}

export default async function OneMeasurePage({ params, searchParams }: { params: Promise<{ concept: string }>; searchParams: Promise<Search> }) {
  const [{ concept }, query] = await Promise.all([params, searchParams])
  const { api } = await questionContext()
  const back = { href: labHref.measures(), label: 'Everything we have' }
  const thing = one(query.thing)
  if (!/^[a-z0-9_]{1,80}$/.test(concept) || !thing) return <Problem error={new ModelLabError('not-found')} back={back} />
  const explore = await load(() => api.explore({ concept, thing, detail: one(query.detail) }))
  if (!explore.ok) return <Problem error={explore.error} back={back} />
  return <MeasurePage explore={explore.data} />
}
