import Problem from '@/components/model-lab/Problem'
import QuestionPage from '@/components/model-lab/question/tries/QuestionPage'
import { load } from '@/lib/model-lab/context'
import { ModelLabError } from '@/lib/model-lab/contract'
import { labHref } from '@/lib/model-lab/ia'
import { questionContext } from '@/lib/model-lab/question/server'
import { isUuid } from '@/lib/model-lab/validate'
import { surfaceMetadata } from '@/lib/surface-access'

export const dynamic = 'force-dynamic'

export async function generateMetadata() {
  return surfaceMetadata('/lab/questions/[id]', { title: 'Question' })
}

export default async function OneQuestionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { api } = await questionContext()
  const back = { href: labHref.questions(), label: 'Your questions' }
  if (!isUuid(id)) return <Problem error={new ModelLabError('not-found')} back={back} />
  const question = await load(() => api.question(id))
  if (!question.ok) return <Problem error={question.error} back={back} />
  return <QuestionPage question={question.data} />
}
