import Link from 'next/link'
import { Suspense } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { homeLabLinks } from '@/lib/navigation'

type Props = { to: 'write' | 'models'; children: string; variant?: 'secondary' }

async function Open({ to, children, variant }: Props) {
  const href = (await homeLabLinks())[to]
  return href ? <Link href={href} prefetch={false} className={buttonClass({ variant })}>{children}</Link> : null
}

/** A way into the Model Lab, for the readers it is open to. The page does not wait for the answer. */
export default function LabButton(props: Props) {
  return <Suspense fallback={null}><Open {...props} /></Suspense>
}
