'use client'

import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import type { AccountActions, AccountSignIn } from '@/lib/account/model'
import { ACCOUNT_COPY } from '@/lib/account/copy'
import { PASSWORD_MAX, PASSWORD_MIN, passwordProblem } from '@/lib/account/facts'
import { Field, FormSheet, Said, SubmitButton, useSheet, useSheetAction, type SheetControl } from './Sheet'
import Reveal from './Reveal'
import Trigger, { type TriggerProps } from './Trigger'
import styles from './Parts.module.css'

const copy = ACCOUNT_COPY.password

type PasswordDialogProps = TriggerProps & Readonly<{
  signIn: Pick<AccountSignIn, 'hasPassword'>
  /** The primary address: a password manager saves the new password under it. */
  email: string | null
  actions: Pick<AccountActions, 'savePassword'>
}>

export default function PasswordDialog({ signIn, email, actions, ...trigger }: PasswordDialogProps) {
  const sheet = useSheet()
  const buttonRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      <Trigger ref={buttonRef} part="password" opens onPress={sheet.show} {...trigger}>{signIn.hasPassword ? copy.change : copy.set}</Trigger>
      {sheet.session > 0 ? (
        <PasswordSheet key={sheet.session} sheet={sheet} returnFocusRef={buttonRef} signIn={signIn} email={email} actions={actions} />
      ) : null}
    </>
  )
}

export function PasswordSheet({ sheet, returnFocusRef, signIn, email, actions }: Pick<PasswordDialogProps, 'signIn' | 'email' | 'actions'> & {
  sheet: SheetControl
  returnFocusRef: RefObject<HTMLButtonElement | null>
}) {
  const id = useId()
  const action = useSheetAction(sheet)
  const passwordRef = useRef<HTMLInputElement>(null)
  const othersRef = useRef<HTMLInputElement>(null)
  const [shown, setShown] = useState(false)
  // Only the length is kept while typing, for the count: never the password.
  const [length, setLength] = useState(0)
  // The words follow what the sheet was opened for, also while it closes on a password just set.
  const [title] = useState(signIn.hasPassword ? copy.change : copy.set)
  const wrong = action.error?.field === 'password' ? action.error.message : null

  // Closed, the field forgets what was typed.
  useEffect(() => {
    if (!sheet.open && passwordRef.current) passwordRef.current.value = ''
  }, [sheet.open])

  async function save() {
    const password = passwordRef.current?.value ?? ''
    const problem = passwordProblem(password)
    if (problem) {
      action.refuse('password', problem)
      passwordRef.current?.focus()
      return
    }
    const outcome = await action.run(() => actions.savePassword({ password, signOutOthers: othersRef.current?.checked ?? true }), { said: copy.saved, saved: { topic: 'password' } })
    if (outcome === 'done') sheet.close()
    if (outcome === 'error') {
      sheet.back()
      passwordRef.current?.focus()
    }
  }

  return (
    <FormSheet name="password" sheet={sheet} attempt={action.attempt} returnFocusRef={returnFocusRef} initialFocusRef={passwordRef} title={title} onSubmit={() => void save()}>
      {/* For password managers only: it says whose password this is. */}
      <input type="text" name="username" autoComplete="username" value={email ?? ''} readOnly tabIndex={-1} aria-hidden="true" className="sr-only" />
      <Field
        ref={passwordRef}
        label={copy.label}
        name="new-password"
        type={shown ? 'text' : 'password'}
        autoComplete="new-password"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        mono={shown}
        required
        busy={action.pending}
        error={wrong}
        onChange={(event) => {
          setLength(event.target.value.length)
          if (action.error) action.reset()
        }}
        end={<Reveal shown={shown} onChange={setShown} showLabel={copy.show} hideLabel={copy.hide} subject={copy.label} />}
        help={
          <span className={styles.measure} data-fits={length >= PASSWORD_MIN && length <= PASSWORD_MAX ? '' : undefined}>
            <span>{copy.help}</span>
            {length > 0 ? <span className={styles.figure} aria-hidden="true">{length}</span> : null}
          </span>
        }
      />
      <label className={styles.tick} htmlFor={`${id}-others`}>
        <input ref={othersRef} id={`${id}-others`} type="checkbox" defaultChecked />
        <span>{copy.others}</span>
      </label>
      <Said>{wrong ? null : action.error?.message}</Said>
      <SubmitButton pending={action.pending} busyLabel={copy.saving}>{copy.save}</SubmitButton>
    </FormSheet>
  )
}
