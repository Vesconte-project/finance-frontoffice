/*
 * Clerk's account in the account page's own terms (`model.ts`): the reader, their ways in, their
 * devices, and what a refused change means. Pure: no request, no session and no Clerk import, so
 * plain objects test it. The shapes below are the parts of Clerk's resources that are read; the
 * type check holds them to the installed ones where the container passes the real thing.
 *
 * Clerk serves the IP address of every device. It is not in these shapes, so it cannot be drawn.
 */
import { ACCOUNT_COPY } from './copy'
import type { AccountDevice, AccountEmail, AccountPerson, AccountSignIn, ActionField, ActionRefusal } from './model'

type ClerkVerification = Readonly<{ status: string | null }>

export type ClerkEmail = Readonly<{
  id: string
  emailAddress: string
  verification: ClerkVerification | null
  linkedTo: readonly unknown[]
}>

export type ClerkExternalAccount = Readonly<{
  id: string
  provider: string
  emailAddress: string
  verification: ClerkVerification | null
}>

export type ClerkPerson = Readonly<{
  id: string
  firstName: string | null
  lastName: string | null
  imageUrl: string
  /** False when the picture is the one Clerk draws for everybody. */
  hasImage: boolean
  primaryEmailAddressId: string | null
  emailAddresses: readonly ClerkEmail[]
  externalAccounts: readonly ClerkExternalAccount[]
  passwordEnabled: boolean
  createdAt: Date | null
}>

export type ClerkDevice = Readonly<{
  id: string
  status: string
  lastActiveAt: Date
  latestActivity: Readonly<{
    browserName?: string
    deviceType?: string
    city?: string
    country?: string
    isMobile?: boolean
  }>
}>

const isoDate = (value: Date | null | undefined): string | null =>
  value instanceof Date && Number.isFinite(value.getTime()) ? value.toISOString() : null

const isVerified = (verification: ClerkVerification | null | undefined) => verification?.status === 'verified'

/**
 * The reader. Null when there is no address: every account has one, so that is an answer that did
 * not arrive (while its service is down Clerk hands out a reader with nothing but an id), not a
 * reader without a name.
 */
export function accountPerson(user: ClerkPerson): AccountPerson | null {
  if (user.emailAddresses.length === 0) return null
  const firstName = user.firstName?.trim() ?? ''
  const lastName = user.lastName?.trim() ?? ''
  const emails = user.emailAddresses.map((email): AccountEmail => ({
    id: email.id,
    address: email.emailAddress,
    primary: email.id === user.primaryEmailAddressId,
    verified: isVerified(email.verification),
    linked: email.linkedTo.length > 0,
  }))
  return {
    id: user.id,
    firstName,
    lastName,
    name: [firstName, lastName].filter(Boolean).join(' ') || null,
    photoUrl: user.hasImage && user.imageUrl ? user.imageUrl : null,
    // The primary address first; the others in the order they were added.
    emails: [...emails].sort((a, b) => Number(b.primary) - Number(a.primary)),
    openedAt: isoDate(user.createdAt),
  }
}

/** The Google account the reader signs in with: a finished link before one that never was. */
export function googleAccount<Account extends ClerkExternalAccount>(accounts: readonly Account[]): Account | null {
  const google = accounts.filter((account) => account.provider.replace(/^oauth_/, '') === 'google')
  return google.find((account) => isVerified(account.verification)) ?? google[0] ?? null
}

export function accountSignIn(user: Pick<ClerkPerson, 'passwordEnabled' | 'externalAccounts'>): AccountSignIn {
  const google = googleAccount(user.externalAccounts)
  return {
    hasPassword: user.passwordEnabled,
    google: google ? { id: google.id, email: google.emailAddress, verified: isVerified(google.verification) } : null,
  }
}

/** Clerk names the machine as the browser does. */
const SYSTEMS: Readonly<Record<string, string>> = { Macintosh: 'macOS' }

const known = (text: string | undefined): string | null => {
  const value = text?.trim()
  return value && !/^unknown$/i.test(value) ? value : null
}

/** Whether Clerk still lets this one in. */
export const isOpenSession = (session: Pick<ClerkDevice, 'status'>) => session.status === 'active' || session.status === 'pending'

/**
 * The devices signed in now. Null when the list is empty or leaves out the device that asked for
 * it: Clerk answers a request that failed with an empty list, and this device is always on it.
 */
export function accountDevices(sessions: readonly ClerkDevice[], currentSessionId: string | null): readonly AccountDevice[] | null {
  const open = sessions.filter(isOpenSession)
  if (!open.some((session) => session.id === currentSessionId)) return null
  return open.map(({ id, latestActivity: seen, lastActiveAt }): AccountDevice => {
    const browser = known(seen?.browserName)
    const machine = known(seen?.deviceType)
    const system = machine ? SYSTEMS[machine] ?? machine : null
    return {
      id,
      current: id === currentSessionId,
      label: browser && system ? `${browser} on ${system}` : browser ?? system,
      kind: seen?.isMobile ? 'phone' : 'desktop',
      place: [known(seen?.city), known(seen?.country)].filter(Boolean).join(', ') || null,
      lastActiveAt: isoDate(lastActiveAt) ?? '',
    }
  })
}

/* ---------- What a refusal means ---------- */

const { email, password, photo } = ACCOUNT_COPY
const LEAKED = 'This password appeared in a data leak. Choose another.'
const NO_CODE = 'That code no longer works. Send a new one.'
const LAST_WAY_IN = 'This is your last way to sign in. Add another first.'

/** Clerk's codes the reader can act on, each at the field it is about. */
const FIELD_REFUSALS: Readonly<Record<string, readonly [ActionField, string]>> = {
  form_code_incorrect: ['code', 'That code is not right. Check the newest email.'],
  verification_expired: ['code', NO_CODE],
  verification_failed: ['code', NO_CODE],
  verification_missing: ['code', NO_CODE],
  verification_not_sent: ['code', NO_CODE],
  verification_code_not_sent: ['code', NO_CODE],

  form_identifier_exists: ['email', 'Another account uses this address.'],
  form_email_address_blocked: ['email', 'Temporary addresses are not accepted. Use another.'],
  too_many_unverified_identifications: ['email', 'Verify or remove another address first.'],
  delete_linked_identification_disallowed: ['email', 'This address leaves when you unlink Google.'],
  last_required_identification_deletion_failed: ['email', LAST_WAY_IN],
  identification_deletion_failed: ['email', LAST_WAY_IN],

  form_password_pwned: ['password', LEAKED],
  form_password_compromised: ['password', LEAKED],
  form_password_length_too_short: ['password', password.short],
  form_password_length_too_long: ['password', password.long],
  form_password_size_in_bytes_exceeded: ['password', 'This password is too long. Choose a shorter one.'],
  form_password_not_strong_enough: ['password', 'This password is too easy to guess. Choose another.'],
  form_password_matches_identifier: ['password', 'Your password cannot be your email address.'],
  form_new_password_matches_current: ['password', 'This is already your password. Choose another.'],

  image_too_large: ['photo', photo.tooLarge],
  request_body_too_large: ['photo', photo.tooLarge],
}

/** Clerk's name for what it refused, and our field. */
const PARAMS: Readonly<Record<string, ActionField>> = {
  first_name: 'name',
  last_name: 'name',
  file: 'photo',
  email_address: 'email',
  code: 'code',
  password: 'password',
  new_password: 'password',
}

type Refused = Readonly<{ code?: unknown; status?: unknown; errors?: unknown }>
type Reason = Readonly<{ code?: string; message?: string; longMessage?: string; meta?: Readonly<{ paramName?: string }> }>

/** The first reason Clerk gave, whatever kind of error carries it. */
function reasonOf(error: unknown): Reason | null {
  if (typeof error !== 'object' || error === null) return null
  const { errors, code } = error as Refused
  if (Array.isArray(errors) && typeof errors[0] === 'object' && errors[0] !== null) return errors[0] as Reason
  return typeof code === 'string' ? { code } : null
}

/** Clerk's own code for a refusal, or null when it gave none. */
export function refusalCode(error: unknown): string | null {
  return reasonOf(error)?.code ?? null
}

/**
 * Anything Clerk throws, as the page's answer. A closed identity check is `cancelled`, too many
 * tries is `limited`, a reason about one field is told at that field, and the rest is `failed`,
 * without the service's own wording. `about` is what was being changed: Clerk refuses a picture it
 * cannot read without saying it is about the picture.
 */
export function actionRefusal(error: unknown, about?: ActionField): ActionRefusal {
  const reason = reasonOf(error)
  const code = reason?.code ?? ''
  const status = (error as Refused | null | undefined)?.status
  if (code === 'reverification_cancelled') return { ok: false, reason: 'cancelled' }
  if (status === 429 || code === 'too_many_requests' || code === 'user_locked') return { ok: false, reason: 'limited' }
  if (Object.hasOwn(FIELD_REFUSALS, code)) {
    const [field, message] = FIELD_REFUSALS[code]
    return { ok: false, reason: 'field', field, message }
  }
  if (about === 'photo' && code === 'request_body_invalid') return { ok: false, reason: 'field', field: 'photo', message: photo.wrongType }

  const param = reason?.meta?.paramName ?? ''
  const field = Object.hasOwn(PARAMS, param) ? PARAMS[param] : null
  if (field === 'email' && code === 'form_param_format_invalid') return { ok: false, reason: 'field', field, message: email.invalid }
  // A rule set in Clerk that this page does not know (a password with a digit, say): its words, at the field.
  const message = reason?.longMessage?.trim() || reason?.message?.trim()
  return field && message ? { ok: false, reason: 'field', field, message } : { ok: false, reason: 'failed' }
}
