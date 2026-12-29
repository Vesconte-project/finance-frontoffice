import type { Answer } from '@/lib/model-lab/question/types'

/** "Against the simple answers": how far off each one was. A relation and what happens after have none. */
export type SimpleBarsProps = Readonly<{ answer: Answer }>

export default function SimpleBars(props: SimpleBarsProps) {
  void props
  return null
}
