'use client'

import type { Answer } from '@/lib/model-lab/question/types'

/** One run with several versions: the list, each with its luck alone and with all counted. */
export type SeveralTriesProps = Readonly<{ answer: Answer }>

export default function SeveralTries(props: SeveralTriesProps) {
  void props
  return null
}
