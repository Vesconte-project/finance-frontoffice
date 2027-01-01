'use client'

import type { ReactNode, Ref } from 'react'
import { Loader2 } from 'lucide-react'
import { buttonClass } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import styles from './Parts.module.css'

/** `primary`, `secondary` and `ghost` are the site's Button; `text` is its quiet underlined verb, for a row. */
export type TriggerLook = 'primary' | 'secondary' | 'ghost' | 'text'

/** What every part takes for the control that opens or does it. */
export type TriggerProps = Readonly<{
  className?: string
  look?: TriggerLook
  size?: 'sm' | 'md'
}>

type Props = TriggerProps & Readonly<{
  ref?: Ref<HTMLButtonElement>
  children: ReactNode
  onPress: () => void
  /** Pressing it opens a dialog. */
  opens?: boolean
  pending?: boolean
  /** Read after the visible words, so ten equal buttons have ten names: "Sign out Chrome on macOS". */
  about?: string
  /** Names the part for tests and captures. */
  part: string
}>

export default function Trigger({ ref, className, children, look = 'secondary', size = 'sm', onPress, opens = false, pending = false, about, part }: Props) {
  const drawn = look === 'text' ? styles.text : buttonClass({ variant: look, size })
  return (
    <button
      ref={ref}
      type="button"
      className={cn(drawn, styles.trigger, className)}
      aria-haspopup={opens ? 'dialog' : undefined}
      // Not `disabled`: a disabled button drops the focus it was pressed with.
      aria-disabled={pending || undefined}
      aria-busy={pending || undefined}
      data-pending={pending ? '' : undefined}
      data-look={look}
      data-account-part={part}
      // What opens a dialog can wait for the page; what acts at once is only for a press that the page hears.
      data-in-person={opens ? undefined : ''}
      onClick={() => {
        if (!pending) onPress()
      }}
    >
      {children}
      {about ? <span className="sr-only"> {about}</span> : null}
      {pending ? <Loader2 className={styles.spinner} size={16} strokeWidth={1.75} aria-hidden="true" data-spinner="" /> : null}
    </button>
  )
}
