'use client'

import { useRef, type ReactNode } from 'react'
import type { ActionResult } from '@/lib/account/model'
import { useFocusAfterRemoval } from './focus'
import { NoticeSheet, useSheet, type NoticeState } from './Sheet'
import type { SavedAbout } from './saved'
import Trigger, { type TriggerProps } from './Trigger'
import { useAccountAction } from './useAccountAction'

type PressButtonProps = TriggerProps & Readonly<{
  part: string
  act: () => Promise<ActionResult>
  said: string
  saved?: SavedAbout
  /** The dialog a failure opens. */
  failed: NoticeState
  about?: string
  /** Where the focus goes when the press takes the button away: a selector (`useFocusAfterRemoval`). */
  successor?: string
  children: ReactNode
}>

/** One press, one action, no question. A failure opens the site's error dialog, with the same press in it. */
export default function PressButton({ part, act, said, saved, failed, about, successor, children, ...trigger }: PressButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const action = useAccountAction()
  const sheet = useSheet()
  const place = useFocusAfterRemoval(buttonRef, successor)

  async function press() {
    place.hold()
    const outcome = await action.run(act, { said, saved })
    if (outcome !== 'done' && outcome !== 'ignored') place.release()
    if (outcome === 'error') sheet.show()
  }

  return (
    <>
      <Trigger ref={buttonRef} part={part} about={about} pending={action.pending} onPress={() => void press()} {...trigger}>
        {children}
      </Trigger>
      {sheet.session > 0 ? (
        <NoticeSheet
          key={sheet.session}
          sheet={sheet}
          state={failed}
          detail={action.error && action.error.reason !== 'failed' ? action.error.message : null}
          returnFocusRef={buttonRef}
          onGo={() => void press()}
        />
      ) : null}
    </>
  )
}
