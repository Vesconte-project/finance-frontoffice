import { notFound } from 'next/navigation'
import BringIn from '@/components/model-lab/life/BringIn'
import { labContext } from '@/lib/model-lab/context'
import { lifeContext } from '@/lib/model-lab/life/server'
import { coinsOf } from '@/lib/model-lab/question/server'
import { surfaceMetadata } from '@/lib/surface-access'

export const dynamic = 'force-dynamic'

export async function generateMetadata() {
  const metadata = await surfaceMetadata('/lab/bring-in', { title: 'Bring in a model' })
  if (!(await lifeContext()).models) notFound()
  return metadata
}

/** `/lab/bring-in`: the forecasts of a model made outside. Where kept models are closed it does not exist. */
export default async function BringInPage() {
  const { viewer } = await labContext()
  if (!(await lifeContext()).models) notFound()
  return <BringIn coins={coinsOf(viewer)} />
}
