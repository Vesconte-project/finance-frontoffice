import Link from 'next/link'
import { buttonClass } from '@/components/ui/Button'
import PromptPanel from '@/components/ui/PromptPanel'
import RetryButton from '@/components/ui/RetryButton'
import type { ModelLabError, ModelLabErrorCode } from '@/lib/model-lab/contract'
import { stateCopy, type StateId } from '@/lib/state-copy'
import { labHref } from '@/lib/model-lab/ia'

/** Codes a second try can change; the others offer a way on instead. */
const RETRY: ReadonlySet<ModelLabErrorCode> = new Set(['upstream', 'unavailable', 'rate-limited', 'conflict'])

/** Where the catalog's primary action leads when there is nothing to retry and no `back`. */
const WAY_ON: Readonly<Partial<Record<ModelLabErrorCode, string>>> = {
  unauthenticated: '/sign-in?redirect_url=%2Fmodels',
  quota: '/pricing',
}

/** "in 30 seconds", "in 2 minutes", or "in a moment" when the server gave no wait. */
export function waitText(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds <= 0) return 'in a moment'
  if (seconds < 90) return `in ${Math.round(seconds)} ${Math.round(seconds) === 1 ? 'second' : 'seconds'}`
  const minutes = Math.round(seconds / 60)
  return `in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`
}

/** The catalog entry for an error code on a surface: `lab.error.<code>`, or `.inline` for one block. */
export function labErrorId(code: ModelLabErrorCode, surface: 'page' | 'inline' = 'page'): StateId {
  return (surface === 'inline' ? `lab.error.${code}.inline` : `lab.error.${code}`) as StateId
}

/**
 * The one place a failed Model Lab read becomes something a person can act on:
 * a PromptPanel with the catalog's words for its error code (`lib/state-copy.ts`,
 * `lab.error.*`). `page` when the route has nothing to show, `inline` in place
 * of the one block that failed. Retry where a second try can change the result;
 * `back` is then the secondary action, otherwise the way on.
 */
export default function LabErrorPrompt({
  error,
  back,
  surface = 'page',
}: {
  error: ModelLabError
  back?: { href: string; label: string }
  surface?: 'page' | 'inline'
}) {
  const copy = stateCopy(labErrorId(error.code, surface), { wait: waitText(error.retryAfter) })
  const size = surface === 'inline' ? 'sm' : 'md'
  const retry = RETRY.has(error.code)
  let actions: React.ReactNode
  if (retry) {
    actions = (
      <>
        <RetryButton feedback={false} variant="primary" size={size} analyticsId={`model_lab_${error.code}_retry`}>{copy.primary}</RetryButton>
        {back ? <Link href={back.href} className={buttonClass({ variant: 'ghost', size })}>{back.label}</Link> : null}
      </>
    )
  } else if (error.code === 'unauthenticated') {
    actions = (
      <>
        <Link href={WAY_ON.unauthenticated!} className={buttonClass({ size })}>{copy.primary}</Link>
        <Link href={`/sign-up?redirect_url=${encodeURIComponent(labHref.home())}`} className={buttonClass({ variant: 'ghost', size })}>{copy.secondary}</Link>
      </>
    )
  } else if (back && error.code !== 'quota') {
    actions = <Link href={back.href} className={buttonClass({ size })}>{back.label}</Link>
  } else {
    actions = (
      <>
        <Link href={WAY_ON[error.code] ?? labHref.home()} className={buttonClass({ size })}>{copy.primary}</Link>
        {back ? <Link href={back.href} className={buttonClass({ variant: 'ghost', size })}>{back.label}</Link> : null}
      </>
    )
  }
  return (
    <PromptPanel
      surface={copy.surface}
      status={copy.status}
      statusLabel={copy.statusLabel}
      section={copy.section}
      title={copy.title}
      description={copy.description}
      note={copy.note}
      actions={actions}
    />
  )
}
