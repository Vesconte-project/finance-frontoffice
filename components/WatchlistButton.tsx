'use client'

import { useId, useRef, useState } from 'react'
import Link from 'next/link'
import { Loader2, RotateCcw, Star } from 'lucide-react'
import { buttonClass } from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import Dialog from '@/components/ui/Dialog'
import PromptPanel from '@/components/ui/PromptPanel'
import { goToClosingPage, saysAccountClosing } from '@/lib/account/closing'
import { stateCopy } from '@/lib/state-copy'
import { beginChange, endChange, type ListChange } from '@/lib/watched/changes'

/*
 * The dialogs' words come from the state catalog (lib/state-copy.ts). The
 * founder replaced the earlier long dialog copy with these short versions on
 * 2026-11-30. The announcements below are read only by assistive technology.
 */
const SAVING_ANNOUNCEMENT = 'Saving…'
const REMOVING_ANNOUNCEMENT = 'Removing…'
const SAVED_ANNOUNCEMENT = 'Saved to watchlist.'
const REMOVED_ANNOUNCEMENT = 'Removed from watchlist.'

type WatchlistButtonProps = {
  ticker: string
  /** The company's name on its page, for the watchlist until it knows its own. */
  name?: string | null
  initialInWatchlist: boolean
  signedIn: boolean
  unavailable?: boolean
}

/** It says when the change was made. */
async function callWatchlistApi(method: 'POST' | 'DELETE', ticker: string): Promise<number> {
  const response = await fetch('/api/watchlist', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticker }),
  })

  const payload = (await response.json().catch(() => null)) as { error?: string; madeAt?: string } | null
  if (saysAccountClosing(response.status, payload)) await goToClosingPage()
  if (!response.ok) {
    throw new Error(payload?.error || 'Watchlist request failed.')
  }
  return Date.parse(payload?.madeAt ?? '') || Date.now()
}

export default function WatchlistButton({
  ticker,
  name = null,
  initialInWatchlist,
  signedIn,
  unavailable = false,
}: WatchlistButtonProps) {
  const [inWatchlist, setInWatchlist] = useState(initialInWatchlist)
  const [pending, setPending] = useState(false)
  // Which change failed, so the dialog names it; null while nothing failed.
  const [error, setError] = useState<'save' | 'remove' | null>(null)
  const [recoveryOpen, setRecoveryOpen] = useState(false)
  const [announcement, setAnnouncement] = useState('')

  const recoveryId = useId()
  const titleId = `${recoveryId}-title`
  const starRef = useRef<HTMLButtonElement>(null)
  const createAccountRef = useRef<HTMLAnchorElement>(null)
  const retryRef = useRef<HTMLButtonElement>(null)

  // Closing returns focus to the star (handled by the dialog).
  const closeRecovery = () => setRecoveryOpen(false)

  const onClick = async () => {
    if (!signedIn) {
      // No mutation is attempted while signed out. The account prompt opens as
      // a modal dialog; a single boolean cannot stack, and while the dialog is
      // open the star is inert, so repeat activation cannot accumulate states.
      setRecoveryOpen(true)
      return
    }

    if (unavailable) return

    setPending(true)
    setError(null)
    const nextState = !inWatchlist
    setAnnouncement(nextState ? SAVING_ANNOUNCEMENT : REMOVING_ANNOUNCEMENT)
    // The watchlist, when the reader goes there, has what is changed here.
    const change: ListChange = { act: nextState ? 'save' : 'remove', company: { ticker, name: null, onItsPage: name }, byStar: true }
    beginChange(change)

    try {
      endChange(change, await callWatchlistApi(nextState ? 'POST' : 'DELETE', ticker))
      setInWatchlist(nextState)
      setAnnouncement(nextState ? SAVED_ANNOUNCEMENT : REMOVED_ANNOUNCEMENT)
    } catch {
      endChange(change, null)
      // A failed request leaves the control in its true prior state, and the
      // reader sees the catalog's error, never the upstream message.
      setAnnouncement('')
      setError(nextState ? 'save' : 'remove')
    } finally {
      setPending(false)
    }
  }

  const retry = () => {
    setError(null)
    void onClick()
  }

  const invite = stateCopy('watchlist.save.signed-out', { ticker })
  const failure = stateCopy(error === 'remove' ? 'watchlist.remove.failed' : 'watchlist.save.failed', { ticker })

  const label = unavailable ? 'Watchlist temporarily unavailable' : inWatchlist ? 'Remove from watchlist' : 'Add to watchlist'

  return (
    <div className="flex flex-col items-start gap-1.5 md:items-end">
      <button
        ref={starRef}
        type="button"
        onClick={onClick}
        disabled={pending || unavailable}
        aria-label={label}
        title={label}
        aria-pressed={unavailable ? undefined : inWatchlist}
        data-in-person={inWatchlist ? '' : undefined}
        aria-busy={pending}
        aria-haspopup={signedIn ? undefined : 'dialog'}
        aria-expanded={signedIn ? undefined : recoveryOpen}
        aria-controls={!signedIn && recoveryOpen ? recoveryId : undefined}
        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[var(--glass-border)] bg-[var(--glass-bg)] text-[var(--color-text-secondary)] transition-[border-color,color,transform] duration-150 hover:border-[var(--color-accent)] hover:text-[var(--color-accent)] active:scale-90 disabled:opacity-60"
      >
        {pending ? (
          <Loader2 size={16} className="animate-spin" aria-hidden="true" />
        ) : (
          <Star
            size={16}
            aria-hidden="true"
            className={inWatchlist ? 'fill-[var(--text-muted)] text-[var(--text-muted)]' : undefined}
          />
        )}
      </button>

      {unavailable && <span className="text-micro text-content-muted" role="status">Watchlist unavailable</span>}

      {/* Pending and success outcomes reach assistive technology here; a failure
          opens a dialog that names and describes itself, so nothing is announced twice. */}
      <span className="sr-only" role="status" aria-live="polite">
        {announcement}
      </span>

      {!signedIn && (
        <Dialog
          open={recoveryOpen}
          onClose={closeRecovery}
          labelledBy={titleId}
          initialFocusRef={createAccountRef}
          returnFocusRef={starRef}
        >
          <div id={recoveryId} data-watchlist-recovery="open">
            <PromptPanel
              ticker={ticker}
              status={invite.status}
              statusLabel={invite.statusLabel}
              title={invite.title}
              titleId={titleId}
              note={invite.note}
              actions={(
                <>
                  <Link
                    ref={createAccountRef}
                    href="/sign-up"
                    className={buttonClass({ variant: 'primary', size: 'md' })}
                  >
                    {invite.primary}
                  </Link>
                  <Link href="/sign-in" className={buttonClass({ variant: 'ghost', size: 'md' })}>
                    {invite.secondary}
                  </Link>
                </>
              )}
            />
          </div>
        </Dialog>
      )}

      {signedIn && (
        <Dialog
          open={error !== null}
          onClose={() => setError(null)}
          labelledBy={`${recoveryId}-error-title`}
          describedBy={`${recoveryId}-error-description`}
          initialFocusRef={retryRef}
          returnFocusRef={starRef}
        >
          <div data-watchlist-error="">
            <PromptPanel
              ticker={ticker}
              status={failure.status}
              statusLabel={failure.statusLabel}
              title={failure.title}
              titleId={`${recoveryId}-error-title`}
              description={failure.description}
              descriptionId={`${recoveryId}-error-description`}
              actions={(
                <button
                  ref={retryRef}
                  type="button"
                  onClick={retry}
                  className={cn(buttonClass({ variant: 'primary', size: 'md' }), 'gap-2')}
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  {failure.primary}
                </button>
              )}
            />
          </div>
        </Dialog>
      )}
    </div>
  )
}
