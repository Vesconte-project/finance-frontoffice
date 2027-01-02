'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode, type Ref, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { CircleAlert, Loader2, RotateCcw } from 'lucide-react'
import { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import Input from '@/components/ui/Input'
import PromptPanel from '@/components/ui/PromptPanel'
import type { ActionResult } from '@/lib/account/model'
import { stateCopy, type StateId, type StateParams } from '@/lib/state-copy'
import { cn } from '@/lib/utils'
import { useFocusAfterRemoval } from './focus'
import { useStepAside } from './identityCheck'
import { NEVER_OPENED, closedBy, pressed, reopenedBy, type SheetState } from './session'
import type { SavedAbout } from './saved'
import { useAccountAction } from './useAccountAction'
import styles from './Parts.module.css'

/* The frame and the pieces every account dialog is made of. Not exported by `index.ts`. */

/** `session` is the key of the content, so each opening starts clean. */
export type SheetControl = SheetState & Readonly<{
  /** Opens it. While the last opening still waits for its answer it is that one again, as it was left: false. */
  show(): boolean
  /** Closes the opening this control was drawn for, and no later one. */
  close(): void
  /** Opens that same one again as it was left, for an answer that arrives after the reader closed it. */
  back(): void
  /** An act began in it. Returns what to call when it is answered. */
  begin(): () => void
}>

export function useSheet(): SheetControl {
  const [state, setState] = useState<SheetState>(NEVER_OPENED)
  const waiting = useRef(0)
  const { session } = state
  const show = useCallback(() => {
    const again = waiting.current > 0
    setState((now) => pressed(now, again))
    return !again
  }, [])
  const begin = useCallback(() => {
    waiting.current += 1
    return () => { waiting.current -= 1 }
  }, [])
  const close = useCallback(() => setState((now) => closedBy(now, session)), [session])
  const back = useCallback(() => setState((now) => reopenedBy(now, session)), [session])
  return useMemo(() => ({ ...state, show, close, back, begin }), [state, show, close, back, begin])
}

/** The account action of a dialog: until it is answered, the control that opens the dialog opens this same one. `carried`: see `useAccountAction`. */
export function useSheetAction({ begin }: Pick<SheetControl, 'begin'>, carried?: Parameters<typeof useAccountAction>[0]): ReturnType<typeof useAccountAction> {
  const action = useAccountAction(carried)
  const { run } = action
  const runHere = useCallback<typeof run>(async (...args) => {
    const end = begin()
    try {
      return await run(...args)
    } finally {
      end()
    }
  }, [begin, run])
  return { ...action, run: runHere }
}

type FrameProps = Readonly<{
  sheet: SheetControl
  /** The press being answered (`useAccountAction().attempt`): the frame steps aside for an identity check. */
  attempt: number | null
  labelledBy: string
  describedBy?: string
  initialFocusRef?: RefObject<HTMLElement | null>
  returnFocusRef: RefObject<HTMLElement | null>
  name: string
  children: ReactNode
}>

/**
 * The site's Dialog, made safe to open from inside any row: it stands in the page's body, so no style
 * of the row reaches it and a row that moves (a phone turned on its side) does not take it out of the
 * browser's top layer. It is left out of click capture and gives way to an identity check.
 * It is drawn only after a press, so there is always a body to stand in.
 */
function Frame({ sheet, attempt, labelledBy, describedBy, initialFocusRef, returnFocusRef, name, children }: FrameProps) {
  const aside = useStepAside(attempt)

  // Answered while it stood aside: the dialog never opens again, so it cannot give the focus back itself.
  const stood = useRef(false)
  useEffect(() => {
    if (aside) stood.current = true
    else if (stood.current) {
      stood.current = false
      if (!sheet.open) returnFocusRef.current?.focus()
    }
  }, [aside, sheet.open, returnFocusRef])

  return createPortal(
    <Dialog
      open={sheet.open && !aside}
      onClose={() => {
        if (!aside) sheet.close()
      }}
      labelledBy={labelledBy}
      describedBy={describedBy}
      initialFocusRef={initialFocusRef}
      returnFocusRef={aside ? undefined : returnFocusRef}
      className={cn(styles.dialog, 'analytics-ignore')}
    >
      <div data-account-dialog={name}>
        {children}
      </div>
    </Dialog>,
    document.body,
  )
}

type FormSheetProps = Omit<FrameProps, 'labelledBy' | 'describedBy'> & Readonly<{
  title: string
  /** What the form is about, in the reader's own words: the address, the provider. */
  subject?: ReactNode
  /** What the reader must know before they answer. It is the dialog's own words, so it is read with the title. */
  lead?: ReactNode
  /** Drawn before the title: the two-step mark of an added email. */
  mark?: ReactNode
  /** A dialog with more to read than to fill in starts at its title: a phone scrolls to whatever has the focus. */
  startsAtTitle?: boolean
  onSubmit: () => void
}>

/** A form in a dialog: title, fields, one action the width of the form. The dialog's own ✕ closes it. */
export function FormSheet({ title, subject, lead, mark, startsAtTitle = false, initialFocusRef, onSubmit, children, ...frame }: FormSheetProps) {
  const id = useId()
  const titleRef = useRef<HTMLHeadingElement>(null)
  return (
    <Frame {...frame} initialFocusRef={startsAtTitle ? titleRef : initialFocusRef} labelledBy={`${id}-title`} describedBy={lead ? `${id}-lead` : subject ? `${id}-subject` : undefined}>
      <div className={styles.sheet}>
        <header className={styles.head}>
          {mark}
          <h2 ref={titleRef} id={`${id}-title`} className={styles.title} tabIndex={startsAtTitle ? -1 : undefined}>{title}</h2>
          {subject ? <p id={`${id}-subject`} className={styles.subject}>{subject}</p> : null}
        </header>
        {lead ? <p id={`${id}-lead`} className={styles.lead}>{lead}</p> : null}
        <form
          className={styles.form}
          noValidate
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault()
            onSubmit()
          }}
        >
          {children}
        </form>
      </div>
    </Frame>
  )
}

type FieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id' | 'ref'> & Readonly<{
  ref?: Ref<HTMLInputElement>
  label: string
  help?: ReactNode
  error?: string | null
  /** The form is being answered: what is typed now would be lost with it, so nothing can be. */
  busy: boolean
  /** Figures, addresses and keys are set in the mono face. */
  mono?: boolean
  /** A control inside the field, at its end. */
  end?: ReactNode
  /** The id of words elsewhere in the form that the reader needs before writing here. */
  alsoDescribedBy?: string
}>

/** One line under the field: what it wants, or what is wrong with it. */
export function Field({ ref, label, help, error, busy, mono = false, end, alsoDescribedBy, className, ...input }: FieldProps) {
  const id = useId()
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>{label}</label>
      <div className={styles.control}>
        <PlainInput
          ref={ref}
          id={id}
          className={cn(styles.input, mono && styles.mono, end ? styles.withEnd : null, className)}
          readOnly={busy}
          aria-invalid={error ? true : undefined}
          aria-describedby={[error ? `${id}-error` : help ? `${id}-help` : null, alsoDescribedBy].filter(Boolean).join(' ') || undefined}
          {...input}
        />
        {end}
      </div>
      {error ? <Finding id={`${id}-error`}>{error}</Finding> : null}
      {help && !error ? <div id={`${id}-help`} className={styles.help}>{help}</div> : null}
    </div>
  )
}

/** The site's Input, which passes a ref through to its element. */
function PlainInput(props: React.InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return <Input {...props} />
}

/**
 * What is wrong with one field. Ink, not red: nothing is lost. An alert, because the focus is often in
 * the field already, and a description that changes under the focus is not read.
 */
export function Finding({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className={styles.finding}>
      <CircleAlert size={15} strokeWidth={1.75} aria-hidden="true" />
      <span>{children}</span>
    </p>
  )
}

/** What happened to the whole form, read politely inside the dialog: outside it nothing is read while it is open. */
export function Said({ id, children }: { id?: string; children?: ReactNode }) {
  return (
    <div id={id} role="status" aria-live="polite" className={styles.said} data-account-said-here="">
      {children ? (
        <p className={styles.finding}>
          <CircleAlert size={15} strokeWidth={1.75} aria-hidden="true" />
          <span>{children}</span>
        </p>
      ) : null}
    </div>
  )
}

export function SubmitButton({ ref, describedBy, pending, busyLabel, children }: { ref?: Ref<HTMLButtonElement>; describedBy?: string; pending: boolean; busyLabel: string; children: ReactNode }) {
  return (
    <button
      ref={ref}
      type="submit"
      className={cn(buttonClass({ variant: 'primary', size: 'md' }), styles.submit)}
      aria-describedby={describedBy}
      aria-disabled={pending || undefined}
      aria-busy={pending || undefined}
    >
      {pending ? <Loader2 size={16} strokeWidth={1.75} className={styles.turning} aria-hidden="true" /> : null}
      {pending ? busyLabel : children}
    </button>
  )
}

/** The dialogs of the account page in `lib/state-copy.ts`: a question before an act, and a press that was refused. */
type ConfirmState = Extract<StateId, `account.${string}-confirm`>
export type NoticeState = Extract<StateId, `account.${string}.failed` | 'account.google.no-password'>

type ConfirmProps = Readonly<{
  sheet: SheetControl
  state: ConfirmState
  params?: StateParams
  returnFocusRef: RefObject<HTMLElement | null>
  act: () => Promise<ActionResult>
  /** Announced once it went through. */
  said: string
  /** Said after the state's own sentence. */
  more?: ReactNode
  /** What it was about, for `JustSaved`. */
  saved?: SavedAbout
  failedText?: string
}>

/** The question before an act that closes a way in. The safe answer has the focus. */
export function ConfirmSheet({ sheet, state, params, returnFocusRef, act, said, more, saved, failedText }: ConfirmProps) {
  const id = useId()
  const copy = stateCopy(state, params)
  const action = useSheetAction(sheet)
  const keepRef = useRef<HTMLButtonElement>(null)
  const place = useFocusAfterRemoval(returnFocusRef)

  async function go() {
    place.hold()
    const outcome = await action.run(act, { said, saved, failedText })
    if (outcome === 'done') sheet.close()
    else if (outcome !== 'ignored') place.release()
    if (outcome === 'error') sheet.back()
  }

  return (
    <Frame sheet={sheet} attempt={action.attempt} labelledBy={`${id}-title`} describedBy={copy.description ? `${id}-line` : undefined} initialFocusRef={keepRef} returnFocusRef={returnFocusRef} name={copy.id}>
      <PromptPanel
        status={copy.status}
        statusLabel={copy.statusLabel}
        section={copy.section}
        title={copy.title}
        titleId={`${id}-title`}
        description={more ? <>{copy.description} {more}</> : copy.description}
        descriptionId={`${id}-line`}
        actions={
          <div className={styles.answers}>
            <Said>{action.error?.message}</Said>
            <button
              type="button"
              className={cn(buttonClass({ variant: 'primary', size: 'md' }), styles.submit)}
              aria-disabled={action.pending || undefined}
              aria-busy={action.pending || undefined}
              onClick={() => void go()}
              data-account-confirm=""
            >
              {action.pending ? <Loader2 size={16} strokeWidth={1.75} className={styles.turning} aria-hidden="true" /> : null}
              {copy.primary}
            </button>
            {/* Once the act is under way this answer is no longer true, so it cannot be given. */}
            <button
              ref={keepRef}
              type="button"
              className={buttonClass({ variant: 'secondary', size: 'md' })}
              aria-disabled={action.pending || undefined}
              onClick={() => {
                if (!action.pending) sheet.close()
              }}
            >
              {copy.secondary}
            </button>
          </div>
        }
      />
    </Frame>
  )
}

/** What stopped a press: one that failed, with the same press again, or one that needs something first. */
export function NoticeSheet({ sheet, state, detail, returnFocusRef, onGo }: Readonly<{
  sheet: SheetControl
  state: NoticeState
  /** In place of the state's own sentence: the server's, or the limit it met. The title still says what is not done. */
  detail?: string | null
  returnFocusRef: RefObject<HTMLElement | null>
  /** The panel's one action. The dialog has closed by then. */
  onGo: () => void
}>) {
  const id = useId()
  const copy = stateCopy(state)
  const goRef = useRef<HTMLButtonElement>(null)
  const line = detail ?? copy.description
  return (
    <Frame sheet={sheet} attempt={null} labelledBy={`${id}-title`} describedBy={line ? `${id}-line` : undefined} initialFocusRef={goRef} returnFocusRef={returnFocusRef} name={copy.id}>
      <PromptPanel
        status={copy.status}
        statusLabel={copy.statusLabel}
        section={copy.section}
        title={copy.title}
        titleId={`${id}-title`}
        description={line}
        descriptionId={`${id}-line`}
        actions={
          <button
            ref={goRef}
            type="button"
            className={cn(buttonClass({ variant: 'primary', size: 'md' }), 'gap-2')}
            onClick={() => {
              sheet.close()
              onGo()
            }}
          >
            {/* The same press again, except where something else has to come first. */}
            {state === 'account.google.no-password' ? null : <RotateCcw size={15} aria-hidden="true" />}
            {copy.primary}
          </button>
        }
      />
    </Frame>
  )
}
