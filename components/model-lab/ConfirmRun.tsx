'use client'

import { useEffect, useId, useRef, type RefObject } from 'react'
import { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import { spendText, variantsText } from '@/lib/model-lab/composer-view'
import type { Quota, Quote } from '@/lib/model-lab/contract'
import { stateCopy } from '@/lib/state-copy'

/** A second press of the one that opened the dialog is not an answer to it. */
const SETTLE_MS = 500

/**
 * Asked once, right after Run on a prepared test: how many variants, what they cost and how much of
 * the balance that is. It opens on Cancel; only its own Run test starts the run.
 */
export default function ConfirmRun({ open, quote, quota, returnFocusRef, onClose, onConfirm }: {
  open: boolean
  quote: Quote
  quota: Quota
  returnFocusRef: RefObject<HTMLElement | null>
  onClose: () => void
  onConfirm: () => void
}) {
  const id = useId()
  const cancelRef = useRef<HTMLButtonElement>(null)
  const openedAt = useRef(0)
  useEffect(() => {
    if (open) openedAt.current = performance.now()
  }, [open])
  const copy = stateCopy('lab.composer.run-confirm', { count: variantsText(quote.variants), name: spendText(quote, quota) })
  return (
    <Dialog open={open} onClose={onClose} labelledBy={`${id}-title`} describedBy={`${id}-description`} initialFocusRef={cancelRef} returnFocusRef={returnFocusRef}>
      <div data-run-confirm="">
        <PromptPanel
          status={copy.status}
          statusLabel={copy.statusLabel}
          title={copy.title}
          titleId={`${id}-title`}
          description={copy.description}
          descriptionId={`${id}-description`}
          actions={
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={buttonClass({ variant: 'primary', size: 'md' })}
                onClick={() => {
                  if (performance.now() - openedAt.current >= SETTLE_MS) onConfirm()
                }}
                data-run-confirm-go=""
              >
                {copy.primary}
              </button>
              <button ref={cancelRef} type="button" className={buttonClass({ variant: 'secondary', size: 'md' })} onClick={onClose}>
                {copy.secondary}
              </button>
            </div>
          }
        />
      </div>
    </Dialog>
  )
}
