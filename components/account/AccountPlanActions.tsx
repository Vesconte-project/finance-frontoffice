'use client'

import { useId, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ExternalLink, Loader2, RotateCcw } from 'lucide-react'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import { buttonClass } from '@/components/ui/Button'
import { stateCopy } from '@/lib/state-copy'
import { cn } from '@/lib/utils'

/** Billing lives on Stripe's own pages; only their host is followed. */
const BILLING_HOSTS = new Set(['billing.stripe.com'])

/**
 * Opens the billing portal for the reader's own account through the local
 * platform route (`POST /v1/billing/portal`). A failure opens the error dialog,
 * right after the press, and the plan stays as it was.
 */
export function ManageBillingButton({ accountId }: { accountId: string }) {
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const retryRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const failure = stateCopy('account.billing.failed')

  async function open() {
    setPending(true)
    try {
      const response = await fetch('/api/platform/billing/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ account_id: accountId }),
        credentials: 'same-origin',
        cache: 'no-store',
      })
      if (!response.ok) throw new Error(String(response.status))
      const { url } = (await response.json()) as { url?: unknown }
      const target = typeof url === 'string' ? new URL(url) : null
      if (!target || target.protocol !== 'https:' || !BILLING_HOSTS.has(target.hostname)) throw new Error('target')
      window.location.assign(target.href)
    } catch {
      setPending(false)
      setFailed(true)
    }
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => void open()}
        disabled={pending}
        aria-busy={pending}
        className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'gap-2')}
      >
        {pending ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : null}
        Manage billing
        {pending ? null : <ExternalLink size={14} strokeWidth={1.5} aria-hidden="true" />}
      </button>
      <Dialog
        open={failed}
        onClose={() => setFailed(false)}
        labelledBy={titleId}
        describedBy={descriptionId}
        initialFocusRef={retryRef}
        returnFocusRef={buttonRef}
      >
        <div data-account-billing-error="">
          <PromptPanel
            section="Billing"
            status={failure.status}
            statusLabel={failure.statusLabel}
            title={failure.title}
            titleId={titleId}
            description={failure.description}
            descriptionId={descriptionId}
            actions={
              <button
                ref={retryRef}
                type="button"
                onClick={() => {
                  setFailed(false)
                  void open()
                }}
                className={cn(buttonClass({ variant: 'primary', size: 'md' }), 'gap-2')}
              >
                <RotateCcw size={15} aria-hidden="true" />
                {failure.primary}
              </button>
            }
          />
        </div>
      </Dialog>
    </>
  )
}

/** Reads the page again on the server: the inline error's one action. */
export function AccountRetry({ label }: { label: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <button
      type="button"
      onClick={() => startTransition(() => router.refresh())}
      disabled={pending}
      aria-busy={pending}
      className={cn(buttonClass({ variant: 'primary', size: 'md' }), 'gap-2')}
    >
      {pending ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <RotateCcw size={15} aria-hidden="true" />}
      {label}
    </button>
  )
}
