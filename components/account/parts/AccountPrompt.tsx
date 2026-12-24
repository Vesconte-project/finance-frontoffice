'use client'

import { useRef, type ReactNode } from 'react'
import { RotateCcw } from 'lucide-react'
import { buttonClass } from '@/components/ui/Button'
import PromptPanel from '@/components/ui/PromptPanel'
import { stateCopy } from '@/lib/state-copy'
import { cn } from '@/lib/utils'
import { useFocusAfterRemoval } from './focus'

type AccountPromptProps = Readonly<{
  /** The block whose read failed, or that holds nothing yet. */
  id: 'account.plan.failed' | 'account.devices.failed' | 'account.connections.failed' | 'account.keys.failed' | 'account.connections.empty' | 'account.keys.empty'
  /** Behind the state's own button: `actions.retryPlan`, `actions.retryDevices`, `actions.retryAi`. Without it, and without `action`, there is no button. */
  onAction?: () => void
  /** In place of that button: `KeyDialog` for a reader with no key. */
  action?: ReactNode
  headingLevel?: 'h2' | 'h3'
}>

/** The site's inline state in the place of one block of the account page. */
export default function AccountPrompt({ id, onAction, action, headingLevel }: AccountPromptProps) {
  const copy = stateCopy(id)
  const buttonRef = useRef<HTMLButtonElement>(null)
  // Reading again takes this state, and the button in it, off the page.
  const place = useFocusAfterRemoval(buttonRef)
  const button = copy.primary && onAction ? (
    <button
      ref={buttonRef}
      type="button"
      className={cn(buttonClass({ variant: 'primary', size: 'md' }), 'gap-2')}
      onClick={() => {
        place.hold()
        onAction()
      }}
    >
      {copy.status === 'error' ? <RotateCcw size={15} aria-hidden="true" /> : null}
      {copy.primary}
    </button>
  ) : null
  return <PromptPanel surface="inline" status={copy.status} statusLabel={copy.statusLabel} title={copy.title} description={copy.description} headingLevel={headingLevel} actions={action ?? button} />
}
