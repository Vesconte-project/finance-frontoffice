'use client'

import type { Estimated, Move, RowIs } from '@/lib/model-lab/question/types'

/** The table of the days that were estimated. With `onMove` each line has Keep and Leave out. */
export type EstimatedDaysProps = Readonly<{ estimated: Estimated; rowIs: RowIs | null; onMove?: (moves: readonly Move[]) => void; busy?: boolean }>

export default function EstimatedDays(props: EstimatedDaysProps) {
  void props
  return null
}
