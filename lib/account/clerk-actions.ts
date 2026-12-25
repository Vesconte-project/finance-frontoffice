/*
 * What the account page can do, done through Clerk. No React and no Clerk import: the container
 * hands in the live account and the re-check, and the tests hand in stand-ins.
 *
 * Three things about Clerk's browser client that decide how this is written:
 *
 * - Its user object is replaced after every change, because the answer to a change carries the
 *   account again. So the user is asked for at each step, never kept.
 * - `getSessions()` remembers its first answer for as long as that object lives, an empty list
 *   after a failed request included. A list is only asked of an object that was never asked.
 * - Without a connection it answers a change as if it had been made (it only logs a warning), so
 *   the connection is checked on both sides of every change.
 */
import { ACCOUNT_COPY } from './copy'
import { accountDevices, actionRefusal, googleAccount, isOpenSession, refusalCode, type ClerkDevice, type ClerkEmail, type ClerkExternalAccount, type ClerkPerson } from './clerk-model'
import type { AccountActions, AccountDevice, ActionField, ActionRefusal, ActionResult, AddEmailResult, Read } from './model'
import { askToDelete, type Fetcher } from './removals'

export type ClerkSession = ClerkDevice & { revoke(): Promise<unknown> }

export type ClerkAddress = ClerkEmail & {
  prepareVerification(params: { strategy: 'email_code' }): Promise<unknown>
  attemptVerification(params: { code: string }): Promise<ClerkEmail>
  destroy(): Promise<unknown>
}

type ClerkLink = ClerkExternalAccount & { destroy(): Promise<unknown> }

/** The part of Clerk's user this page changes. */
export type ClerkUser = Omit<ClerkPerson, 'emailAddresses' | 'externalAccounts'> & {
  readonly emailAddresses: readonly ClerkAddress[]
  readonly externalAccounts: readonly ClerkLink[]
  reload(): Promise<unknown>
  update(params: { firstName?: string; lastName?: string; primaryEmailAddressId?: string }): Promise<unknown>
  setProfileImage(params: { file: File | null }): Promise<unknown>
  createEmailAddress(params: { email: string }): Promise<{ id: string }>
  updatePassword(params: { newPassword: string; signOutOfOtherSessions: boolean }): Promise<unknown>
  createExternalAccount(params: { strategy: 'oauth_google'; redirectUrl: string }): Promise<{ verification: { externalVerificationRedirectURL: URL | null } | null }>
  getSessions(): Promise<readonly ClerkSession[]>
}

export type AccountService = Readonly<{
  /** The live user, a new object after every change. Null once signed out. */
  user(): ClerkUser | null
  /** This device's session. */
  sessionId(): string | null
  signOut(): Promise<unknown>
  /** Runs a sensitive change; when Clerk asks who the reader is, asks them and runs it again. */
  recheck<Result>(change: () => Promise<Result>): Promise<Result>
  online(): boolean
  showDevices(devices: Read<readonly AccountDevice[]>): void
  /** Reads again what the server reads: the plan, the watchlist and how the account is deleted. */
  readServer(): void
  /** What is done to the AI apps, which Clerk knows nothing of (`ai-apps.ts`). */
  apps: Pick<AccountActions, 'blockConnection' | 'allowConnection' | 'retryAi'>
  /** Takes the key of the reader's AI out of this browser. */
  forgetKey: () => Promise<void>
  /** Whether Google can be linked, and the way to its page and back. */
  google: Readonly<{ open: boolean; back(): string; go(url: string): void }>
  deletion: Readonly<{
    fetcher: Fetcher
    /** Puts the session on the reader's own account: in an organization the backend refuses the ask. */
    ownAccount(): Promise<unknown>
    freshToken(): Promise<unknown>
    /** Leaves for the closed account's page. */
    leave(): void
  }>
}>

const OK: ActionResult = { ok: true }
const FAILED: ActionRefusal = { ok: false, reason: 'failed' }

/** Signs out this device. Offline, Clerk would forget the session in this browser and leave it open on its side. */
export async function signOut({ online, signOut: leave }: Pick<AccountService, 'online' | 'signOut'>): Promise<ActionResult> {
  if (!online()) return FAILED
  try {
    await leave()
    return OK
  } catch (error) {
    return actionRefusal(error)
  }
}

/**
 * One re-checked change at a time. Clerk has a single window to ask who the reader is, and a second
 * change that needs it takes the window over: the first is then never answered. So a change waits for
 * the one before it, and by then the reader has usually been asked. Closing the window lets go of the
 * changes that were waiting for it too.
 */
function inTurn(recheck: AccountService['recheck']): AccountService['recheck'] {
  let last: Promise<unknown> | null = null
  return async <Result,>(change: () => Promise<Result>): Promise<Result> => {
    const before = last
    const mine = before
      ? before.then(() => {}, (error: unknown) => {
        if (actionRefusal(error).reason === 'cancelled') throw error
      }).then(() => recheck(change))
      : recheck(change)
    last = mine
    try {
      return await mine
    } finally {
      if (last === mine) last = null
    }
  }
}

/** Users whose list of devices Clerk has read and keeps. */
const listed = new WeakSet<object>()

type ClerkAccount = Readonly<{
  actions: AccountActions
  /** Reads the devices and draws them. `waiting` draws the wait first. */
  readDevices(waiting?: boolean): Promise<readonly AccountDevice[] | null>
}>

export function clerkAccount(service: AccountService): ClerkAccount {
  /** The sessions behind the list on the page. */
  let sessions: readonly ClerkSession[] = []
  let reads = 0
  const recheck = inTurn(service.recheck)

  const current = (): ClerkUser => {
    const user = service.user()
    if (!user) throw new Error('No account is signed in')
    return user
  }
  const address = (id: string): ClerkAddress => {
    const found = current().emailAddresses.find((email) => email.id === id)
    if (!found) throw new Error('No such address on this account')
    return found
  }

  /** Clerk's answer to a change brings the account again. When it did not, ask for it. */
  async function refresh(before: ClerkUser) {
    if (service.user() !== before) return
    try {
      await before.reload()
    } catch {
      // The change was made; the page shows it at the next read.
    }
  }

  async function change(act: () => Promise<unknown>, about?: ActionField): Promise<ActionResult> {
    const before = service.user()
    if (!before || !service.online()) return FAILED
    try {
      await act()
    } catch (error) {
      return actionRefusal(error, about)
    }
    if (!service.online()) return FAILED
    await refresh(before)
    return OK
  }

  /* ---------- Devices ---------- */

  async function freshSessions(): Promise<readonly ClerkSession[] | null> {
    let user = service.user()
    if (!user || !service.online()) return null
    try {
      if (listed.has(user)) {
        await user.reload()
        user = service.user()
        if (!user || listed.has(user)) return null
      }
      listed.add(user)
      return await user.getSessions()
    } catch {
      return null
    }
  }

  async function readDevices(waiting = false): Promise<readonly AccountDevice[] | null> {
    const turn = ++reads
    if (waiting) service.showDevices({ status: 'loading' })
    const found = await freshSessions()
    const devices = found && accountDevices(found, service.sessionId())
    // An answer that a later read overtook is still true for whoever asked, but not for the page.
    if (turn === reads) {
      sessions = devices && found ? found : []
      service.showDevices(devices ? { status: 'ready', value: devices } : { status: 'failed' })
    }
    return devices
  }

  /**
   * Ends sessions one after the other, so Clerk asks who the reader is at most once, then reads the
   * list again: it is done when none of `wanted` is on it any more. When that read fails, the
   * answer to each request stands and the list says it did not load.
   */
  async function end(targets: readonly ClerkSession[], wanted: (device: AccountDevice) => boolean): Promise<ActionResult> {
    if (!service.online()) return FAILED
    let refused: ActionRefusal | null = null
    let ended = 0
    for (const session of targets) {
      try {
        await recheck(() => session.revoke())
        ended += 1
      } catch (error) {
        refused = actionRefusal(error)
        if (refused.reason === 'cancelled' || refused.reason === 'limited') break
      }
    }
    if (refused?.reason === 'cancelled' && ended === 0) return refused
    const now = await readDevices()
    if (now === null) return refused ?? (service.online() ? OK : FAILED)
    if (!now.some(wanted)) return OK
    return refused?.reason === 'limited' ? refused : FAILED
  }

  /* ---------- Emails ---------- */

  async function sendCode(emailId: string): Promise<ActionResult> {
    let verified = false
    const result = await change(async () => {
      try {
        await address(emailId).prepareVerification({ strategy: 'email_code' })
      } catch (error) {
        // Verified already, and the page did not know: the read that follows tells it.
        if (refusalCode(error) !== 'verification_already_verified') throw error
        verified = true
      }
    }, 'code')
    return result.ok && verified ? { ok: false, reason: 'field', field: 'email', message: ACCOUNT_COPY.email.noCode } : result
  }

  async function addEmail(typed: string): Promise<AddEmailResult> {
    const wanted = typed.trim()
    // An address still waiting for its code gets a new one.
    const waiting = service.user()?.emailAddresses.find((email) =>
      email.emailAddress.toLowerCase() === wanted.toLowerCase() && email.verification?.status !== 'verified')
    let emailId = waiting?.id ?? null
    if (!emailId) {
      const added = await change(async () => {
        emailId = (await recheck(() => current().createEmailAddress({ email: wanted }))).id
      }, 'email')
      if (added.ok === false) return added
    }
    if (!emailId) return FAILED
    const sent = await sendCode(emailId)
    return sent.ok === false ? sent : { ok: true, emailId }
  }

  async function verifyEmail(emailId: string, code: string): Promise<ActionResult> {
    let verified = false
    const result = await change(async () => {
      try {
        verified = (await address(emailId).attemptVerification({ code })).verification?.status === 'verified'
      } catch (error) {
        // Done already, in another window: what the reader wanted.
        if (refusalCode(error) !== 'verification_already_verified') throw error
        verified = true
      }
    }, 'code')
    return result.ok && !verified ? FAILED : result
  }

  /* ---------- Google ---------- */

  const linkGoogle = async (): Promise<ActionResult> => {
    if (!service.google.open) return FAILED
    return change(async () => {
      const account = await recheck(() => current().createExternalAccount({ strategy: 'oauth_google', redirectUrl: service.google.back() }))
      const next = account.verification?.externalVerificationRedirectURL
      if (!next) throw new Error('Google gave no address to go to')
      service.google.go(next.href)
    })
  }

  const unlinkGoogle = () => change(() => recheck(async () => {
    const google = googleAccount(current().externalAccounts)
    if (!google) throw new Error('Google is not linked')
    await google.destroy()
  }))

  /* ---------- The end of the account ---------- */

  async function deleteAccount(): Promise<ActionResult> {
    const { fetcher, ownAccount, freshToken, leave } = service.deletion
    if (!service.user() || !service.online()) return FAILED
    try {
      await ownAccount()
    } catch {
      return FAILED
    }
    const result = await askToDelete({ fetcher, recheck, freshToken })
    if (result.ok) leave()
    return result
  }

  const actions: AccountActions = {
    saveName: ({ firstName, lastName }) => change(() => current().update({ firstName: firstName.trim(), lastName: lastName.trim() }), 'name'),
    savePhoto: (file) => change(() => current().setProfileImage({ file }), 'photo'),

    addEmail,
    sendCode,
    verifyEmail,
    makePrimary: (emailId) => change(() => recheck(() => current().update({ primaryEmailAddressId: address(emailId).id })), 'email'),
    removeEmail: (emailId) => change(() => recheck(() => address(emailId).destroy()), 'email'),

    savePassword: async ({ password, signOutOthers }) => {
      const result = await change(() => recheck(() => current().updatePassword({ newPassword: password, signOutOfOtherSessions: signOutOthers })), 'password')
      // The password is saved whatever this finds; the list says who is still in.
      if (result.ok && signOutOthers) void readDevices()
      return result
    },
    linkGoogle,
    unlinkGoogle,

    signOutDevice: async (deviceId) => {
      const session = sessions.find((each) => each.id === deviceId)
      return session ? end([session], (device) => device.id === deviceId) : FAILED
    },
    signOutOthers: async () => {
      const thisOne = service.sessionId()
      return end(sessions.filter((each) => each.id !== thisOne && isOpenSession(each)), (device) => !device.current)
    },

    retryDevices: () => void readDevices(true),
    // One request brings them all. What already answered stays on the page meanwhile.
    retryPlan: () => service.readServer(),
    retryWatchlist: () => service.readServer(),
    retryDeletion: () => service.readServer(),

    signOut: () => signOut(service),

    ...service.apps,
    // It is this browser's to forget: no server is asked.
    disconnectKey: async () => {
      await service.forgetKey()
      return OK
    },

    deleteAccount,
  }

  return { actions, readDevices }
}
