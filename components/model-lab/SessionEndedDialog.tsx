'use client'

import { useId, useRef, type RefObject } from 'react'
import { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import { stateCopy, type StateId } from '@/lib/state-copy'
import SignInLink from './SignInLink'

/** A press refused because the session ended (`state` says what it did not do): the same press can only be refused again, so it offers the way to sign in. */
export default function SessionEndedDialog({ open, state, onClose, returnFocusRef }: { open: boolean; state: StateId; onClose: () => void; returnFocusRef: RefObject<HTMLElement | null> }) {
  const id = useId()
  const linkRef = useRef<HTMLAnchorElement>(null)
  const copy = stateCopy(state)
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
