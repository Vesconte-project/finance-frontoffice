'use client'

import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { Loader2 } from 'lucide-react'
import { buttonClass } from '@/components/ui/Button'
import type { AccountActions, AccountPerson } from '@/lib/account/model'
import { ACCOUNT_COPY } from '@/lib/account/copy'
import { PHOTO_TYPES, photoProblem } from '@/lib/account/facts'
import { cn } from '@/lib/utils'
import Avatar from './Avatar'
import { Finding, FormSheet, Said, useSheet, useSheetAction, type SheetControl } from './Sheet'
import Trigger, { type TriggerProps } from './Trigger'
import styles from './Parts.module.css'

const copy = ACCOUNT_COPY.photo

type PhotoButtonProps = TriggerProps & Readonly<{
  person: Pick<AccountPerson, 'name' | 'emails' | 'photoUrl'>
  actions: Pick<AccountActions, 'savePhoto'>
}>

export default function PhotoButton({ person, actions, ...trigger }: PhotoButtonProps) {
  const sheet = useSheet()
  const buttonRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      <Trigger ref={buttonRef} part="photo" opens onPress={sheet.show} {...trigger}>{person.photoUrl ? copy.change : copy.add}</Trigger>
      {sheet.session > 0 ? <PhotoSheet key={sheet.session} sheet={sheet} returnFocusRef={buttonRef} person={person} actions={actions} /> : null}
    </>
  )
}

/** The photo as it will be cut, before it is saved: chosen here, checked here, sent only on Save. */
function PhotoSheet({ sheet, returnFocusRef, person, actions }: Pick<PhotoButtonProps, 'person' | 'actions'> & {
  sheet: SheetControl
  returnFocusRef: RefObject<HTMLButtonElement | null>
}) {
  const findingId = useId()
  const action = useSheetAction(sheet)
  const fileRef = useRef<HTMLInputElement>(null)
  const mainRef = useRef<HTMLButtonElement>(null)
  const [chosen, setChosen] = useState<Readonly<{ file: File; url: string }> | null>(null)
  const [removing, setRemoving] = useState(false)
  const wrong = action.error?.field === 'photo' ? action.error.message : null

  useEffect(() => () => {
    if (chosen) URL.revokeObjectURL(chosen.url)
  }, [chosen])

  function pick(file: File | undefined) {
    // The same file can be chosen twice in a row, so the control forgets it.
    if (fileRef.current) fileRef.current.value = ''
    if (!file) return
    const problem = photoProblem(file)
    if (problem) return action.refuse('photo', problem)
    action.reset()
    setChosen({ file, url: URL.createObjectURL(file) })
    mainRef.current?.focus()
  }

  async function send(file: File | null) {
    setRemoving(file === null)
    const outcome = await action.run(() => actions.savePhoto(file), { said: file ? copy.saved : copy.removed, saved: { topic: 'photo' } })
    if (outcome === 'done') sheet.close()
    if (outcome === 'error') sheet.back()
  }

  const choose = () => {
    if (!action.pending) fileRef.current?.click()
  }

  return (
    <FormSheet
      name="photo"
      sheet={sheet}
      attempt={action.attempt}
      returnFocusRef={returnFocusRef}
      initialFocusRef={mainRef}
      title={copy.title}
      onSubmit={() => {
        if (chosen) void send(chosen.file)
        else choose()
      }}
    >
      <div className={styles.photo}>
        <Avatar person={chosen ? { ...person, photoUrl: chosen.url } : person} size={96} />
        <div className={styles.photoWords}>
          {wrong ? <Finding id={findingId}>{wrong}</Finding> : <p className={styles.help}>{copy.help}</p>}
        </div>
      </div>
      <input ref={fileRef} type="file" accept={PHOTO_TYPES.join(',')} hidden tabIndex={-1} aria-label={copy.choose} onChange={(event) => pick(event.target.files?.[0])} />
      <Said>{wrong ? null : action.error?.message}</Said>
      <div className={styles.answers}>
        <button
          ref={mainRef}
          type="submit"
          className={cn(buttonClass({ variant: 'primary', size: 'md' }), styles.submit)}
          aria-disabled={action.pending || undefined}
          aria-busy={(action.pending && !removing) || undefined}
          aria-describedby={wrong ? findingId : undefined}
        >
          {action.pending && !removing ? <Loader2 size={16} strokeWidth={1.75} className={styles.turning} aria-hidden="true" /> : null}
          {chosen ? (action.pending && !removing ? copy.saving : copy.save) : copy.choose}
        </button>
        {chosen ? (
          <button type="button" className={buttonClass({ variant: 'secondary', size: 'md' })} onClick={choose} aria-disabled={action.pending || undefined}>{copy.another}</button>
        ) : person.photoUrl ? (
          <button
            type="button"
            className={cn(buttonClass({ variant: 'secondary', size: 'md' }), 'gap-2')}
            onClick={() => void send(null)}
            aria-disabled={action.pending || undefined}
            aria-busy={(action.pending && removing) || undefined}
          >
            {action.pending && removing ? <Loader2 size={16} strokeWidth={1.75} className={styles.turning} aria-hidden="true" /> : null}
            {action.pending && removing ? copy.removing : copy.remove}
          </button>
        ) : null}
      </div>
    </FormSheet>
  )
}
