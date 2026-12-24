/*
 * The account in words: pure functions from `lib/account/model.ts` to what the page says.
 * No request, no session, no clock, so the server and the browser write the same text.
 * Nothing here guesses: a value the account does not hold comes back null and the caller
 * draws `MissingValue`.
 */
import { formatFullDay, parseDate, type DateInput } from '../format-date'
import { HISTORY_YEARS } from '../statement-period'
import { ACCOUNT_COPY, PROVIDER_NAMES, fillCopy } from './copy'
import { PLAN_ROW_WORDS, planLapsed, planName as nameOfPlan } from './plan-model'
import type {
  AccountDevice,
  AccountEmail,
  AccountPerson,
  AccountPlanModel,
  AccountSignIn,
  AiConnection,
  AiKey,
  AiProvider,
  PlanRowState,
  Read,
} from './model'

/* ---------- Words and dates ---------- */

/** "1 device", "3 devices". */
export function countOf(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`
}

/** `Dec 22, 2026`: every date on the account page, to the day. Null when there is none. */
export function day(value: DateInput | null | undefined): string | null {
  return formatFullDay(value)
}

/* ---------- The person ---------- */

export function primaryEmail(person: Pick<AccountPerson, 'emails'>): AccountEmail | null {
  return person.emails.find((email) => email.primary) ?? null
}

/** The name the page opens on: the reader's own, or their primary address when they gave none. */
export function displayName(person: Pick<AccountPerson, 'name' | 'emails'>): string | null {
  return person.name?.trim() || primaryEmail(person)?.address || person.emails[0]?.address || null
}

/** One letter, as in the header. Empty when there is nothing to take it from. */
export function initial(person: Pick<AccountPerson, 'name' | 'emails'>): string {
  const from = person.name?.trim() || (displayName(person)?.split('@')[0] ?? '')
  return Array.from(from).find((letter) => /[\p{L}\p{N}]/u.test(letter))?.toLocaleUpperCase('en') ?? ''
}

/**
 * An address in the pieces it may break between: after a dot, or before its @. Never inside a word
 * it could keep, because a reader checks an address letter by letter.
 */
export function addressPieces(address: string): readonly string[] {
  return address.match(/@?[^.@]+\.?|[.@]/g) ?? [address]
}

/** The one mark beside an address: `Primary`, `Not verified`, `From Google`, or none. A primary address is known by that first. */
export function emailLabel(email: AccountEmail): string | null {
  const { primary, notVerified, fromGoogle } = ACCOUNT_COPY.email
  if (!email.verified) return email.primary ? `${primary}, ${notVerified.toLowerCase()}` : notVerified
  if (email.primary) return primary
  return email.linked ? fromGoogle : null
}

/** What can be done to an address. A primary one stays until another takes its place (`change`); a linked one leaves with Google. */
export function emailOptions(email: AccountEmail): Readonly<{ verify: boolean; change: boolean; makePrimary: boolean; remove: boolean }> {
  return { verify: !email.verified, change: email.primary, makePrimary: email.verified && !email.primary, remove: !email.primary && !email.linked }
}

/* ---------- Ways in ---------- */

type SignInFact = Readonly<{
  key: 'password' | 'google'
  label: string
  /** The state in words: `Set`, `Not set`, the linked address, `Not linked`, `Link not finished`. */
  value: string
  /** It signs the reader in today. */
  active: boolean
}>

/** Password first, then Google. Google is left out when it is not linked and cannot be (`canLinkGoogle` false). */
export function signInFacts(signIn: AccountSignIn, canLinkGoogle = false): readonly SignInFact[] {
  const { google, password } = ACCOUNT_COPY
  const facts: SignInFact[] = [
    { key: 'password', label: 'Password', value: signIn.hasPassword ? password.isSet : password.notSet, active: signIn.hasPassword },
  ]
  if (signIn.google) {
    facts.push({ key: 'google', label: 'Google', value: signIn.google.verified ? signIn.google.email : google.notFinished, active: signIn.google.verified })
  } else if (canLinkGoogle) {
    facts.push({ key: 'google', label: 'Google', value: google.notLinked, active: false })
  }
  return facts
}

/* ---------- Devices ---------- */

type DeviceFacts = Readonly<{
  /** `Chrome on macOS`, or `Phone` / `Computer` when the browser did not say. */
  name: string
  /** Null when not known. */
  place: string | null
  /** `This device`, or the day it was last active. Null when that date cannot be read. */
  lastActive: string | null
  current: boolean
}>

export function deviceFacts(device: AccountDevice): DeviceFacts {
  const { current, phone, computer } = ACCOUNT_COPY.devices
  return {
    name: device.label?.trim() || (device.kind === 'phone' ? phone : computer),
    place: device.place?.trim() || null,
    lastActive: device.current ? current : day(device.lastActiveAt),
    current: device.current,
  }
}

/** This device first, then the others from the last used to the longest unused. */
export function orderDevices(devices: readonly AccountDevice[]): readonly AccountDevice[] {
  const time = (device: AccountDevice) => parseDate(device.lastActiveAt)?.getTime() ?? 0
  return [...devices].sort((a, b) => Number(b.current) - Number(a.current) || time(b) - time(a))
}

/** Every device but this one; none while the list is loading or failed, which is not the same as zero. */
export function otherDevices(devices: Read<readonly AccountDevice[]>): readonly AccountDevice[] {
  return devices.status === 'ready' ? orderDevices(devices.value).filter((device) => !device.current) : []
}

/* ---------- Plan ---------- */

/** `Free`, `Pro`, `Premium`, `Internal`, or `Paid plan` when no name is served: never Pro against Premium. */
export function planName(plan: Pick<AccountPlanModel, 'key'>): string {
  return nameOfPlan(plan.key)
}

/** `5 years of company statements`, `All years of company statements`. */
export function yearsLine(years: AccountPlanModel['years']): string {
  return years === 'all' ? ACCOUNT_COPY.plan.allYears : fillCopy(ACCOUNT_COPY.plan.years, { count: countOf(years, 'year') })
}

/**
 * What stands beside the plan's name: whether a paid one is in force, then the history the account
 * reads now, which is what the drawing's years are years of. Free has nothing to be in force, and a
 * plan closed by billing has its own sentence (`closedLine`), so neither says it here.
 */
export function planFacts(plan: Pick<AccountPlanModel, 'key' | 'inForce' | 'years' | 'billing'>): readonly string[] {
  const { inForce, notInForce } = ACCOUNT_COPY.plan
  const years = yearsLine(plan.years)
  if (planLapsed(plan)) return closedLine(plan) === null ? [notInForce, years] : [years]
  return plan.inForce ? [inForce, years] : [years]
}

/**
 * The plate beside the reader's name: the plan, and what is not true of it now. Null while the plan
 * is read; a read that failed says so, and is never a plan.
 */
export function planPlate(read: Read<AccountPlanModel>): Readonly<{ name: string; note: string | null }> | null {
  if (read.status === 'loading') return null
  if (read.status === 'failed') return { name: ACCOUNT_COPY.plan.notLoaded, note: null }
  return { name: planName(read.value), note: planLapsed(read.value) ? ACCOUNT_COPY.plan.notInForce : null }
}

/**
 * Why a paid plan opens nothing now: `Pro is closed until billing is confirmed.` Null when nothing is
 * closed, and for a plan nobody bills (one an admin gave), whose end is not a matter of billing.
 */
export function closedLine(plan: Pick<AccountPlanModel, 'key' | 'inForce' | 'billing'>): string | null {
  if (!planLapsed(plan) || !plan.billing.hasCustomer) return null
  return plan.key === null ? ACCOUNT_COPY.plan.closedUnnamed : fillCopy(ACCOUNT_COPY.plan.closed, { name: planName(plan) })
}

/** A row's state in words: `Open`, `With Pro`, `Closed`, `Not released yet`, `Not known`. */
export function rowStateLabel(state: PlanRowState): string {
  return PLAN_ROW_WORDS[state]
}

/** `Billing last confirmed Dec 2, 2026`: when billing last confirmed the plan. Null when it never did. */
export function confirmedLine(plan: Pick<AccountPlanModel, 'billing'>): string | null {
  const confirmed = day(plan.billing.confirmedAt)
  return confirmed ? fillCopy(ACCOUNT_COPY.plan.confirmed, { day: confirmed }) : null
}

/**
 * Whether there is a billing portal to open: `portal` for a billing customer who may manage it, whatever the
 * plan; `admin` when someone else in the account does; `none` when the account never paid.
 */
export function billingAccess(plan: Pick<AccountPlanModel, 'billing'>): 'portal' | 'admin' | 'none' {
  if (!plan.billing.hasCustomer) return 'none'
  return plan.billing.canManage ? 'portal' : 'admin'
}

/** Years of statements by reader, for a drawing. `all` has no length: never draw it as a number of years. */
export const STATEMENT_YEARS: ReadonlyArray<Readonly<{ key: 'visitor' | 'free' | 'paid'; label: string; years: number | 'all' }>> = [
  { key: 'visitor', label: 'Visitor', years: HISTORY_YEARS.anonymous },
  { key: 'free', label: 'Free', years: HISTORY_YEARS.free },
  { key: 'paid', label: 'Pro and Premium', years: HISTORY_YEARS.subscription ?? 'all' },
]

/* ---------- AI ---------- */

export function providerName(provider: AiProvider): string {
  return PROVIDER_NAMES[provider]
}

/** `sk-ant-••••4f2a`: the provider's own prefix and the last four characters, the only parts kept. */
export function keyText(key: Pick<AiKey, 'prefix' | 'lastFour'>): string {
  return `${key.prefix}••••${key.lastFour}`
}

/** The same key for a screen reader: `API key ending 4f2a`. */
export function keyLabel(key: Pick<AiKey, 'lastFour'>): string {
  return fillCopy(ACCOUNT_COPY.ai.key.ending, { last: key.lastFour })
}

export function keyStatus(key: Pick<AiKey, 'provider' | 'status'>): Readonly<{ label: string; line: string | null }> {
  const { status, statusLine } = ACCOUNT_COPY.ai.key
  const line = statusLine[key.status]
  return { label: status[key.status], line: line ? fillCopy(line, { name: providerName(key.provider) }) : null }
}

/** Whose key it is, from how it starts. Null when the start is not one we know. */
export function keyOwner(key: string): AiProvider | null {
  if (key.startsWith('sk-ant-')) return 'anthropic'
  if (key.startsWith('xai-')) return 'xai'
  return key.startsWith('sk-') ? 'openai' : null
}

/**
 * What is wrong with a pasted key before anyone is asked about it, or null. A sign-in token of a
 * subscription (`sk-ant-oat…`) and an administrator's key (`sk-ant-admin…`, `sk-admin-…`) are not
 * API keys and never leave the browser.
 */
export function keyProblem(typed: string, provider: AiProvider): string | null {
  const copy = ACCOUNT_COPY.ai.key
  const key = typed.trim()
  if (!key || /\s/.test(key)) return fillCopy(copy.missing, { name: providerName(provider) })
  if (/^sk-ant-(oat|ort|sid|admin)|^sk-admin-/.test(key)) return copy.notAnApiKey
  const owner = keyOwner(key)
  return owner && owner !== provider ? fillCopy(copy.otherProvider, { name: providerName(owner) }) : null
}

type ConnectionFacts = Readonly<{ host: string; status: string; lastUsed: string }>

export function connectionFacts(connection: AiConnection): ConnectionFacts {
  const { status, notUsed } = ACCOUNT_COPY.ai.app
  return {
    host: connection.host,
    status: status[connection.status],
    lastUsed: day(connection.lastUsedAt) ?? notUsed,
  }
}

/* ---------- What a form checks before it is sent ---------- */

export const PHOTO_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'] as const
/** 10 MB as the sign-in service counts it. */
const PHOTO_MAX_BYTES = 10_000_000

export function photoProblem(file: Readonly<{ type: string; size: number }>): string | null {
  const copy = ACCOUNT_COPY.photo
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) return copy.wrongType
  if (file.size === 0) return copy.empty
  return file.size > PHOTO_MAX_BYTES ? copy.tooLarge : null
}

/** Only what is plainly not an address: the server has the last word. */
export function emailProblem(typed: string, person: Pick<AccountPerson, 'emails'>): string | null {
  const address = typed.trim()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return ACCOUNT_COPY.email.invalid
  return findEmail(person, address)?.verified ? ACCOUNT_COPY.email.alreadyYours : null
}

export function findEmail(person: Pick<AccountPerson, 'emails'>, typed: string): AccountEmail | null {
  const address = typed.trim().toLowerCase()
  return person.emails.find((email) => email.address.toLowerCase() === address) ?? null
}

export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 72

export function passwordProblem(password: string): string | null {
  if (password.length < PASSWORD_MIN) return ACCOUNT_COPY.password.short
  return password.length > PASSWORD_MAX ? ACCOUNT_COPY.password.long : null
}

export const CODE_LENGTH = 6

/** The digits of what was typed or pasted (`123 456`, `Code: 123456`), at most six. */
export function codeDigits(typed: string): string {
  return typed.replace(/\D/g, '').slice(0, CODE_LENGTH)
}
