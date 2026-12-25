'use client'

import { useEffect, useState, type ReactNode } from 'react'
import styles from './Journey.module.css'

/** One letter of the address. */
const LETTER = 32

/** The address is written letter by letter when the window comes to it, as somebody types it. */
function useTyped(text: string, here: boolean, still: boolean) {
  const [length, setLength] = useState(text.length)
  useEffect(() => {
    if (!here || still) return
    let written = 0
    const next = () => {
      written += 1
      setLength(written)
      if (written >= text.length) window.clearInterval(timer)
    }
    const timer = window.setInterval(next, LETTER)
    return () => {
      window.clearInterval(timer)
      setLength(text.length)
    }
  }, [here, still, text])
  return length
}

/** The window: a bar with the address, and the page under it. On a phone the bar is at the foot, where a phone has it, and the page rises from it. */
export default function Browser({ address, label, here, still, children }: { address: string; label: string; here: boolean; still: boolean; children: ReactNode }) {
  const length = useTyped(address, here, still)
  return (
    <div className={styles.window} role="group" aria-label={label}>
      <div className={styles.bar} aria-hidden="true">
        <span className={styles.dots}><i /><i /><i /></span>
        <span className={styles.address}>vesconte.com<b>{address.slice(0, length)}</b>{length < address.length ? <i className={styles.caret} /> : null}</span>
      </div>
      <div className={styles.page}>{children}</div>
    </div>
  )
}
