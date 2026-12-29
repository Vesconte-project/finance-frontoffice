import type { OneQuestion } from '@/lib/model-lab/question/types'

/** One question with its tries. */
export type QuestionPageProps = Readonly<{ question: OneQuestion }>

export default function QuestionPage(props: QuestionPageProps) {
  void props
  return null
}
