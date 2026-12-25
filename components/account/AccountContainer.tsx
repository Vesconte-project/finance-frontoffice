'use client'

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition, type RefObject } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useClerk, useReverification, useUser } from '@clerk/nextjs'
import AccountPage from '@/components/account/AccountPage'
import ClosingPage from '@/components/account/closing/ClosingPage'
import { HouseWaiting } from '@/components/account/house/HouseAccount'
import NotLoaded from '@/components/account/NotLoaded'
import { sectionOfPath } from '@/lib/account/address'
import { aiAppsOf, type AiAppsService } from '@/lib/account/ai-apps'
import { accountAi } from '@/lib/account/ai-room'
import { clerkAccount, signOut } from '@/lib/account/clerk-actions'
import { accountPerson, accountSignIn } from '@/lib/account/clerk-model'
import { ACCOUNT_CLOSING_PATH, accountCloses } from '@/lib/account/closing'
import type { AccountDeletion, AccountDevice, AccountModel, AccountPlanModel, AccountSection, AiAppsServed, AiOpen, Read } from '@/lib/account/model'
import { keepAccount, type ClosingAnswer, type Fetcher, type Kept } from '@/lib/account/removals'
import { NOT_CONNECTED, connectionHere, disconnect, subscribeConnection } from '@/lib/assistant/connection'
import { createToolsClient } from '@/lib/assistant/tools-client'
import { createPlatformClient } from '@/lib/platform-client'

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
  /** Streamed by the server (`app/(app)/account/(house)/layout.tsx`); none ever rejects. */
  plan: Promise<Read<AccountPlanModel>>
  watchlist: Promise<Read<readonly string[]>>
  deletion: Promise<Read<AccountDeletion>>
  /** Which sides of the AI room are open to the reader. */
  aiOpen: Promise<Read<AiOpen>>
  /** Their AI apps, or null when that side is not open. */
  aiApps: Promise<AiAppsServed | null>
}>

/**
 * The account page, signed in: Clerk and the platform turned into `AccountModel`. The reader comes
 * first, from Clerk in the browser; the devices, the plan, the watchlist, the AI apps and how the
 * account is deleted are read each on its own, so a slow or failed one holds nothing else.
 *
 * It lives in the layout, not in the page, so going from one section to another keeps it mounted:
 * nothing is read again and a half-typed form stays.
 *
 * Nothing in here is recorded: `data-analytics-ignore` leaves the page out of the site's own click
 * capture, whose labels would carry an address ("Remove ada@…") or a device.
 */
export default function AccountContainer({ plan, watchlist, deletion, aiOpen, aiApps }: AccountContainerProps) {
  const { user } = useUser()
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

  const leavingRef = useSignedOutElsewhere()

  const [asking, startAsking] = useTransition()
  const readServer = useCallback(() => startAsking(async () => {
    // After an `await` the refresh needs a transition of its own to keep this one waiting for it.
    if (await serverAnswers()) startAsking(() => router.refresh())
    else await new Promise((resolve) => window.setTimeout(resolve, OFFLINE_WAIT_MS))
  }), [router])
  const planRead = useStreamed(plan, asking)
  const watchlistRead = useStreamed(watchlist, asking)
  const deletionRead = useStreamed(deletion, asking)
  const aiOpenRead = useStreamed(aiOpen, asking)

  const shown = user ?? drawn
  const failed = shown ? accountPerson(shown) === null : status === 'error'
  return (
    <div data-account-root="" data-analytics-ignore="">
      {failed ? <NotLoaded /> : null}
      {!failed && !shown ? <HouseWaiting /> : null}
      {!failed && shown ? (
        <SignedIn key={shown.id} user={shown} section={section} plan={planRead} watchlist={watchlistRead} deletion={deletionRead} aiOpen={aiOpenRead} aiApps={aiApps} readServer={readServer} leavingRef={leavingRef} />
      ) : null}
    </div>
  )
}

type Clerk = ReturnType<typeof useClerk>

const FETCH: Fetcher = (path, init) => window.fetch(path, init)

/** Signed out in another tab or by another device: to sign in, and back. The ref says this page's own sign-out is under way. */
function useSignedOutElsewhere(): RefObject<boolean> {
  const { isLoaded, user } = useUser()
  const router = useRouter()
  const leavingRef = useRef(false)
  const signedOut = isLoaded && !user
  useEffect(() => {
    if (signedOut && !leavingRef.current) router.replace(`/sign-in?redirect_url=${encodeURIComponent(window.location.pathname)}`)
  }, [signedOut, router])
  return leavingRef
}

async function signOutHere(clerk: Clerk, leavingRef: RefObject<boolean>): Promise<void> {
  leavingRef.current = true
  // The key of the reader's AI goes from this browser with them.
  disconnect()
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
}

type SignedInProps = Readonly<{
  user: ClerkUserResource
  section: AccountSection
  plan: Read<AccountPlanModel>
  watchlist: Read<readonly string[]>
  deletion: Read<AccountDeletion>
  aiOpen: Read<AiOpen>
  aiApps: Promise<AiAppsServed | null>
  readServer: () => void
  /** True while this page's own sign-out is under way. */
  leavingRef: RefObject<boolean>
}>

/** Always asked in the name of whoever is signed in by then. */
const aiAppsService = (clerk: Clerk): AiAppsService => ({
  person: () => clerk.user?.id ?? null,
  client: () => createToolsClient(createPlatformClient({ baseUrl: 'same-origin', getToken: async (options) => await clerk.session?.getToken(options) ?? null })),
  now: () => performance.now(),
  wait: (ms) => new Promise((resolve) => window.setTimeout(resolve, ms)),
})

function SignedIn({ user, section, plan, watchlist, deletion, aiOpen, aiApps, readServer, leavingRef }: SignedInProps) {
  const clerk = useClerk()
  const checked = useReverification((change: () => Promise<unknown>) => change())
  const [devices, setDevices] = useState<Read<readonly AccountDevice[]>>(LOADING)

  const apps = useMemo(() => aiAppsOf(user.id, aiAppsService(clerk)), [clerk, user.id])
  const appsRead = useSyncExternalStore(apps.subscribe, apps.read, () => LOADING)

  const aiKey = useSyncExternalStore(subscribeConnection, () => connectionHere(user.id), () => NOT_CONNECTED)

  const frame = useRef<string | null>(null)
  useEffect(() => { frame.current = aiOpen.status === 'ready' ? aiOpen.value.chat : null }, [aiOpen])

  const account = useMemo(() => clerkAccount({
    user: () => clerk.user ?? null,
    sessionId: () => clerk.session?.id ?? null,
    signOut: () => signOutHere(clerk, leavingRef),
    recheck: <Result,>(change: () => Promise<Result>) => checked(change) as Promise<Result>,
    online: () => window.navigator.onLine,
    showDevices: setDevices,
    readServer,
    apps: apps.actions,
    forgetKey: async () => {
      const origin = frame.current
      disconnect()
      if (origin) await import('@/components/assistant/chat-frame').then(({ forgetInFrame }) => forgetInFrame(origin), () => {})
    },
    google: { open: GOOGLE_LINKING, back: () => window.location.href, go: (url) => window.location.assign(url) },
    deletion: {
      fetcher: FETCH,
      ownAccount: async () => {
        if (clerk.organization) await clerk.setActive({ organization: null })
      },
      freshToken: async () => clerk.session?.getToken({ skipCache: true }),
      // A full load: the header and this page hold what an open account may see. Replaced, so Back does not lead to a closed one.
      leave: () => {
        disconnect()
        window.location.replace(ACCOUNT_CLOSING_PATH)
      },
    },
  }), [clerk, checked, readServer, leavingRef, apps])

  useEffect(() => {
    void account.readDevices()
  }, [account])

  useEffect(() => {
    // It rejects only when the page's own stream is cut.
    aiApps.then((answer) => { if (answer) apps.served(answer) }, () => apps.served({ reader: user.id, ok: false }))
  }, [aiApps, apps, user.id])

  // What was done in another tab, in another app or before the connection came back.
  useEffect(() => {
    const leave = apps.shown()
    const back = () => { if (document.visibilityState === 'visible') apps.look() }
    document.addEventListener('visibilitychange', back)
    window.addEventListener('online', back)
    return () => {
      leave()
      document.removeEventListener('visibilitychange', back)
      window.removeEventListener('online', back)
    }
  }, [apps])

  // The page was sent to whoever was signed in before, and the room was open to them: it is asked for again.
  const askedForMe = useRef(false)
  const theirs = aiOpen.status === 'ready' && aiOpen.value.reader !== user.id && (aiOpen.value.apps || aiOpen.value.chat)
  useEffect(() => {
    if (!theirs || askedForMe.current) return
    askedForMe.current = true
    readServer()
  }, [theirs, readServer])

  const model = useMemo<AccountModel | null>(() => {
    const person = accountPerson(user)
    return person && {
      person,
      signIn: accountSignIn(user),
      devices,
      plan,
      ai: accountAi(user.id, aiOpen, appsRead, aiKey),
      work: { watchlist },
      deletion,
      options: { google: GOOGLE_LINKING },
    }
  }, [user, devices, plan, watchlist, deletion, aiOpen, appsRead, aiKey])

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

/** How long the session may take to leave an organization before the page says it did not load. */
const OWN_ACCOUNT_LIMIT_MS = 10_000

/**
 * The page of an account that is closed and waits to be deleted. The server read it, so its date is
 * there before any script; Clerk is needed only to sign out, and to leave an organization, whose
 * session the backend answers nothing about the reader's own account.
 */
export function ClosingContainer({ answer }: Readonly<{ answer: ClosingAnswer }>) {
  const clerk = useClerk()
  const { isLoaded } = useUser()
  const router = useRouter()
  const leavingRef = useSignedOutElsewhere()
  const [stuck, setStuck] = useState(false)
  const elsewhere = answer.state === 'elsewhere'

  // Back draws this page as the browser kept it, closed, also after the account was kept: it is read
  // again each time it is drawn, and an open account goes to its own page.
  useEffect(() => router.refresh(), [router])

  useEffect(() => {
    if (!elsewhere) return
    const limit = window.setTimeout(() => setStuck(true), OWN_ACCOUNT_LIMIT_MS)
    return () => window.clearTimeout(limit)
  }, [elsewhere])

  // Once, whatever it answers: a session that stays where it is is a page that did not load.
  const switched = useRef(false)
  useEffect(() => {
    if (!elsewhere || !isLoaded || switched.current) return
    switched.current = true
    clerk.setActive({ organization: null }).then(() => router.refresh(), () => setStuck(true))
  }, [elsewhere, isLoaded, clerk, router])

  // Asked for in another browser: the key of the reader's AI goes from this one too. The page that
  // Back draws may be of an account kept since, whose reader connected again: the account says it now.
  useEffect(() => {
    if (answer.state === 'erasing') disconnect()
    if (answer.state === 'waiting') void accountCloses(FETCH).then((closes) => { if (closes) disconnect() })
  }, [answer.state])

  const actions = useMemo(() => ({
    // Offline nothing leaves the browser, so nothing may have gone through.
    keep: async (id: string): Promise<Kept> => (window.navigator.onLine ? keepAccount(id, FETCH) : 'failed'),
    signOut: () => signOut({ online: () => window.navigator.onLine, signOut: () => signOutHere(clerk, leavingRef) }),
    readAgain: () => window.location.reload(),
  }), [clerk, leavingRef])

  return (
    <div data-account-root="" data-analytics-ignore="">
      <ClosingPage answer={elsewhere && stuck ? { state: 'failed' } : answer} actions={actions} home={BASE} />
    </div>
  )
}
