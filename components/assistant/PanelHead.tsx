import type { DOMAttributes } from 'react'
import { ArrowLeft, X } from 'lucide-react'
import { ASSISTANT_COPY as COPY } from '@/lib/assistant-copy'
import styles from './AssistantPanel.module.css'
import { Star } from './Star'

/** The panel's title, where the reader is, and the way out; in a step of its own, the way back in place of the star. */
export function PanelHead({ title, where, onLeaveStep, onClose, drag }: {
  title: string
  where: string
  onLeaveStep: (() => void) | null
  onClose: () => void
  drag: DOMAttributes<HTMLElement>
}) {
  return (
    <header className={styles.head} data-assistant-handle="" {...drag}>
      <i className={styles.grab} aria-hidden="true" />
      <div>
        {onLeaveStep
          ? <button type="button" className={styles.icon} data-back="" aria-label={COPY.leaveStep} onClick={onLeaveStep}><ArrowLeft size={20} strokeWidth={1.6} aria-hidden="true" /></button>
          : <Star size={21} />}
        <h2>{title}</h2>
        <p className={styles.where}>{where}</p>
        <button type="button" className={styles.icon} aria-label={COPY.close} onClick={onClose}><X size={20} strokeWidth={1.6} aria-hidden="true" /></button>
      </div>
    </header>
  )
}
