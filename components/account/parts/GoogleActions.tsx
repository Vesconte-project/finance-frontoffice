'use client'

import { useRef } from 'react'
import type { AccountActions, AccountOptions, AccountSignIn } from '@/lib/account/model'
import { ACCOUNT_COPY } from '@/lib/account/copy'
import { PasswordSheet } from './PasswordDialog'
import PressButton from './PressButton'
import { ConfirmSheet, NoticeSheet, useSheet } from './Sheet'
import Trigger, { type TriggerLook, type TriggerProps } from './Trigger'
import styles from './Parts.module.css'

const copy = ACCOUNT_COPY.google

type GoogleActionsProps = Readonly<{
  signIn: AccountSignIn
  options: Pick<AccountOptions, 'google'>
  /** The primary address, for the password a reader without one has to set first. */
  email: string | null
  actions: Pick<AccountActions, 'linkGoogle' | 'unlinkGoogle' | 'savePassword'>
  look?: TriggerLook
}>

/**
 * Link Google, Unlink, or, after a link that failed, Link again and Unlink. Nothing at all when Google
 * is not linked and cannot be: a button that always fails is not offered.
 */
export default function GoogleActions({ signIn, options, email, actions, look }: GoogleActionsProps) {
  const { google } = signIn
  const canLink = options.google && !google?.verified
  if (!google && !canLink) return null
  return (
    <span className={styles.group} data-account-part="google">
      {canLink ? (
        <PressButton part="google-link" about={google ? 'Google' : undefined} act={() => actions.linkGoogle()} said="" failed="account.google.failed" look={look}>
          {google ? copy.again : copy.link}
        </PressButton>
      ) : null}
      {google ? <Unlink signIn={signIn} email={email} actions={actions} look={look} /> : null}
    </span>
  )
}

/** With no password, Google may be the only way in: the password comes first, then the unlinking. */
function Unlink({ signIn, email, actions, ...trigger }: TriggerProps & Pick<GoogleActionsProps, 'signIn' | 'email' | 'actions'>) {
  const ask = useSheet()
  const needs = useSheet()
  const password = useSheet()
  const buttonRef = useRef<HTMLButtonElement>(null)
  // A link that never finished signs nobody in, so leaving it takes nothing away.
  const safe = signIn.hasPassword || !signIn.google?.verified
  return (
    <>
      <Trigger ref={buttonRef} part="google-unlink" about="Google" opens onPress={safe ? ask.show : needs.show} {...trigger}>{copy.unlink}</Trigger>
      {ask.session > 0 ? (
        <ConfirmSheet
          key={ask.session}
          sheet={ask}
          state={signIn.google?.verified ? 'account.google.unlink-confirm' : 'account.google.unlink-unfinished-confirm'}
          returnFocusRef={buttonRef}
          act={() => actions.unlinkGoogle()}
          said={copy.unlinked}
          saved={{ topic: 'google' }}
        />
      ) : null}
      {needs.session > 0 ? (
        <NoticeSheet key={`needs-${needs.session}`} sheet={needs} state="account.google.no-password" returnFocusRef={buttonRef} onGo={password.show} />
      ) : null}
      {password.session > 0 ? (
        <PasswordSheet key={`password-${password.session}`} sheet={password} returnFocusRef={buttonRef} signIn={signIn} email={email} actions={actions} />
      ) : null}
    </>
  )
}
