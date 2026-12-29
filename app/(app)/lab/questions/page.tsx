import Problem from '@/components/model-lab/Problem'
import QuestionList from '@/components/model-lab/question/list/QuestionList'
import { load } from '@/lib/model-lab/context'
import { labHref } from '@/lib/model-lab/ia'
import { questionContext } from '@/lib/model-lab/question/server'
import { surfaceMetadata } from '@/lib/surface-access'

export const dynamic = 'force-dynamic'

export async function generateMetadata() {
  return surfaceMetadata('/lab/questions', { title: 'Your questions' })
}

export default async function QuestionsPage() {
  const { api } = await questionContext()
  const first = await load(() => api.questions())
  if (!first.ok) return <Problem error={first.error} back={{ href: labHref.home(), label: 'Model Lab' }} />
  return <QuestionList first={first.data} />
}
