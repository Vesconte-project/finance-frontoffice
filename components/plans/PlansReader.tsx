'use client'

import { createContext, useContext, type ReactNode } from 'react'
import Link from 'next/link'
import { buttonClass } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import { CREATE_ACCOUNT, INTERNAL_NOTE, NOT_ON_SALE, YOUR_PLAN, type PlanId, type ReaderPlan } from './words'
import { useReaderPlan, type Reader } from './useReaderPlan'
import styles from './PlansReader.module.css'

const ReaderContext = createContext<Reader>('asking')

type StageProps = Readonly<{ className?: string; children: ReactNode }>

/** The page, told who reads it: `plan` when it is given (a sample), or this browser's own session. */
export function PlansReader({ plan, ...stage }: StageProps & Readonly<{ plan?: ReaderPlan }>) {
  return plan ? <Stage reader={plan} {...stage} /> : <SessionStage {...stage} />
}

function SessionStage(stage: StageProps) {
  return <Stage reader={useReaderPlan()} {...stage} />
}

function Stage({ reader, className, children }: StageProps & Readonly<{ reader: Reader }>) {
  return (
    <ReaderContext value={reader}>
      {/* The network (HouseSky) finds the page it stands behind by the first name. */}
      <main className={className} data-account-stage="" data-reader={reader}>{children}</main>
    </ReaderContext>
  )
}

/**
 * What stands under a price: the one action, a state in words, or nothing. Its place is always as
 * high, so an answer that arrives late moves nothing.
 *
 * "Create account" is in the page from the start and is shown once Clerk says that nobody is signed
 * in, as the header does with Join: a reader with an account never sees it, not even for a moment.
 */
export function PlanSlot({ id }: Readonly<{ id: PlanId }>) {
  const reader = useContext(ReaderContext)
  if (reader === id) return <p className={styles.yours}>{YOUR_PLAN}</p>
  if (id !== 'free') return <p className={styles.closed}>{NOT_ON_SALE}</p>
  if (reader !== 'visitor' && reader !== 'asking') return null
  return (
    <Link
      href="/sign-up?redirect_url=/dashboard"
      className={cn(buttonClass(), styles.create)}
      data-held={reader === 'asking' || undefined}
      data-analytics-id="plans_create_account"
      data-analytics-event="auth_start"
      data-analytics-intent="sign_up"
    >
      {CREATE_ACCOUNT}
    </Link>
  )
}

/** The team's own line beside the title. The empty line stays in the page, so the network already knows its place. */
export function ReaderNote({ className }: Readonly<{ className?: string }>) {
  return <p className={className} data-on-sky="">{useContext(ReaderContext) === 'internal' ? INTERNAL_NOTE : null}</p>
}
