'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import StatePrompt from '@/components/ui/StatePrompt'
import { labFetch } from '@/lib/model-lab/client'
import { PROPOSE_REFUSED, WITHDRAW_REFUSED, type ConsentText, type ProposeOutcome, type ProposeRefusal, type WithdrawOutcome, type WithdrawRefusal } from '@/lib/model-lab/models'
import { formatFullDay } from '@/lib/format-date'
import { stateCopy } from '@/lib/state-copy'
import RetryDialog from '../thesis/RetryDialog'

export type ProposeState =
  | Readonly<{ kind: 'propose' }>
  | Readonly<{ kind: 'not-ready' }>
  | Readonly<{ kind: 'proposed'; at: string; review: 'waiting' | 'approved' | 'declined' }>
  | Readonly<{ kind: 'withdrawn'; at: string }>

const REVIEW_WORD = { waiting: 'waiting', approved: 'approved', declined: 'declined' } as const

/**
 * The owner's proposal to Vesconte (B5.2, registry ADR §4.5). Propose reads the consent
 * text as served, shows it verbatim and asks for explicit agreement, then sends back the
 * version and SHA-256 it showed. Withdraw asks first: it is final. A refusal is an answer
 * with its closed reason, never a fault. Only the owner sees any of this.
 */
export default function ProposeModel({ modelId, state, runHref }: { modelId: string; state: ProposeState; runHref: string }) {
  const router = useRouter()
  const id = useId()
  const [consent, setConsent] = useState<ConsentText | null>(null)
  const [agreed, setAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<ProposeRefusal | null>(null)
  const [kept, setKept] = useState<WithdrawRefusal | null>(null)
  const [failed, setFailed] = useState<'consent' | 'propose' | 'withdraw' | null>(null)
  const [confirmWithdraw, setConfirmWithdraw] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const agreeRef = useRef<HTMLInputElement>(null)
  const withdrawRef = useRef<HTMLButtonElement>(null)
  const keepRef = useRef<HTMLButtonElement>(null)
  const refusedRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (refusal) refusedRef.current?.focus()
  }, [refusal])

  async function ask() {
    setBusy(true)
    setRefusal(null)
    try {
      setConsent(await labFetch<ConsentText>('consents/propose'))
      setAgreed(false)
    } catch {
      setFailed('consent')
    } finally {
      setBusy(false)
    }
  }

  async function propose(shown: ConsentText) {
    setConsent(null)
    setBusy(true)
    try {
      const outcome = await labFetch<ProposeOutcome>(`models/${modelId}/propose`, {
        method: 'POST',
        body: { consentTextVersion: shown.version, consentTextSha256: shown.sha256 },
      })
      if (outcome.outcome === 'refused') setRefusal(outcome.reason)
      else router.refresh()
    } catch {
      setFailed('propose')
    } finally {
      setBusy(false)
    }
  }

  async function withdraw() {
    setConfirmWithdraw(false)
    setBusy(true)
    try {
      // `not_proposed` means there is nothing to withdraw any more: the reload shows why.
      const outcome = await labFetch<WithdrawOutcome>(`models/${modelId}/withdraw`, { method: 'POST', body: {} })
      if (outcome.outcome === 'refused' && outcome.reason !== 'not_proposed') setKept(outcome.reason)
      else router.refresh()
    } catch {
      setFailed('withdraw')
    } finally {
      setBusy(false)
    }
  }

  if (state.kind === 'withdrawn') {
    return <p className="text-caption text-content-muted" data-proposal="withdrawn">Withdrawn {formatFullDay(state.at) ?? state.at}</p>
  }
  if (state.kind === 'not-ready') {
    return <p className="text-caption text-content-muted" data-proposal="not-ready">Proposing needs a claim judged on its opened hold-out.</p>
  }

  const ask_ = stateCopy('lab.model.propose-confirm')
  const sure = stateCopy('lab.model.withdraw-confirm')
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2" data-proposal={state.kind}>
      {state.kind === 'proposed' ? (
        <>
          <p className="text-caption text-content-secondary">
            Proposed <time dateTime={state.at} className="font-mono tabular-nums">{formatFullDay(state.at) ?? state.at}</time> · Review {REVIEW_WORD[state.review]}
          </p>
          <button ref={withdrawRef} type="button" className={buttonClass({ variant: 'secondary', size: 'sm' })} onClick={() => setConfirmWithdraw(true)} disabled={busy} data-withdraw="">
            {busy ? 'Withdrawing…' : 'Withdraw'}
          </button>
        </>
      ) : (
        <button ref={buttonRef} type="button" className={buttonClass({ size: 'sm' })} onClick={() => void ask()} disabled={busy} data-propose="" data-in-person="">
          {busy ? 'Proposing…' : 'Propose to Vesconte'}
        </button>
      )}

      <Dialog open={consent !== null} onClose={() => setConsent(null)} labelledBy={`${id}-title`} describedBy={`${id}-description`} initialFocusRef={agreeRef} returnFocusRef={buttonRef}>
        <div data-consent-dialog="">
          <PromptPanel
            status={ask_.status}
            statusLabel={ask_.statusLabel}
            title={ask_.title}
            titleId={`${id}-title`}
            description={ask_.description}
            descriptionId={`${id}-description`}
            actions={
              consent ? (
                <div className="space-y-4 text-left">
                  {/* Served verbatim: what is shown is what is sent back by version and SHA-256. */}
                  <blockquote className="whitespace-pre-line rounded-md border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-[14px] leading-relaxed text-content-primary" data-consent-text={consent.version}>
                    {consent.text}
                  </blockquote>
                  <label className="flex min-h-6 items-start gap-2.5 text-[14px] text-content-primary">
                    <input ref={agreeRef} type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--accent)]" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} data-consent-agree="" />
                    I agree to this text
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={buttonClass({ variant: 'primary', size: 'md' })} disabled={!agreed} onClick={() => void propose(consent)} data-consent-propose="">
                      {ask_.primary}
                    </button>
                    <button type="button" className={buttonClass({ variant: 'secondary', size: 'md' })} onClick={() => setConsent(null)}>
                      {ask_.secondary}
                    </button>
                  </div>
                </div>
              ) : null
            }
          />
        </div>
      </Dialog>

      <Dialog open={confirmWithdraw} onClose={() => setConfirmWithdraw(false)} labelledBy={`${id}-withdraw-title`} describedBy={`${id}-withdraw-description`} initialFocusRef={keepRef} returnFocusRef={withdrawRef}>
        <PromptPanel
          status={sure.status}
          statusLabel={sure.statusLabel}
          title={sure.title}
          titleId={`${id}-withdraw-title`}
          description={sure.description}
          descriptionId={`${id}-withdraw-description`}
          actions={
            <div className="flex flex-wrap gap-2">
              <button type="button" className={buttonClass({ variant: 'primary', size: 'md' })} onClick={() => void withdraw()} data-withdraw-confirm="">
                {sure.primary}
              </button>
              <button ref={keepRef} type="button" className={buttonClass({ variant: 'secondary', size: 'md' })} onClick={() => setConfirmWithdraw(false)}>
                {sure.secondary}
              </button>
            </div>
          }
        />
      </Dialog>

      {refusal ? (
        <div ref={refusedRef} tabIndex={-1} className="basis-full focus:outline-none" data-propose-refused={refusal}>
          {refusal === 'consent_text_outdated' ? (
            <StatePrompt id="lab.model.consent-changed" actions={(c) => <button type="button" className={buttonClass({ variant: 'secondary', size: 'sm' })} onClick={() => void ask()}>{c.primary}</button>} />
          ) : (
            <StatePrompt
              id="lab.model.propose-refused"
              params={{ name: PROPOSE_REFUSED[refusal] }}
              actions={(c) => <a href={runHref} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{c.primary}</a>}
            />
          )}
        </div>
      ) : null}

      {kept ? (
        <div role="status" className="basis-full" data-withdraw-refused={kept}>
          <StatePrompt
            id="lab.model.withdraw-refused"
            params={{ name: WITHDRAW_REFUSED[kept] }}
            actions={(c) => <a href={runHref} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{c.primary}</a>}
          />
        </div>
      ) : null}

      <RetryDialog open={failed === 'consent'} state="lab.model.consent-failed" onClose={() => setFailed(null)} onRetry={() => { setFailed(null); void ask() }} returnFocusRef={buttonRef} />
      <RetryDialog open={failed === 'propose'} state="lab.model.propose-failed" onClose={() => setFailed(null)} onRetry={() => { setFailed(null); void ask() }} returnFocusRef={buttonRef} />
      <RetryDialog open={failed === 'withdraw'} state="lab.model.withdraw-failed" onClose={() => setFailed(null)} onRetry={() => { setFailed(null); void withdraw() }} returnFocusRef={withdrawRef} />
    </div>
  )
}
