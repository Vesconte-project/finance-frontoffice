'use client'

import styles from './Parts.module.css'

/** Shows or hides what a secret field holds. Its name says what the press will do, so it carries no pressed state. */
export default function Reveal({ shown, onChange, showLabel, hideLabel, subject }: {
  shown: boolean
  onChange: (shown: boolean) => void
  showLabel: string
  hideLabel: string
  subject: string
}) {
  return (
    <button type="button" className={styles.reveal} onClick={() => onChange(!shown)}>
      {shown ? hideLabel : showLabel}
      <span className="sr-only"> {subject}</span>
    </button>
  )
}
