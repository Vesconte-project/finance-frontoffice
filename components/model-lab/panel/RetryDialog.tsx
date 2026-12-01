'use client'

import { useId, useRef, type RefObject } from 'react'
import { RotateCcw } from 'lucide-react'
import { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import { stateCopy, type StateId } from '@/lib/state-copy'
import { cn } from '@/lib/utils'

/**
 * A save that failed right after the reader pressed it: the catalog's dialog
 * state with one retry. Escape or the ✕ closes it and focus goes back to the
 * button that saved (the alerts inbox's mark-read failure is the model).
 */
export default function RetryDialog({
  open,
  id,
  onClose,
  onRetry,
  returnFocusRef,
}: {
  open: boolean
  id: Extract<StateId, `lab.panels.${string}.failed`>
  onClose: () => void
  onRetry: () => void
  returnFocusRef: RefObject<HTMLElement | null>
}) {
  const copy = stateCopy(id)
  const dialogId = useId()
  const retryRef = useRef<HTMLButtonElement>(null)
  return (
    <Dialog open={open} onClose={onClose} labelledBy={`${dialogId}-title`} describedBy={copy.description ? `${dialogId}-description` : undefined} initialFocusRef={retryRef} returnFocusRef={returnFocusRef}>
      <PromptPanel
        status={copy.status}
        statusLabel={copy.statusLabel}
        title={copy.title}
        titleId={`${dialogId}-title`}
        description={copy.description}
        descriptionId={`${dialogId}-description`}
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
