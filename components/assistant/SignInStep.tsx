import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { buttonClass } from '@/components/ui/Button'
import { ASSISTANT_COPY as COPY } from '@/lib/assistant-copy'
import { cn } from '@/lib/utils'
import styles from './Pills.module.css'
import { Network } from './Star'

/** What a signed-out reader gets for a question, in the place of the step that connects their AI. */
export function SignInStep({ noun, href, onLeave }: { noun: string; href: string; onLeave: () => void }) {
  const link = useRef<HTMLAnchorElement>(null)
  useEffect(() => link.current?.focus({ preventScroll: true }), [])
  return (
    <div className={styles.start} data-assistant-sign-in="">
      <div className={styles.band}><Network /></div>
      <section className={styles.step}>
        <h3>{COPY.signInStep.title}</h3>
        <p>{COPY.signInStep.line.replace('{noun}', noun)}</p>
        <Link ref={link} prefetch={false} className={cn(buttonClass({ variant: 'primary' }), styles.wide)} href={href} onClick={onLeave}>{COPY.signIn}</Link>
      </section>
    </div>
  )
}
