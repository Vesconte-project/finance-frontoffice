'use client'

import type { Questions } from '@/lib/model-lab/question/types'

/** Every run of the reader, the runs with money too. */
export type QuestionListProps = Readonly<{ first: Questions }>

export default function QuestionList(props: QuestionListProps) {
  void props
  return null
}
