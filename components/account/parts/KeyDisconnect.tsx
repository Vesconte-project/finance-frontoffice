'use client'

import { useRef, useState } from 'react'
import type { AccountActions } from '@/lib/account/model'
import { ACCOUNT_COPY } from '@/lib/account/copy'
import { OPENROUTER_KEYS, type ConnectionHere } from '@/lib/assistant/connection'
import { keyGoesOn, OPENROUTER_COPY } from '@/lib/assistant/openrouter'
import { ConfirmSheet, useSheet } from './Sheet'
import Trigger, { type TriggerProps } from './Trigger'
import styles from './Parts.module.css'

const copy = ACCOUNT_COPY.ai.key

type KeyDisconnectProps = TriggerProps & Readonly<{
  connection: ConnectionHere
  actions: Pick<AccountActions, 'disconnectKey'>
}>

/** Takes the key of the reader's AI out of this browser, once they know that it goes on working at OpenRouter. */
export default function KeyDisconnect({ connection, actions, look = 'ghost', ...trigger }: KeyDisconnectProps) {
  const sheet = useSheet()
  const buttonRef = useRef<HTMLButtonElement>(null)
  // What was said on opening, while the row behind the closing dialog already shows the answer.
  const [goesOn, setGoesOn] = useState('')
  if (connection.status !== 'connected' && !sheet.open) return null
  return (
    <>
      <Trigger
        ref={buttonRef}
        part="key-disconnect"
        about={copy.provider}
        opens
        onPress={() => {
          if (sheet.show() && connection.status === 'connected') setGoesOn(keyGoesOn(connection.worksUntil))
        }}
        look={look}
        {...trigger}
      >
        {copy.disconnect}
      </Trigger>
      {sheet.session > 0 ? (
        <ConfirmSheet
          key={sheet.session}
          sheet={sheet}
          state="account.key.disconnect-confirm"
          more={<>{goesOn} <a href={OPENROUTER_KEYS} target="_blank" rel="noopener noreferrer" className={styles.supportLink}>{OPENROUTER_COPY.keys}</a></>}
          returnFocusRef={buttonRef}
          act={() => actions.disconnectKey()}
          said={copy.disconnected}
        />
      ) : null}
    </>
  )
}
