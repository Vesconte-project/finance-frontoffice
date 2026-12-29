import type { Tries } from '@/lib/model-lab/question/types'

/** The tries of a question. `current` is the one on the page. */
export type TriesTableProps = Readonly<{ tries: Tries; current: Readonly<{ testId: string; version: number }> | null }>

export default function TriesTable(props: TriesTableProps) {
  void props
  return null
}
