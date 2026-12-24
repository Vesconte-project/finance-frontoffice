'use client'

import { useCallback, useEffect, useId, useRef, useState, type RefObject } from 'react'
import type { AccountActions, AccountEmail, AccountPerson, ActionRefusal, ActionResult } from '@/lib/account/model'
import { ACCOUNT_COPY, fillCopy } from '@/lib/account/copy'
import { CODE_LENGTH, codeDigits, emailOptions, emailProblem, findEmail } from '@/lib/account/facts'
import CodeField from './CodeField'
import { codeWentTo, secondsToWait } from './codes'
import { useFocusAfterRemoval } from './focus'
import PressButton from './PressButton'
import { ConfirmSheet, Field, FormSheet, Said, SubmitButton, useSheet, useSheetAction, type SheetControl } from './Sheet'
import Trigger, { type TriggerLook, type TriggerProps } from './Trigger'
import { refusalError } from './useAccountAction'
import styles from './Parts.module.css'

const copy = ACCOUNT_COPY.email

type Opened = Readonly<{ sheet: SheetControl; returnFocusRef: RefObject<HTMLButtonElement | null> }>

/* ---------- Add: the address, then its code ---------- */

type EmailAddDialogProps = TriggerProps & Readonly<{
  /** The addresses the account has: one added before and never verified gets a new code. */
  person: Pick<AccountPerson, 'emails'>
  actions: Pick<AccountActions, 'addEmail' | 'sendCode' | 'verifyEmail'>
}>

export function EmailAddDialog({ person, actions, ...trigger }: EmailAddDialogProps) {
  const sheet = useSheet()
  const buttonRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      <Trigger ref={buttonRef} part="email-add" opens onPress={sheet.show} {...trigger}>{copy.add}</Trigger>
      {sheet.session > 0 ? <EmailAddSheet key={sheet.session} sheet={sheet} returnFocusRef={buttonRef} person={person} actions={actions} /> : null}
    </>
  )
}

/** The address a code went to, and the id that verifies it: the account may not list it yet. */
type SentTo = Readonly<{ id: string; address: string }>

function EmailAddSheet({ sheet, returnFocusRef, person, actions }: Opened & Pick<EmailAddDialogProps, 'person' | 'actions'>) {
  const [sentTo, setSentTo] = useState<SentTo | null>(null)
  if (sentTo === null) return <AddressStep sheet={sheet} returnFocusRef={returnFocusRef} person={person} actions={actions} name="email-add" title={copy.addTitle} onSent={setSentTo} />
  return (
    <CodeStep
      sheet={sheet}
      returnFocusRef={returnFocusRef}
      title={copy.codeTitle}
      step={2}
      address={sentTo.address}
      id={sentTo.id}
      send={() => actions.sendCode(sentTo.id)}
      verify={(code) => actions.verifyEmail(sentTo.id, code)}
    />
  )
}

/* ---------- Change: the address, its code, and it takes the primary one's place ---------- */

type EmailChangeDialogProps = TriggerProps & Readonly<{
  person: Pick<AccountPerson, 'emails'>
  actions: Pick<AccountActions, 'addEmail' | 'sendCode' | 'verifyEmail' | 'makePrimary'>
}>

/** The address before it stays on the account, with its own verbs: a change never closes a way in. */
function EmailChangeDialog({ person, actions, ...trigger }: EmailChangeDialogProps) {
  const sheet = useSheet()
  const buttonRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      <Trigger ref={buttonRef} part="email-change" opens onPress={sheet.show} {...trigger}>{copy.change}</Trigger>
      {sheet.session > 0 ? <EmailChangeSheet key={sheet.session} sheet={sheet} returnFocusRef={buttonRef} person={person} actions={actions} /> : null}
    </>
  )
}

function EmailChangeSheet({ sheet, returnFocusRef, person, actions }: Opened & Pick<EmailChangeDialogProps, 'person' | 'actions'>) {
  const [sentTo, setSentTo] = useState<SentTo | null>(null)
  // The code was right and only the change was refused: the code is spent, so the change is asked for alone.
  const [refused, setRefused] = useState<ActionRefusal | null>(null)
  if (sentTo === null) {
    return <AddressStep sheet={sheet} returnFocusRef={returnFocusRef} person={person} actions={actions} name="email-change" title={copy.changeTitle} use={actions.makePrimary} onSent={setSentTo} />
  }
  if (refused) return <PrimaryStep sheet={sheet} returnFocusRef={returnFocusRef} sentTo={sentTo} refused={refused} actions={actions} />
  return (
    <CodeStep
      sheet={sheet}
      returnFocusRef={returnFocusRef}
      title={copy.codeTitle}
      step={2}
      address={sentTo.address}
      id={sentTo.id}
      send={() => actions.sendCode(sentTo.id)}
      verify={async (code) => {
        const checked = await actions.verifyEmail(sentTo.id, code)
        if (!checked.ok) return checked
        const made = await actions.makePrimary(sentTo.id)
        if (!made.ok) setRefused(made)
        return made
      }}
      said={copy.madePrimary}
    />
  )
}

/** The address is verified and on the account; it only has to take the primary one's place. */
function PrimaryStep({ sheet, returnFocusRef, sentTo, refused, actions }: Opened & Readonly<{ sentTo: SentTo; refused: ActionRefusal; actions: Pick<AccountActions, 'makePrimary'> }>) {
  const action = useSheetAction(sheet, refusalError(refused))
  const buttonRef = useRef<HTMLButtonElement>(null)
  const saidId = useId()

  // The code's field had the focus and is gone. The button is described by what was refused: a line born with its words is not always read.
  useEffect(() => {
    buttonRef.current?.focus()
  }, [])

  async function submit() {
    const outcome = await action.run(() => actions.makePrimary(sentTo.id), { said: copy.madePrimary, saved: { topic: 'email', id: sentTo.id } })
    if (outcome === 'done') sheet.close()
    if (outcome === 'error') sheet.back()
  }

  return (
    <FormSheet name="email-primary" sheet={sheet} attempt={action.attempt} returnFocusRef={returnFocusRef} initialFocusRef={buttonRef} title={copy.verified} mark={<Steps now={2} />} subject={<span className={styles.address}>{sentTo.address}</span>} onSubmit={() => void submit()}>
      <Said id={saidId}>{action.error?.message}</Said>
      <SubmitButton ref={buttonRef} describedBy={action.error ? saidId : undefined} pending={action.pending} busyLabel={copy.makingPrimary}>{copy.makePrimary}</SubmitButton>
    </FormSheet>
  )
}

type AddressStepProps = Opened & Pick<EmailAddDialogProps, 'person' | 'actions'> & Readonly<{
  name: string
  title: string
  /** What to do with an address the account already has and verified. Without it, that address is refused. */
  use?: (emailId: string) => Promise<ActionResult>
  onSent: (sentTo: SentTo) => void
}>

function AddressStep({ sheet, returnFocusRef, person, actions, name, title, use, onSent }: AddressStepProps) {
  const action = useSheetAction(sheet)
  const addressRef = useRef<HTMLInputElement>(null)
  const wrong = action.error?.field === 'email' ? action.error.message : null
  // The address typed so far is one of the account's own and needs no code: the button and the line say so.
  const [typed, setTyped] = useState('')
  const verifiedAs = (address: string) => {
    const known = findEmail(person, address)
    return use && known?.verified && !known.primary ? known.id : null
  }
  const ready = verifiedAs(typed) !== null

  async function send() {
    const address = addressRef.current?.value.trim() ?? ''
    const known = findEmail(person, address)
    const usable = verifiedAs(address)
    if (use && usable) {
      const outcome = await action.run(() => use(usable), { said: copy.madePrimary, saved: { topic: 'email', id: usable } })
      if (outcome === 'done') sheet.close()
      if (outcome === 'error') {
        sheet.back()
        addressRef.current?.focus()
      }
      return
    }
    // The primary address itself is no change, verified or not.
    const problem = use && known?.primary ? copy.alreadyYours : emailProblem(address, person)
    if (problem) {
      action.refuse('email', problem)
      addressRef.current?.focus()
      return
    }
    // Added before and never verified: only the code is missing, and one sent a moment ago still counts.
    let id = known?.id ?? null
    if (id && secondsToWait(address) > 0) return onSent({ id, address })
    const outcome = await action.run(async () => {
      if (id) return actions.sendCode(id)
      const added = await actions.addEmail(address)
      if (added.ok) id = added.emailId
      return added
    })
    if (outcome === 'done' && id) {
      codeWentTo(address)
      onSent({ id, address })
    }
    if (outcome === 'error') {
      sheet.back()
      addressRef.current?.focus()
    }
  }

  return (
    <FormSheet name={name} sheet={sheet} attempt={action.attempt} returnFocusRef={returnFocusRef} initialFocusRef={addressRef} title={title} mark={<Steps now={1} />} onSubmit={() => void send()}>
      <Field ref={addressRef} label={copy.address} name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} required busy={action.pending} error={wrong} help={ready ? copy.noCode : copy.addressHelp} onChange={(event) => { setTyped(event.target.value); if (action.error) action.reset() }} />
      <Said>{wrong ? null : action.error?.message}</Said>
      <SubmitButton pending={action.pending} busyLabel={ready ? copy.makingPrimary : copy.sending}>{ready ? copy.makePrimary : copy.sendCode}</SubmitButton>
    </FormSheet>
  )
}

/** Two joined nodes: where the reader is, in the site's own drawing. */
function Steps({ now }: { now: 1 | 2 }) {
  return (
    <span className={styles.steps} data-now={now}>
      <i aria-hidden="true" />
      <i aria-hidden="true" />
      <span className="sr-only">{fillCopy(copy.step, { step: now })}</span>
    </span>
  )
}

/* ---------- Verify: the code alone ---------- */

type EmailVerifyDialogProps = TriggerProps & Readonly<{
  email: AccountEmail
  actions: Pick<AccountActions, 'sendCode' | 'verifyEmail'>
}>

/** Opening it sends the code, unless one went to this address a moment ago. */
function EmailVerifyDialog({ email, actions, ...trigger }: EmailVerifyDialogProps) {
  const sheet = useSheet()
  const buttonRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      <Trigger ref={buttonRef} part="email-verify" about={email.address} opens onPress={sheet.show} {...trigger}>{copy.verify}</Trigger>
      {sheet.session > 0 ? (
        <CodeStep
          key={sheet.session}
          sheet={sheet}
          returnFocusRef={buttonRef}
          title={copy.verifyTitle}
          address={email.address}
          id={email.id}
          send={() => actions.sendCode(email.id)}
          verify={(code) => actions.verifyEmail(email.id, code)}
        />
      ) : null}
    </>
  )
}

function CodeStep({ sheet, returnFocusRef, title, step, id, address, send, verify, said = copy.verified }: Opened & Readonly<{
  title: string
  step?: 2
  id: string
  address: string
  send: () => Promise<ActionResult>
  verify: (code: string) => Promise<ActionResult>
  /** Said when it goes through. */
  said?: string
}>) {
  const check = useSheetAction(sheet)
  const sending = useSheetAction(sheet)
  // Verifying takes away the button that opened this; the row's next verb has the focus.
  const place = useFocusAfterRemoval(returnFocusRef, '[data-account-part="email-primary"]')
  const codeRef = useRef<HTMLInputElement>(null)
  // Read from when the last code went, not counted from the opening: 0 sends one now.
  const [wait, setWait] = useState(() => secondsToWait(address))
  const [again, setAgain] = useState(false)
  const wrong = check.error?.field === 'code' ? check.error.message : null

  const waiting = wait > 0
  useEffect(() => {
    if (!waiting) return
    const tick = window.setInterval(() => setWait(secondsToWait(address)), 500)
    return () => window.clearInterval(tick)
  }, [waiting, address])

  // The step before had the focus; its field is gone.
  useEffect(() => {
    codeRef.current?.focus()
  }, [])

  const runSend = sending.run
  const sendCode = useCallback(async (repeated: boolean) => {
    setAgain(false)
    const outcome = await runSend(send, { failedText: copy.notSent })
    if (outcome !== 'done') return
    codeWentTo(address)
    setWait(secondsToWait(address))
    setAgain(repeated)
    // `send` is a new function on every render; the code goes to the address the sheet was opened for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runSend, address])

  const first = useRef(!waiting)
  useEffect(() => {
    if (!first.current) return
    first.current = false
    void sendCode(false)
  }, [sendCode])

  async function submit() {
    const code = codeDigits(codeRef.current?.value ?? '')
    if (code.length < CODE_LENGTH) {
      check.refuse('code', copy.incomplete)
      codeRef.current?.focus()
      return
    }
    place.hold()
    const outcome = await check.run(() => verify(code), { said, saved: { topic: 'email', id } })
    if (outcome === 'done') sheet.close()
    else if (outcome !== 'ignored') place.release()
    if (outcome === 'error') {
      sheet.back()
      codeRef.current?.focus()
    }
  }

  const general = wrong ? null : check.error?.message ?? sending.error?.message
  return (
    <FormSheet
      name={step ? 'email-code' : 'email-verify'}
      sheet={sheet}
      attempt={check.attempt ?? sending.attempt}
      returnFocusRef={returnFocusRef}
      initialFocusRef={codeRef}
      title={title}
      mark={step ? <Steps now={step} /> : undefined}
      // The last code was not sent: only the address stands, and the line under the field says why.
      subject={<>{sending.pending ? `${copy.codeSending} ` : sending.error ? null : `${copy.codeSent} `}<span className={styles.address}>{address}</span></>}
      onSubmit={() => void submit()}
    >
      <CodeField ref={codeRef} busy={check.pending} error={wrong} onChange={() => { if (check.error) check.reset() }} />
      <Said>{general}</Said>
      <SubmitButton pending={check.pending} busyLabel={copy.verifying}>{copy.verifySubmit}</SubmitButton>
      <div className={styles.again}>
        <button
          type="button"
          className={styles.text}
          aria-disabled={sending.pending || check.pending || waiting || undefined}
          aria-busy={sending.pending || undefined}
          onClick={() => {
            if (!sending.pending && !check.pending && !waiting) void sendCode(true)
          }}
        >
          {copy.again}
        </button>
        {waiting ? <span className={styles.figure} aria-hidden="true">{wait} s</span> : null}
        <span role="status" aria-live="polite" className={styles.sentAgain}>{again ? copy.sentAgain : null}</span>
      </div>
    </FormSheet>
  )
}

/* ---------- One address in the list ---------- */

type EmailActionsProps = Readonly<{
  email: AccountEmail
  person: Pick<AccountPerson, 'emails'>
  actions: Pick<AccountActions, 'addEmail' | 'sendCode' | 'verifyEmail' | 'makePrimary' | 'removeEmail'>
  look?: TriggerLook
}>

/** The verbs an address has now, in one group: Verify, Change email, Make primary, Remove. Every address has one or more. */
export function EmailActions({ email, person, actions, look = 'ghost' }: EmailActionsProps) {
  const can = emailOptions(email)
  return (
    <span className={styles.group} data-account-part="email-actions">
      {can.verify ? <EmailVerifyDialog email={email} actions={actions} look={look} /> : null}
      {can.change ? <EmailChangeDialog person={person} actions={actions} look={look} /> : null}
      {can.makePrimary ? (
        <PressButton part="email-primary" about={email.address} successor='[data-account-part="email-change"]' act={() => actions.makePrimary(email.id)} said={copy.madePrimary} saved={{ topic: 'email', id: email.id }} failed="account.primary.failed" look={look}>
          {copy.makePrimary}
        </PressButton>
      ) : null}
      {can.remove ? <EmailRemove email={email} actions={actions} look={look} /> : null}
    </span>
  )
}

function EmailRemove({ email, actions, ...trigger }: TriggerProps & Readonly<{ email: AccountEmail; actions: Pick<AccountActions, 'removeEmail'> }>) {
  const sheet = useSheet()
  const buttonRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      <Trigger ref={buttonRef} part="email-remove" about={email.address} opens onPress={sheet.show} {...trigger}>{copy.remove}</Trigger>
      {sheet.session > 0 ? (
        <ConfirmSheet
          key={sheet.session}
          sheet={sheet}
          state={email.verified ? 'account.email.remove-confirm' : 'account.email.remove-unverified-confirm'}
          params={{ name: email.address }}
          returnFocusRef={buttonRef}
          act={() => actions.removeEmail(email.id)}
          said={copy.removed}
          saved={{ topic: 'email', id: email.id }}
            />
      ) : null}
    </>
  )
}
