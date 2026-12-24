'use client'

import { useRef, type RefObject } from 'react'
import type { AccountActions, AccountPerson } from '@/lib/account/model'
import { ACCOUNT_COPY } from '@/lib/account/copy'
import { Field, FormSheet, Said, SubmitButton, useSheet, useSheetAction, type SheetControl } from './Sheet'
import Trigger, { type TriggerProps } from './Trigger'

const copy = ACCOUNT_COPY.name

type NameDialogProps = TriggerProps & Readonly<{
  person: Pick<AccountPerson, 'firstName' | 'lastName'>
  actions: Pick<AccountActions, 'saveName'>
}>

export default function NameDialog({ person, actions, ...trigger }: NameDialogProps) {
  const sheet = useSheet()
  const buttonRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      <Trigger ref={buttonRef} part="name" opens onPress={sheet.show} {...trigger}>{copy.edit}</Trigger>
      {sheet.session > 0 ? <NameSheet key={sheet.session} sheet={sheet} returnFocusRef={buttonRef} person={person} actions={actions} /> : null}
    </>
  )
}

function NameSheet({ sheet, returnFocusRef, person, actions }: Pick<NameDialogProps, 'person' | 'actions'> & {
  sheet: SheetControl
  returnFocusRef: RefObject<HTMLButtonElement | null>
}) {
  const action = useSheetAction(sheet)
  const firstRef = useRef<HTMLInputElement>(null)
  const lastRef = useRef<HTMLInputElement>(null)
  const wrong = action.error?.field === 'name' ? action.error.message : null

  const forget = () => {
    if (action.error) action.reset()
  }

  async function save() {
    const firstName = firstRef.current?.value.trim() ?? ''
    const lastName = lastRef.current?.value.trim() ?? ''
    // Nothing changed: nothing to send.
    if (firstName === person.firstName.trim() && lastName === person.lastName.trim()) return sheet.close()
    const outcome = await action.run(() => actions.saveName({ firstName, lastName }), { said: copy.saved, saved: { topic: 'name' } })
    if (outcome === 'done') sheet.close()
    if (outcome === 'error') {
      sheet.back()
      firstRef.current?.focus()
    }
  }

  return (
    <FormSheet name="name" sheet={sheet} attempt={action.attempt} returnFocusRef={returnFocusRef} initialFocusRef={firstRef} title={copy.title} onSubmit={() => void save()}>
      <Field ref={firstRef} label={copy.first} name="given-name" autoComplete="given-name" defaultValue={person.firstName} busy={action.pending} error={wrong} onChange={forget} />
      <Field ref={lastRef} label={copy.last} name="family-name" autoComplete="family-name" defaultValue={person.lastName} busy={action.pending} aria-invalid={wrong ? true : undefined} onChange={forget} />
      <Said>{wrong ? null : action.error?.message}</Said>
      <SubmitButton pending={action.pending} busyLabel={copy.saving}>{copy.save}</SubmitButton>
    </FormSheet>
  )
}
