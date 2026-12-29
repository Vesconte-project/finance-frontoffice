import type { Kind } from '@/lib/model-lab/question/types'

/** The small picture on the card of a kind of question. */
export type KindPictureProps = Readonly<{ kind: Kind }>

export default function KindPicture(props: KindPictureProps) {
  void props
  return null
}
