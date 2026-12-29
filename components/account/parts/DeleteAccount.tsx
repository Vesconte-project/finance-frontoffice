'use client'

import { useEffect, useRef, useState, type RefObject } from 'react'
import { ChevronDown } from 'lucide-react'
import { buttonClass } from '@/components/ui/Button'
import type { AccountActions, AccountPerson } from '@/lib/account/model'
import { ACCOUNT_COPY } from '@/lib/account/copy'
import { accountDeleteRequest } from '@/lib/account/requests'
import { FormSheet, Said, SubmitButton, useSheet, useSheetAction, type SheetControl } from './Sheet'
import SupportLine from './SupportLine'
import Trigger, { type TriggerProps } from './Trigger'
import styles from './Parts.module.css'

const copy = ACCOUNT_COPY.deletion

/** On a small phone the second tap of a double tap on the row lands on the answer that deletes: it is not taken yet. */
const DOUBLE_TAP_MS = 500

type DeleteAccountProps = TriggerProps & Readonly<{
  person: AccountPerson
  /** The Model Lab is open to this account, or may be: the words then name what it holds. */
  lab: boolean
  /** What the key of the reader's AI goes on doing after it, when this browser is connected. */
  keyGoesOn: string | null
  actions: Pick<AccountActions, 'deleteAccount'>
}>

/** Asks once, says what is not deleted, and closes the account. The 30 days to take it back are the protection, so nothing has to be typed. */
export default function DeleteAccount({ person, lab, keyGoesOn, actions, ...trigger }: DeleteAccountProps) {
  const sheet = useSheet()
  // Held by the row, not by the dialog: closing the dialog does not stop what was asked, and the row says so.
  const action = useSheetAction(sheet)
  // Closed: the browser is on its way to that account's own page, and there is nothing left to press here.
  const busy = action.pending || action.done
  const buttonRef = useRef<HTMLButtonElement>(null)

  async function go() {
    if (action.done) return
    // Asked, and the dialog closed meanwhile: a refusal opens it again, where it was.
    if (await action.run(() => actions.deleteAccount()) === 'error') sheet.back()
  }

  return (
    <>
      <Trigger
        ref={buttonRef}
        part="delete-account"
        about={copy.about}
        opens
        pending={busy && !sheet.open}
        onPress={() => {
          action.reset()
          sheet.show()
        }}
        {...trigger}
      >
        {copy.open}
      </Trigger>
      {sheet.session > 0 ? <DeleteSheet key={sheet.session} sheet={sheet} action={action} busy={busy} onGo={() => void go()} returnFocusRef={buttonRef} person={person} lab={lab} keyGoesOn={keyGoesOn} /> : null}
    </>
  )
}

function DeleteSheet({ sheet, action, busy, onGo, returnFocusRef, person, lab, keyGoesOn }: Pick<DeleteAccountProps, 'person' | 'lab' | 'keyGoesOn'> & Readonly<{
  sheet: SheetControl
  action: ReturnType<typeof useSheetAction>
  busy: boolean
  onGo: () => void
  returnFocusRef: RefObject<HTMLButtonElement | null>
}>) {
  const stayRef = useRef<HTMLButtonElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), DOUBLE_TAP_MS)
    return () => window.clearTimeout(timer)
  }, [])

  // The same press would only be refused again, so it goes, and the focus it held moves to the way out.
  const final = action.error?.reason === 'refused'
  useEffect(() => {
    if (final) stayRef.current?.focus()
  }, [final])

  return (
    <FormSheet
      name="delete-account"
      sheet={sheet}
      attempt={action.attempt}
      returnFocusRef={returnFocusRef}
      startsAtTitle
      title={copy.title}
      lead={<>{lab ? copy.lineLab : copy.line}{keyGoesOn ? <>{' '}<br />{copy.disconnects} {keyGoesOn}</> : null}</>}
      onSubmit={onGo}
    >
      <details className={styles.keeps}>
        <summary>
          {copy.keeps}
          <ChevronDown size={18} strokeWidth={1.5} aria-hidden="true" />
        </summary>
        <dl className={styles.facts}>
          {copy.kept.filter((fact) => lab || !fact.lab).map((fact) => (
            <div key={fact.key}>
              <dt>{fact.label}</dt>
              <dd>{fact.line}</dd>
            </div>
          ))}
        </dl>
      </details>
      <div className={styles.answers} style={ready ? undefined : { pointerEvents: 'none' }}>
        <Said>{action.error ? <SupportLine href={accountDeleteRequest(person.id).href}>{action.error.message}</SupportLine> : null}</Said>
        {final ? null : <SubmitButton pending={busy} busyLabel={copy.going}>{copy.go}</SubmitButton>}
        {/* Once it is asked this answer is no longer true, so it cannot be given. */}
        <button
          ref={stayRef}
          type="button"
          className={buttonClass({ variant: 'secondary', size: 'md' })}
          aria-disabled={busy || undefined}
          onClick={() => {
            if (!busy) sheet.close()
          }}
        >
          {final ? copy.close : copy.stay}
        </button>
      </div>
    </FormSheet>
  )
}
