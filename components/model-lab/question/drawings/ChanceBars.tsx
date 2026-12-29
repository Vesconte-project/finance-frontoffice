import type { Answer } from '@/lib/model-lab/question/types'

/** "How often it came, by what it said", for a yes or no. */
export type ChanceBarsProps = Readonly<{ answer: Answer }>

export default function ChanceBars(props: ChanceBarsProps) {
  void props
  return null
}
