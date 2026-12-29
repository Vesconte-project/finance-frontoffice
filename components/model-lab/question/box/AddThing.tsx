'use client'

import type { Move, Role } from '@/lib/model-lab/question/types'

/** "Add a thing": the list of what there is, by kind. A pick gives the moves; the role is the one of the row it was opened from. */
export type AddThingProps = Readonly<{ role: Role; onPick: (moves: readonly Move[]) => void; onClose: () => void; busy: boolean }>

export default function AddThing(props: AddThingProps) {
  void props
  return null
}
