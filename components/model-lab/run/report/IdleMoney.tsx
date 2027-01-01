'use client'

import { useId, useRef, useState, type FormEvent } from 'react'
import { Check } from 'lucide-react'
import ChoiceLink from '@/components/ui/ChoiceLink'
import styles from '@/components/stocks/DisplayCurrencySelect.module.css'
import controls from '@/components/charts/ViewControls.module.css'
import { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import { idleChoice, idleLabel, typedRate, withChoice } from '@/lib/model-lab/run-view'
import { cn } from '@/lib/utils'
import { useChoose, useRunAddress } from './RunViewRegion'

/** What the money that a run did not invest earns: nothing, the central bank's rate, or a rate the reader types. One choice for the run and for cash. */
export default function IdleMoney({ asked }: { asked: string | null }) {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState<string | null>(null)
  const [refused, setRefused] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  const titleId = useId(), fieldId = useId(), errorId = useId()
  const address = useRunAddress()
  const choose = useChoose()
  const current = idleChoice(asked)
  const own = current === 'own_rate' ? typedRate(asked!)! : ''
  const close = () => {
    setOpen(false)
    setTyped(null)
    setRefused(false)
  }
  const use = (event: FormEvent) => {
    event.preventDefault()
    const rate = typedRate(typed ?? own)
    if (rate === null) return setRefused(true)
    choose('idle', withChoice(address, { idle: rate === 'none' ? null : rate }))
    close()
  }
  const option = (choice: 'none' | 'central_bank', name: string, note: string) => (
    <li>
      <ChoiceLink chooses="idle" href={withChoice(address, { idle: choice === 'none' ? null : choice })} replace scroll={false} prefetch={false} className={styles.row} aria-current={current === choice ? 'true' : undefined} data-view-choice={choice} onClick={close}>
        <span className={controls.option}>{name}</span>
        <span className={cn(styles.optionNote, 'ml-auto')}>{note}</span>
        {current === choice ? <Check className={styles.check} size={15} strokeWidth={1.5} aria-hidden="true" /> : null}
      </ChoiceLink>
    </li>
  )
  return (
    <>
      <button ref={opener} type="button" className={styles.face} aria-haspopup="dialog" aria-expanded={open} aria-label={`Idle money: ${idleLabel(asked)}`} onClick={() => setOpen(true)} data-idle-money="">
        <span className={controls.name} aria-hidden="true">Idle money</span>
        <span className={cn(styles.facePill, controls.pill)} data-changed={current === 'none' ? undefined : ''} aria-hidden="true">{idleLabel(asked)}</span>
      </button>
      <Dialog open={open} onClose={close} labelledBy={titleId} returnFocusRef={opener} className={cn(styles.dialog, controls.dialog)}>
        <div className={styles.panel}>
          <div className={styles.head}><h2 id={titleId} className={styles.title}>What idle money earns</h2></div>
          <p className={styles.note}>Idle money is what the run left uninvested. Cash earns the same.</p>
          <ul className={styles.list}>
            {option('none', 'No interest', 'As in the official result')}
            {option('central_bank', 'Central bank rate', 'Of the chosen currency')}
          </ul>
          <form onSubmit={use} noValidate className="space-y-2">
            <label htmlFor={fieldId} className="block text-body-sm text-content-primary">The rate of my bank, in percent a year</label>
            <div className="flex items-center gap-3">
              <input
                id={fieldId}
                inputMode="decimal"
                autoComplete="off"
                value={typed ?? own}
                onChange={(event) => { setTyped(event.target.value); setRefused(false) }}
                aria-invalid={refused}
                aria-describedby={refused ? errorId : undefined}
                className="h-11 w-28 rounded-md border border-[var(--line)] bg-[var(--surface)] px-3 font-mono text-base text-content-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)]"
              />
              <span aria-hidden="true" className="text-body-sm text-content-secondary">%</span>
              <button type="submit" className={buttonClass({ variant: 'secondary', size: 'md' })}>Use rate</button>
            </div>
            <p id={errorId} role="alert" className="min-h-5 text-caption text-[var(--down)]">{refused ? 'Type a number from −5 to 200, such as 1.5.' : ''}</p>
          </form>
        </div>
      </Dialog>
    </>
  )
}
