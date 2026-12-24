'use client'

import { useId, useState, type Ref } from 'react'
import { ACCOUNT_COPY } from '@/lib/account/copy'
import { CODE_LENGTH, codeDigits } from '@/lib/account/facts'
import { cn } from '@/lib/utils'
import { Finding } from './Sheet'
import styles from './Parts.module.css'

/**
 * Six places for six digits, over one real field: a code filled in by the phone, pasted with a
 * space in it or read by a screen reader is one value, not six.
 */
export default function CodeField({ ref, error, busy, onChange }: { ref?: Ref<HTMLInputElement>; error?: string | null; busy: boolean; onChange?: () => void }) {
  const id = useId()
  const [digits, setDigits] = useState('')
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>{ACCOUNT_COPY.email.code}</label>
      <div className={styles.code} data-wrong={error ? '' : undefined}>
        <input
          ref={ref}
          id={id}
          className={cn(styles.codeInput, styles.mono)}
          name="one-time-code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoCorrect="off"
          spellCheck={false}
          required
          readOnly={busy}
          value={digits}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => {
            setDigits(codeDigits(event.target.value))
            onChange?.()
          }}
          // The places have no caret of their own: typing always goes on at the end.
          onSelect={(event) => {
            const { value, selectionStart, selectionEnd } = event.currentTarget
            if (selectionStart === selectionEnd && selectionEnd !== value.length) event.currentTarget.setSelectionRange(value.length, value.length)
          }}
        />
        <span className={styles.places} aria-hidden="true">
          {Array.from({ length: CODE_LENGTH }, (_, index) => (
            <span key={index} className={styles.place} data-next={index === Math.min(digits.length, CODE_LENGTH - 1) ? '' : undefined}>{digits[index] ?? ''}</span>
          ))}
        </span>
      </div>
      {error ? <Finding id={`${id}-error`}>{error}</Finding> : null}
    </div>
  )
}
