import { useId, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import StatePrompt from '@/components/ui/StatePrompt'
import { cn } from '@/lib/utils'
import { removedAloud } from '@/lib/watched/words'
import type { Moving, Undone } from './board'
import { useWatch } from './shared'
import styles from './Removal.module.css'

/** What was removed is said where it stood, with the way back. */
export function Removed({ undone, moving }: { undone: Extract<Undone, { what: 'company' }>; moving: Moving | null }) {
  const { actions } = useWatch()
  const isGoing = moving?.failed === false
  return (
    <div className={styles.removed} data-at="removed">
      <span>{removedAloud(undone.company.name ?? undone.company.ticker)}</span>
      <button type="button" className={styles.undo} data-at="undo" data-once="" aria-busy={isGoing || undefined} aria-disabled={isGoing || undefined} onClick={actions.undo}>Undo</button>
    </div>
  )
}

/** The list was not changed: the company is still where it was, and the reader can try again. */
export function ChangeFailed({ moving }: { moving: Moving | null }) {
  const { actions } = useWatch()
  const id = useId()
  const retryRef = useRef<HTMLButtonElement>(null)
  // The words of the last failure stay on the dialog while it leaves the screen.
  const [shown, setShown] = useState<Moving | null>(null)
  if (moving?.failed && moving !== shown) setShown(moving)
  if (!shown) return null
  const ticker = shown.company.ticker
  return (
    <Dialog open={moving?.failed === true} onClose={actions.giveUp} labelledBy={`${id}-title`} describedBy={`${id}-description`} initialFocusRef={retryRef}>
      <div data-watchlist-error="">
        <StatePrompt
          id={shown.act === 'remove' ? 'watchlist.remove.failed' : 'watchlist.save.failed'}
          params={{ ticker }}
          ticker={ticker}
          titleId={`${id}-title`}
          descriptionId={`${id}-description`}
          actions={(copy) => (
            <button ref={retryRef} type="button" className={cn(buttonClass(), 'gap-2')} onClick={actions.tryAgain}>
              <RotateCcw size={15} aria-hidden="true" />
              {copy.primary}
            </button>
          )}
        />
      </div>
    </Dialog>
  )
}
