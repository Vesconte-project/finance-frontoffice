'use client'

import { useId, useRef, type RefObject } from 'react'
import { RotateCcw } from 'lucide-react'
import { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import { stateCopy, type StateId } from '@/lib/state-copy'
import { cn } from '@/lib/utils'

/**
 * A save that failed right after the reader acted: a PromptPanel dialog with one
 * retry, as the alerts inbox does for "mark read". Focus goes to the retry and back
 * to the control that acted when the dialog closes.
 */
export default function RetryDialog({
  open,
  state,
  onRetry,
  onClose,
  returnFocusRef,
}: {
  open: boolean
  state: StateId
  onRetry: () => void
  onClose: () => void
  returnFocusRef: RefObject<HTMLElement | null>
}) {
  const id = useId()
  const retryRef = useRef<HTMLButtonElement>(null)
  const copy = stateCopy(state)
  return (
    <Dialog open={open} onClose={onClose} labelledBy={`${id}-title`} describedBy={copy.description ? `${id}-description` : undefined} initialFocusRef={retryRef} returnFocusRef={returnFocusRef}>
      <PromptPanel
        status={copy.status}
        statusLabel={copy.statusLabel}
        title={copy.title}
        titleId={`${id}-title`}
        description={copy.description}
        descriptionId={copy.description ? `${id}-description` : undefined}
        actions={
          <button
            ref={retryRef}
            type="button"
            className={cn(buttonClass({ variant: 'primary', size: 'md' }), 'gap-2')}
            onClick={() => {
              onClose()
              onRetry()
            }}
          >
            <RotateCcw size={15} aria-hidden="true" />
            {copy.primary}
          </button>
        }
      />
    </Dialog>
  )
}
