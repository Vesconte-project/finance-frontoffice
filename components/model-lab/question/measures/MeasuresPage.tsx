'use client'

import type { Measures } from '@/lib/model-lab/question/types'

/** Everything there is to ask about. */
export type MeasuresPageProps = Readonly<{ first: Measures }>

export default function MeasuresPage(props: MeasuresPageProps) {
  void props
  return null
}
