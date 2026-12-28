'use client'

import { useId, useRef, type RefObject } from 'react'
import { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import { stateCopy } from '@/lib/state-copy'
import SignInLink from './SignInLink'

/** A cancel refused because the session ended: the same press can only be refused again, so it offers the way to sign in. */
export default function SessionEndedDialog({ open, onClose, returnFocusRef }: { open: boolean; onClose: () => void; returnFocusRef: RefObject<HTMLElement | null> }) {
  const id = useId()
  const linkRef = useRef<HTMLAnchorElement>(null)
  const copy = stateCopy('lab.run.cancel-signed-out')
  return (
    <Dialog open={open} onClose={onClose} labelledBy={`${id}-title`} describedBy={`${id}-description`} initialFocusRef={linkRef} returnFocusRef={returnFocusRef}>
      <PromptPanel
        status={copy.status}
        statusLabel={copy.statusLabel}
        title={copy.title}
        titleId={`${id}-title`}
        description={copy.description}
        descriptionId={`${id}-description`}
        actions={<SignInLink linkRef={linkRef} label={copy.primary} className={buttonClass({ variant: 'primary', size: 'md' })} />}
      />
    </Dialog>
  )
}
