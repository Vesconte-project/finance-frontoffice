'use client'

import type { Answer } from '@/lib/model-lab/question/types'

/** Every technical number with its exact name, its value and one sentence. */
export type TechnicalNumbersProps = Readonly<{ answer: Answer }>

export default function TechnicalNumbers(props: TechnicalNumbersProps) {
  void props
  return null
}
