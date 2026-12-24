'use client'

import { useId, useRef, useState } from 'react'
import Button, { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import type { ResolvedAnyStateCopy } from '@/lib/state-copy'

/** Opens the dialog once on load, as if the reader had just pressed the control. */
export default function DialogPreview({ copy, ticker }: { copy: ResolvedAnyStateCopy; ticker?: string }) {
  const [open, setOpen] = useState(true)
  const id = useId()
  const titleId = `${id}-title`
  const descriptionId = `${id}-description`
  const close = () => setOpen(false)
  // As on the site, the primary action takes focus when the dialog opens.
  const primaryRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>Open</Button>
      <Dialog open={open} onClose={close} initialFocusRef={primaryRef} labelledBy={titleId} describedBy={copy.description ? descriptionId : undefined}>
        <PromptPanel
          surface="dialog"
          status={copy.status}
          statusLabel={copy.statusLabel}
          title={copy.title}
          titleId={titleId}
          description={copy.description}
          descriptionId={descriptionId}
          ticker={ticker}
          section={copy.section}
          note={copy.note}
          actions={(
            <>
              <button ref={primaryRef} type="button" className={buttonClass({ variant: 'primary', size: 'md' })} onClick={close}>
                {copy.primary}
              </button>
              {copy.secondary ? (
                <button type="button" className={buttonClass({ variant: 'ghost', size: 'md' })} onClick={close}>
                  {copy.secondary}
                </button>
              ) : null}
            </>
          )}
        />
      </Dialog>
    </>
  )
}
