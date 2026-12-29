import { Fragment } from 'react'
import { pieceText } from '@/lib/model-lab/question/numbers'
import type { Piece } from '@/lib/model-lab/question/types'
import styles from './answer.module.css'

/** A sentence of the server, with its numbers written and in bold. */
export default function Said({ pieces }: { pieces: readonly Piece[] }) {
  return pieces.map((piece, i) => {
    const { text, strong } = pieceText(piece)
    return strong ? <b key={i} className={styles.strong}>{text}</b> : <Fragment key={i}>{text}</Fragment>
  })
}
