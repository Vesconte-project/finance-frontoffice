'use client'

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition, type RefObject } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useClerk, useReverification, useUser } from '@clerk/nextjs'
import AccountPage from '@/components/account/AccountPage'
import { HouseWaiting } from '@/components/account/house/HouseAccount'
import { buttonClass } from '@/components/ui/Button'
import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'
import { sectionOfPath } from '@/lib/account/address'
import { clerkAccount } from '@/lib/account/clerk-actions'
import { accountPerson, accountSignIn } from '@/lib/account/clerk-model'
import type { AccountDevice, AccountModel, AccountPlanModel, AccountSection, Read } from '@/lib/account/model'

/**
 * Whether a reader can link Google here. Off until both are true: Clerk's production instance
 * holds our own Google credentials (Google is enabled there without them, so a link fails; the
 * sign-in form hides it for the same reason, `authAppearanceWithoutSocial`), and the founder has
 * decided to offer it. An account that already has Google shows it either way and can unlink it.
 */
const GOOGLE_LINKING = false

const BASE = '/account'

/**
 * How long a sign-out may take before the reader is told they are still signed in. Clerk first runs
 * a server action of its own, and when that one fails its promise is never settled.
 */
const SIGN_OUT_LIMIT_MS = 15_000

/** Long enough to see that the press was taken before the block says again that it did not load. */
const OFFLINE_WAIT_MS = 400

/** A small file of this site's own. Any answer to it, whatever the status, says the server is there. */
const SOMETHING_SMALL = '/vesconte/vesconte-simbolo-light.svg'
const REACH_LIMIT_MS = 8_000

/** A refresh that finds no server leaves the site for the browser's own error page, so it is asked for first. */
async function serverAnswers(): Promise<boolean> {
  if (!window.navigator.onLine) return false
  try {
    await fetch(SOMETHING_SMALL, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(REACH_LIMIT_MS) })
    return true
  } catch {
    return false
  }
}
const LOADING = { status: 'loading' } as const

type ClerkUserResource = NonNullable<ReturnType<typeof useUser>['user']>

type AccountContainerProps = Readonly<{
  /** Streamed by the server (`app/(app)/account/layout.tsx`); neither ever rejects. */
  plan: Promise<Read<AccountPlanModel>>
  watchlist: Promise<Read<readonly string[]>>
}>

/**
 * The account page, signed in: Clerk and the platform turned into `AccountModel`. The reader comes
 * first, from Clerk in the browser; the devices, the plan and the watchlist are read each on its
 * own, so a slow or failed one holds nothing else.
 *
 * It lives in the layout, not in the page, so going from one section to another keeps it mounted:
 * nothing is read again and a half-typed form stays.
 *
 * Nothing in here is recorded: `data-analytics-ignore` leaves the page out of the site's own click
 * capture, whose labels would carry an address ("Remove ada@…") or a device, and `ph-no-capture`
 * out of session replay.
 */
export default function AccountContainer({ plan, watchlist }: AccountContainerProps) {
  const { isLoaded, user } = useUser()
  const clerk = useClerk()
  const router = useRouter()
  const section = sectionOfPath(usePathname() ?? BASE)
  const status = useSyncExternalStore(
    useCallback((changed: () => void) => {
      clerk.on('status', changed)
      return () => clerk.off('status', changed)
    }, [clerk]),
    () => clerk.status,
    () => 'loading' as const,
  )

  // Signing out takes the user away before the next page arrives: the last one stays drawn until then.
  const [drawn, setDrawn] = useState<ClerkUserResource | null>(null)
  if (user && user !== drawn) setDrawn(user)

  const leavingRef = useRef(false)
  const signedOut = isLoaded && !user
  useEffect(() => {
    // Signed out in another tab or by another device.
    if (signedOut && !leavingRef.current) router.replace(`/sign-in?redirect_url=${encodeURIComponent(window.location.pathname)}`)
  }, [signedOut, router])

  const [asking, startAsking] = useTransition()
  const readServer = useCallback(() => startAsking(async () => {
    // After an `await` the refresh needs a transition of its own to keep this one waiting for it.
    if (await serverAnswers()) startAsking(() => router.refresh())
    else await new Promise((resolve) => window.setTimeout(resolve, OFFLINE_WAIT_MS))
  }), [router])
  const planRead = useStreamed(plan, asking)
  const watchlistRead = useStreamed(watchlist, asking)

  const shown = user ?? drawn
  const failed = shown ? accountPerson(shown) === null : status === 'error'
  return (
    <div className="ph-no-capture" data-account-root="" data-analytics-ignore="">
      {failed ? <NotLoaded /> : null}
      {!failed && !shown ? <HouseWaiting /> : null}
      {!failed && shown ? (
        <SignedIn key={shown.id} user={shown} section={section} plan={planRead} watchlist={watchlistRead} readServer={readServer} leavingRef={leavingRef} />
      ) : null}
    </div>
  )
}

type SignedInProps = Readonly<{
  user: ClerkUserResource
  section: AccountSection
  plan: Read<AccountPlanModel>
  watchlist: Read<readonly string[]>
  readServer: () => void
  /** True while this page's own sign-out is under way. */
  leavingRef: RefObject<boolean>
}>

function SignedIn({ user, section, plan, watchlist, readServer, leavingRef }: SignedInProps) {
  const clerk = useClerk()
  const checked = useReverification((change: () => Promise<unknown>) => change())
  const [devices, setDevices] = useState<Read<readonly AccountDevice[]>>(LOADING)

  const account = useMemo(() => clerkAccount({
    user: () => clerk.user ?? null,
    sessionId: () => clerk.session?.id ?? null,
    signOut: async () => {
      leavingRef.current = true
      const leaving = clerk.signOut({ redirectUrl: '/' }).catch((error: unknown) => {
        leavingRef.current = false
        throw error
      })
      let limit: number | undefined
      const late = new Promise<never>((_, reject) => {
        limit = window.setTimeout(() => reject(new Error('Signing out took too long')), SIGN_OUT_LIMIT_MS)
      })
      try {
        await Promise.race([leaving, late])
      } finally {
        window.clearTimeout(limit)
      }
    },
    recheck: <Result,>(change: () => Promise<Result>) => checked(change) as Promise<Result>,
    online: () => window.navigator.onLine,
    showDevices: setDevices,
    readServer,
    google: { open: GOOGLE_LINKING, back: () => window.location.href, go: (url) => window.location.assign(url) },
  }), [clerk, checked, readServer, leavingRef])

  useEffect(() => {
    void account.readDevices()
  }, [account])

  const model = useMemo<AccountModel | null>(() => {
    const person = accountPerson(user)
    return person && {
      person,
      signIn: accountSignIn(user),
      devices,
      plan,
      // No route stores a key or lists an AI app yet, so there is nothing to fill in or to read.
      ai: { status: 'being-built' },
      work: { watchlist },
      options: { google: GOOGLE_LINKING },
    }
  }, [user, devices, plan, watchlist])

  return model ? <AccountPage model={model} actions={account.actions} section={section} base={BASE} /> : null
}

/**
 * A read the server streams. It waits here, not in a `Suspense`, so a value once read stays on the
 * page while it is read again; a failed one goes back to waiting (`asking`).
 */
function useStreamed<Value>(answer: Promise<Read<Value>>, asking: boolean): Read<Value> {
  const [held, setHeld] = useState<Readonly<{ of: Promise<Read<Value>> | null; read: Read<Value> }>>({ of: null, read: LOADING })
  useEffect(() => {
    let live = true
    const hold = (read: Read<Value>) => {
      if (live) setHeld((now) => ({ of: answer, read: read.status !== 'ready' && now.read.status === 'ready' ? now.read : read }))
    }
    // It rejects only when the page's own stream is cut.
    answer.then(hold, () => hold({ status: 'failed' }))
    return () => { live = false }
  }, [answer])
  return held.read.status !== 'ready' && (asking || held.of !== answer) ? LOADING : held.read
}

/** Clerk did not load, or answered without the account. Only a new load asks it again. */
function NotLoaded() {
  return (
    <StatePrompt
      id="route.failed"
      actions={(copy) => (
        <>
          <RetryButton feedback={false} variant="primary" analyticsId="account_retry" retryKey="account" onRetry={() => window.location.reload()}>
            {copy.primary}
          </RetryButton>
          <Link href="/" className={buttonClass({ variant: 'ghost' })}>{copy.secondary}</Link>
        </>
      )}
    />
  )
}
