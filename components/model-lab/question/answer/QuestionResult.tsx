import type { Answer, Coins, Drawing } from '@/lib/model-lab/question/types'

/** A result, whatever its state. `drawing` is null when there is none to draw; `drawingFailed` when it did not load. */
export type QuestionResultProps = Readonly<{ answer: Answer; drawing: Drawing | null; drawingFailed: boolean; coins: Coins }>

export default function QuestionResult(props: QuestionResultProps) {
  void props
  return null
}
