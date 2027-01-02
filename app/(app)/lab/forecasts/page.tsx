import Link from 'next/link'
import AllForecasts from '@/components/model-lab/life/AllForecasts'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { labContext, load } from '@/lib/model-lab/context'
import { labHref } from '@/lib/model-lab/ia'
import { LIST_STATES, ORIGINS } from '@/lib/model-lab/life/read'
import { lifeContext } from '@/lib/model-lab/life/server'
import { coinsOf, questionContext } from '@/lib/model-lab/question/server'
import { isUuid } from '@/lib/model-lab/validate'
import { surfaceMetadata } from '@/lib/surface-access'

export const dynamic = 'force-dynamic'

export async function generateMetadata() {
  return surfaceMetadata('/lab/forecasts', { title: 'Forecasts and what came' })
}

/** `/lab/forecasts`: every forecast that was locked before its figure was known. It needs only `/forecasts`; the marks of each model come where kept models are open. */
export default async function ForecastsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { viewer } = await labContext()
  const { api, models: open } = await lifeContext()
  const query = await searchParams
  const chosen = {
    state: LIST_STATES.find((one) => one === query.state) ?? null, origin: ORIGINS.find((one) => one === query.origin) ?? null,
    model: open && typeof query.model === 'string' && isUuid(query.model) ? query.model : null,
  }
  const [forecasts, models] = await Promise.all([load(() => api.forecasts({ ...chosen, limit: 100 })), open ? load(() => api.models({ limit: 100 })) : null])
  if (!forecasts.ok && forecasts.error.code === 'not-found') return <StatePrompt id="lab.life.not-here" actions={(copy) => <Link href={labHref.home()} className={buttonClass()}>{copy.primary}</Link>} />
  // The name of each question, until a forecast says its own.
  let names: Readonly<Record<string, string>> = {}
  if (forecasts.ok && forecasts.data.items.some((one) => !one.name)) {
    const { api: questions } = await questionContext()
    const read = await load(() => questions.questions({ limit: 100 }))
    if (read.ok) names = Object.fromEntries(read.data.items.map((row) => [row.question_id, row.short_name]))
  }
  return <AllForecasts forecasts={forecasts} models={models?.ok ? models.data : null} names={names} chosen={chosen} coins={coinsOf(viewer)} />
}
