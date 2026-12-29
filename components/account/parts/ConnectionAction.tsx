'use client'

import { useRef, useState } from 'react'
import type { AccountActions, AiConnection } from '@/lib/account/model'
import { ACCOUNT_COPY, fillCopy } from '@/lib/account/copy'
import { ConfirmSheet, useSheet } from './Sheet'
import Trigger, { type TriggerProps } from './Trigger'

const copy = ACCOUNT_COPY.ai.app

type ConnectionActionProps = TriggerProps & Readonly<{
  connection: AiConnection
  actions: Pick<AccountActions, 'blockConnection' | 'allowConnection'>
}>

/**
 * Block an app, or allow a blocked one again. An expired one has neither: it signs in again from the
 * app. One whose last press was never confirmed offers that same press.
 */
export default function ConnectionAction({ connection, actions, look = 'ghost', ...trigger }: ConnectionActionProps) {
  const sheet = useSheet()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const now = connection.asked ?? (connection.status === 'blocked' ? 'allow' : 'block')
  // What was asked, while the row behind the closing dialog already shows the answer.
  const [asked, setAsked] = useState<'allow' | 'block'>(now)
  if ((connection.status === 'expired' || connection.status === 'gone') && !sheet.open) return null
  const name = connection.host
  return (
    <>
      <Trigger
        ref={buttonRef}
        part={`connection-${now}`}
        about={name}
        opens
        onPress={() => {
          if (sheet.show()) setAsked(now)
        }}
        look={look}
        {...trigger}
      >
        {copy[now]}
      </Trigger>
      {sheet.session > 0 ? (
        <ConfirmSheet
          key={sheet.session}
          sheet={sheet}
          state={asked === 'allow' ? 'account.connection.allow-confirm' : 'account.connection.block-confirm'}
          params={{ name }}
          returnFocusRef={buttonRef}
          act={() => (asked === 'allow' ? actions.allowConnection(connection.id) : actions.blockConnection(connection.id))}
          said={fillCopy(asked === 'allow' ? copy.allowed : copy.blocked, { name })}
        />
      ) : null}
    </>
  )
}
