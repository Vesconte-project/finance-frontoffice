import type { Answer, Questions } from '@/lib/model-lab/question/types'

/** Two answers side by side: first what differs in the question, then both sets of five numbers. With one side, `others` are the runs to pick the second from. */
export type CompareQuestionsProps = Readonly<{ a: Answer; b: Answer | null; others: Questions | null }>

export default function CompareQuestions(props: CompareQuestionsProps) {
  void props
  return null
}
