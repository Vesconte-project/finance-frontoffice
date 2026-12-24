'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import HouseSky from '@/components/account/house/HouseSky'
import NotLoaded from '@/components/account/NotLoaded'
import { SignOutButton, SupportLine } from '@/components/account/parts'
import { Said } from '@/components/account/parts/Sheet'
import Trigger from '@/components/account/parts/Trigger'
import { buttonClass } from '@/components/ui/Button'
import Skeleton from '@/components/ui/Skeleton'
import { CONTACT_EMAIL } from '@/components/marketing/site-config'
import { ACCOUNT_COPY, fillCopy } from '@/lib/account/copy'
import type { AccountActions } from '@/lib/account/model'
import type { ClosingAnswer, Kept } from '@/lib/account/removals'
import { formatFullMoment } from '@/lib/format-date'
import styles from './Closing.module.css'

const copy = ACCOUNT_COPY.closing

type ClosingPageProps = Readonly<{
  answer: ClosingAnswer
  actions: Pick<AccountActions, 'signOut'> & Readonly<{
    keep(id: string): Promise<Kept>
    /** What is drawn is no longer true: the page is read again. */
    readAgain(): void
  }>
  /** The account page, once the account is back. */
  home: string
}>

/**
 * An account whose reader asked to delete it, on the account page's own sky: until when it can be
 * kept, and the one press that keeps it. Every signed-in page leads here meanwhile.
 */
export default function ClosingPage({ answer, actions, home }: ClosingPageProps) {
  const lineId = useId()
  const titleRef = useRef<HTMLHeadingElement>(null)
  const busy = useRef(false)
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  /** What the press found, drawn in place: the page is not loaded again for it. */
  const [found, setFound] = useState<Extract<Kept, 'kept' | 'erasing' | 'locked'> | null>(null)
  const now = found ?? answer.state

  useEffect(() => {
    if (found) titleRef.current?.focus()
  }, [found])

  async function keep(id: string) {
    if (busy.current) return
    busy.current = true
    setPending(true)
    setProblem(null)
    const result = await actions.keep(id)
    // The button keeps turning until the page is there again.
    if (result === 'stale') return actions.readAgain()
    busy.current = false
    setPending(false)
    if (result === 'failed') setProblem(ACCOUNT_COPY.failed)
    else if (result === 'unknown') setProblem(ACCOUNT_COPY.deletion.unknown)
    else setFound(result)
  }

  if (now === 'failed') return <NotLoaded />

  const say = (title: string, line?: ReactNode) => (
    <>
      <h1 ref={titleRef} className={styles.title} tabIndex={-1} aria-describedby={line ? lineId : undefined}>{title}</h1>
      {line ? <p id={lineId} className={styles.line}>{line}</p> : null}
    </>
  )
  const signOut = <SignOutButton actions={actions} look="secondary" size="md" />

  if (now === 'elsewhere') {
    return (
      <Stage waiting>
        <p className="sr-only" role="status">{copy.loading}</p>
        <div className={styles.wait} aria-hidden="true"><Skeleton /><Skeleton /><Skeleton /></div>
      </Stage>
    )
  }
  if (now === 'kept') {
    return (
      <Stage>
        {say(copy.kept.title)}
        {/* A full load: the header asks again for what this account may open. */}
        <div className={styles.answers}><a href={home} className={buttonClass()}>{copy.kept.open}</a></div>
      </Stage>
    )
  }
  if (now === 'erasing') {
    return (
      <Stage>
        {say(copy.erasing.title, copy.erasing.line)}
        <div className={styles.answers}>{signOut}</div>
      </Stage>
    )
  }
  if (now === 'locked' || answer.state !== 'waiting') {
    return (
      <Stage>
        {say(copy.locked.title, <SupportLine>{fillCopy(copy.locked.line, { email: CONTACT_EMAIL })}</SupportLine>)}
        <div className={styles.answers}>{signOut}</div>
      </Stage>
    )
  }
  const { id, eraseAfter } = answer
  return (
    <Stage>
      {say(copy.waiting.title, (
        <>
          {eraseAfter ? <>{copy.waiting.after} <time dateTime={eraseAfter}>{formatFullMoment(eraseAfter)}.</time></> : copy.waiting.due}
          {' '}<span>{copy.waiting.still}</span>
        </>
      ))}
      <div className={styles.answers}>
        <Trigger part="keep-account" look="primary" size="md" pending={pending} onPress={() => void keep(id)}>{copy.keep}</Trigger>
        {signOut}
      </div>
      <Said>{problem}</Said>
    </Stage>
  )
}

function Stage({ waiting = false, children }: Readonly<{ waiting?: boolean; children: ReactNode }>) {
  return (
    <div className={styles.stage} data-account-stage="" data-account-closing="" aria-busy={waiting || undefined}>
      <HouseSky />
      <div className={styles.house} data-panels="">
        <section className={styles.panel}>{children}</section>
      </div>
    </div>
  )
}
