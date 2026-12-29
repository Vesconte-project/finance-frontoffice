/*
 * What the account page draws and does, as plain data. No Clerk type crosses this
 * line: the signed-in container (components/account/AccountContainer.tsx) maps
 * Clerk and the platform into it, and the state gallery (/qa/account) fills it
 * with invented people. The page reads this and nothing else.
 *
 * A part that is read on its own carries its own `Read`, so one slow or failed
 * read never holds the page or passes for an empty list or a zero.
 */
import type { ConnectionHere } from '../assistant/connection'

export type Read<T> =
  | Readonly<{ status: 'loading' }>
  | Readonly<{ status: 'failed' }>
  | Readonly<{ status: 'ready'; value: T }>

export type AccountEmail = Readonly<{
  id: string
  address: string
  primary: boolean
  verified: boolean
  /** The address belongs to a linked sign-in (Google) and leaves with it. */
  linked: boolean
}>

export type AccountPerson = Readonly<{
  /** `user_…`: the id support receives in a data or deletion request. */
  id: string
  firstName: string
  lastName: string
  /** Null when the reader never gave a name; the page then opens on the email address. */
  name: string | null
  /** Null when there is no photo of their own: draw the initial. */
  photoUrl: string | null
  emails: readonly AccountEmail[]
  /** ISO date the account was opened. At most one dated row, low on the page. */
  openedAt: string | null
}>

export type AccountSignIn = Readonly<{
  hasPassword: boolean
  /** The Google account linked to sign in. `verified: false` is a link that failed. */
  google: Readonly<{ id: string; email: string; verified: boolean }> | null
}>

export type AccountDevice = Readonly<{
  id: string
  current: boolean
  /** "Chrome on macOS". Null when the browser did not say. */
  label: string | null
  kind: 'desktop' | 'phone'
  /** "Example City, EX". Null when not known. The IP address is never carried. */
  place: string | null
  lastActiveAt: string
}>

/** The plans this site has a name for. */
export type KnownPlan = 'free' | 'pro' | 'premium' | 'internal'
/** A plan as the backend names it: one of those, or a plan added there since. */
export type PlanKey = KnownPlan | (string & {})

/*
 * `open`: this account can use it now. `plan`: a paid plan opens it.
 * `not-open`: released to nobody yet, whatever the plan. `unknown`: closed for a
 * reason this site does not know. `closed`: the account's paid plan has it, and
 * billing keeps it closed until it is confirmed.
 */
export type PlanRowState = 'open' | 'plan' | 'closed' | 'not-open' | 'unknown'
export type PlanRow = Readonly<{ key: string; label: string; href: string | null; state: PlanRowState }>

export type AccountPlanModel = Readonly<{
  /** Null when there is a paid plan and no name for it is served, open or not: never guess Pro or Premium, never call it Free. */
  key: PlanKey | null
  /** A paid plan holds now. A plan can be named and not in force (a lapsed subscription); Free has nothing to be in force. */
  inForce: boolean
  rows: readonly PlanRow[]
  /** Years of statements the account opens. `all` has no length: never draw it as a number. */
  years: number | 'all'
  billing: Readonly<{
    accountId: string
    canManage: boolean
    hasCustomer: boolean
    /** When the billing service last confirmed the plan. */
    confirmedAt: string | null
  }>
}>

export type AiConnection = Readonly<{
  id: string
  /** The app's own address. No app name is served, so none is shown. */
  host: string
  /** `unconfirmed`: the answer to a press was lost, and no list has told since. `gone`: the account no longer has it. */
  status: 'active' | 'blocked' | 'expired' | 'unconfirmed' | 'gone'
  /** With `unconfirmed`, what was asked. Asking it again is safe. */
  asked?: 'block' | 'allow'
  firstSeenAt: string
  lastUsedAt: string | null
}>

/** Which sides of the AI room are open, and to whom: an answer may arrive when someone else is signed in. */
export type AiOpen = Readonly<{
  reader: string | null
  apps: boolean
  /** The address of the chat's frame, or null while the chat is closed. */
  chat: string | null
  /** An AI app can also prepare a Model Lab test. */
  preparedTests: boolean
}>

/** The apps as the server read them, for `reader`. `readAt` is its time when the reading began: what changed before it is in the list. */
export type AiAppsServed = Readonly<{ reader: string | null } & ({ ok: true; readAt: number; apps: readonly AiConnection[] } | { ok: false })>

type BeingBuilt = Readonly<{ status: 'being-built' }>

/*
 * `being-built` while neither side is open to the reader. Each side opens on its own, so a side of
 * an open room can still be being built.
 *
 * The reader's key is not theirs to keep at Vesconte: they connect OpenRouter in the assistant and the
 * key stays in their browser. `key` is what this browser says of it (`lib/assistant/connection.ts`).
 */
export type AccountAi =
  | BeingBuilt
  | Readonly<{
    status: 'ready'
    connections: Read<readonly AiConnection[]> | BeingBuilt
    key: ConnectionHere | BeingBuilt
    /** An AI app can also prepare a Model Lab test, so it does more than read. */
    preparedTests?: boolean
  }>

/** What the reader keeps on the site: the companies on their watchlist, in their own order. */
type AccountWork = Readonly<{ watchlist: Read<readonly string[]> }>

/**
 * How the account is deleted: `here`, by the reader, with 30 days to change their mind; or by an
 * email to support, while the backend does not serve it yet.
 */
export type AccountDeletion = 'here' | 'support'

export type AccountOptions = Readonly<{
  /** Google can be linked. False until its credentials exist in production. */
  google: boolean
}>

export type AccountModel = Readonly<{
  person: AccountPerson
  signIn: AccountSignIn
  /** Always holds the current device when ready: an empty answer is a failed read. */
  devices: Read<readonly AccountDevice[]>
  plan: Read<AccountPlanModel>
  ai: AccountAi
  work: AccountWork
  deletion: Read<AccountDeletion>
  options: AccountOptions
}>

export type ActionField = 'name' | 'photo' | 'email' | 'code' | 'password'

/**
 * `cancelled` is the reader closing the identity check: nothing happened, so say nothing. `refused`
 * carries the one sentence that says why, and what to do about it.
 */
export type ActionResult =
  | Readonly<{ ok: true }>
  | Readonly<{ ok: false; reason: 'cancelled' }>
  | Readonly<{ ok: false; reason: 'field'; field: ActionField; message: string }>
  /** The server said no, for a reason with words of its own. */
  | Readonly<{ ok: false; reason: 'refused'; message: string }>
  /** `unconfirmed`: the answer was lost, so nobody knows whether it was done. */
  | Readonly<{ ok: false; reason: 'limited' | 'failed' | 'unconfirmed' }>

export type ActionRefusal = Exclude<ActionResult, { ok: true }>
/** The new address, by id: the reader verifies it next, before the account has been read again. */
export type AddEmailResult = Readonly<{ ok: true; emailId: string }> | ActionRefusal

export type AccountActions = Readonly<{
  saveName(input: Readonly<{ firstName: string; lastName: string }>): Promise<ActionResult>
  savePhoto(file: File | null): Promise<ActionResult>
  /** Adds the address and sends it a 6-digit code. */
  addEmail(address: string): Promise<AddEmailResult>
  sendCode(emailId: string): Promise<ActionResult>
  verifyEmail(emailId: string, code: string): Promise<ActionResult>
  makePrimary(emailId: string): Promise<ActionResult>
  removeEmail(emailId: string): Promise<ActionResult>
  savePassword(input: Readonly<{ password: string; signOutOthers: boolean }>): Promise<ActionResult>
  linkGoogle(): Promise<ActionResult>
  unlinkGoogle(): Promise<ActionResult>
  signOutDevice(deviceId: string): Promise<ActionResult>
  /** Ends every session but this one. `failed` when any of them is still open. */
  signOutOthers(): Promise<ActionResult>
  retryDevices(): void
  retryPlan(): void
  retryWatchlist(): void
  /** Reads the AI apps again when they failed. */
  retryAi(): void
  signOut(): Promise<ActionResult>
  blockConnection(id: string): Promise<ActionResult>
  allowConnection(id: string): Promise<ActionResult>
  /** This browser forgets the key of the assistant; it goes on working at OpenRouter. */
  disconnectKey(): Promise<ActionResult>
  /** Closes the account at once and leaves for the page where it can still be kept (`/account/closing`). */
  deleteAccount(): Promise<ActionResult>
  retryDeletion(): void
}>

export const ACCOUNT_SECTIONS = ['overview', 'security', 'connections', 'plan'] as const
export type AccountSection = (typeof ACCOUNT_SECTIONS)[number]

/** `base` is `/account`, or the gallery's own path. The section addresses are the same under both. */
export function sectionHref(base: string, section: AccountSection, query = ''): string {
  return `${base}${section === 'overview' ? '' : `/${section}`}${query}`
}

export type AccountPageProps = Readonly<{
  model: AccountModel
  actions: AccountActions
  section: AccountSection
  /** `/account` in the product. */
  base: string
  /** Kept on every section link: the gallery's `?state=…`. Empty in the product. */
  query?: string
}>
