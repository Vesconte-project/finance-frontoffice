import type { Starter } from '@/lib/model-lab/question/types'

/** The small drawing of a starter question. */
export type StarterDrawingProps = Readonly<{ starter: Starter }>

export default function StarterDrawing(props: StarterDrawingProps) {
  void props
  return null
}
