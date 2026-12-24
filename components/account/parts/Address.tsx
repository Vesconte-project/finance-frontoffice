import { Fragment } from 'react'
import { addressPieces } from '@/lib/account/facts'
import styles from './Parts.module.css'

type AddressProps = Readonly<{ address: string }>

/** An email address that, where it has to break, breaks after a dot or before its @, never inside a word it could keep. */
export default function Address({ address }: AddressProps) {
  return (
    <span className={styles.pieces}>
      {addressPieces(address).map((piece, index) => <Fragment key={index}>{index > 0 ? <wbr /> : null}{piece}</Fragment>)}
    </span>
  )
}
