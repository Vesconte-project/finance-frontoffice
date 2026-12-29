'use client'

import type { AskStart } from '@/lib/model-lab/question/types'

/** The box and the last questions, on the home of the Lab. */
export type HomeAskProps = Readonly<{ start: AskStart }>

export default function HomeAsk(props: HomeAskProps) {
  void props
  return null
}
