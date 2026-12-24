import Link from 'next/link'
import { buttonClass } from '@/components/ui/Button'
import { ACCOUNT_COPY } from '@/lib/account/copy'
import { cn } from '@/lib/utils'
import styles from './Parts.module.css'

type SeePlansProps = Readonly<{ className?: string }>

/** The way to the plans. It wears the accent, like the main action of a locked panel (FV-91). */
export default function SeePlans({ className }: SeePlansProps) {
  return (
    <Link href="/pricing" className={cn(buttonClass({ variant: 'primary', size: 'md' }), styles.plans, className)} data-account-part="see-plans">
      {ACCOUNT_COPY.plan.seePlans}
    </Link>
  )
}
