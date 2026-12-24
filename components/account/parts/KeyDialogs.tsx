'use client'

import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import SegmentedControl from '@/components/ui/SegmentedControl'
import type { AccountActions, AiKey, AiProvider } from '@/lib/account/model'
import { ACCOUNT_COPY, PROVIDER_NAMES, fillCopy } from '@/lib/account/copy'
import { keyProblem, providerName } from '@/lib/account/facts'
import { useFocusAfterRemoval } from './focus'
import Reveal from './Reveal'
import { ConfirmSheet, Field, FormSheet, Said, SubmitButton, useSheet, useSheetAction, type SheetControl } from './Sheet'
import Trigger, { type TriggerProps } from './Trigger'
import styles from './Parts.module.css'

const copy = ACCOUNT_COPY.ai.key
const PROVIDERS = Object.keys(PROVIDER_NAMES) as readonly AiProvider[]
const PROVIDER_LABELS = Object.fromEntries(PROVIDERS.map((provider) => [provider, { label: PROVIDER_NAMES[provider] }])) as Record<AiProvider, { label: string }>

type KeyDialogProps = TriggerProps & Readonly<{
  /** The keys saved now: choosing a provider that has one says which key it replaces. */
  keys: readonly AiKey[]
  /** Fixes the provider, to replace the key of one row. Leave it out to let the reader choose. */
  provider?: AiProvider
  actions: Pick<AccountActions, 'saveKey'>
}>

export function KeyDialog({ keys, provider, actions, ...trigger }: KeyDialogProps) {
  const sheet = useSheet()
  const buttonRef = useRef<HTMLButtonElement>(null)
  // One key for each provider: with all of them saved there is nothing to add, only to replace.
  if (!provider && !sheet.open && PROVIDERS.every((one) => keys.some((key) => key.provider === one))) return null
  return (
    <>
      <Trigger ref={buttonRef} part={provider ? 'key-replace' : 'key-add'} about={provider ? `${providerName(provider)} API key` : undefined} opens onPress={sheet.show} {...trigger}>
        {provider ? copy.replace : copy.add}
      </Trigger>
      {sheet.session > 0 ? <KeySheet key={sheet.session} sheet={sheet} returnFocusRef={buttonRef} keys={keys} provider={provider} actions={actions} /> : null}
    </>
  )
}

/**
 * The key lives in the field and nowhere else: not in React state, not in the page's storage. The
 * field is emptied when the dialog closes, however it closes, and when the key is saved.
 */
function KeySheet({ sheet, returnFocusRef, keys, provider: fixed, actions }: Pick<KeyDialogProps, 'keys' | 'provider' | 'actions'> & {
  sheet: SheetControl
  returnFocusRef: RefObject<HTMLButtonElement | null>
}) {
  const factsId = useId()
  const action = useSheetAction(sheet)
  // The first key takes the empty state away with the button in it, the last one the button that adds: the next "Add API key" has the focus.
  const place = useFocusAfterRemoval(returnFocusRef, '[data-account-part="key-add"]')
  const keyRef = useRef<HTMLInputElement>(null)
  // The first provider without a key, so adding does not begin by replacing.
  const [provider, setProvider] = useState<AiProvider>(() => fixed ?? PROVIDERS.find((one) => !keys.some((key) => key.provider === one)) ?? PROVIDERS[0])
  const [shown, setShown] = useState(false)
  // Which key this replaces, as it was on opening: a saved key is already in the list while the dialog closes.
  const [before] = useState(keys)
  const name = providerName(provider)
  const replaced = before.find((key) => key.provider === provider)
  const wrong = action.error?.field === 'key' ? action.error.message : null

  useEffect(() => {
    if (!sheet.open && keyRef.current) keyRef.current.value = ''
  }, [sheet.open])

  async function save() {
    const field = keyRef.current
    const key = field?.value.trim() ?? ''
    const problem = keyProblem(key, provider)
    if (problem) {
      action.refuse('key', problem)
      field?.focus()
      return
    }
    place.hold()
    const outcome = await action.run(() => actions.saveKey({ provider, key }), { said: fillCopy(copy.saved, { name }), saved: { topic: 'key', id: provider } })
    if (outcome === 'done') {
      if (field) field.value = ''
      sheet.close()
    } else if (outcome !== 'ignored') place.release()
    if (outcome === 'error') {
      sheet.back()
      field?.focus()
    }
  }

  return (
    <FormSheet
      name="key"
      sheet={sheet}
      attempt={action.attempt}
      returnFocusRef={returnFocusRef}
      initialFocusRef={keyRef}
      title={fixed ? fillCopy(copy.replaceTitle, { name }) : copy.addTitle}
      onSubmit={() => void save()}
    >
      {fixed ? null : (
        <div className={styles.field}>
          <span className={styles.label} aria-hidden="true">{copy.provider}</span>
          <SegmentedControl
            fill
            className={styles.providers}
            ariaLabel={copy.provider}
            options={PROVIDERS}
            optionDetails={PROVIDER_LABELS}
            value={provider}
            onChange={(next) => {
              if (action.pending) return
              setProvider(next)
              action.reset()
            }}
          />
        </div>
      )}
      <Field
        ref={keyRef}
        label={fillCopy(copy.field, { name })}
        // A name no password manager keeps, and the marks the common ones read to stay out.
        name="provider-key"
        type={shown ? 'text' : 'password'}
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        data-1p-ignore=""
        data-lpignore="true"
        data-bwignore=""
        data-form-type="other"
        className="ph-no-capture"
        mono
        required
        busy={action.pending}
        error={wrong}
        onChange={() => {
          if (action.error) action.reset()
        }}
        end={<Reveal shown={shown} onChange={setShown} showLabel={copy.show} hideLabel={copy.hide} subject={fillCopy(copy.field, { name })} />}
        alsoDescribedBy={factsId}
        help={replaced ? fillCopy(copy.replaces, { last: replaced.lastFour }) : undefined}
      />
      <dl id={factsId} className={styles.facts}>
        {copy.facts.map((fact) => (
          <div key={fact.key}>
            <dt>{fact.label}</dt>
            <dd>{fact.line}</dd>
          </div>
        ))}
      </dl>
      <Said>{wrong ? null : action.error?.message}</Said>
      <SubmitButton pending={action.pending} busyLabel={copy.checking}>{copy.save}</SubmitButton>
    </FormSheet>
  )
}

type KeyRemoveProps = TriggerProps & Readonly<{
  /** The saved key of one row. */
  aiKey: AiKey
  actions: Pick<AccountActions, 'removeKey'>
}>

export function KeyRemove({ aiKey, actions, look = 'ghost', ...trigger }: KeyRemoveProps) {
  const sheet = useSheet()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const name = providerName(aiKey.provider)
  return (
    <>
      <Trigger ref={buttonRef} part="key-remove" about={`${name} API key`} opens onPress={sheet.show} look={look} {...trigger}>{copy.remove}</Trigger>
      {sheet.session > 0 ? (
        <ConfirmSheet
          key={sheet.session}
          sheet={sheet}
          state="account.key.remove-confirm"
          params={{ name }}
          returnFocusRef={buttonRef}
          act={() => actions.removeKey(aiKey.provider)}
          said={fillCopy(copy.removed, { name })}
          saved={{ topic: 'key', id: aiKey.provider }}
        />
      ) : null}
    </>
  )
}
