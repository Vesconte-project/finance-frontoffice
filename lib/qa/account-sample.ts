import type { AccountDevice, AccountEmail, AccountModel, AccountPerson, AccountPlanModel, AccountSignIn, AiConnection, PlanKey, Read } from '../account/model'
import { accountPlanModel } from '../account/plan-model'
import type { ClosingAnswer } from '../account/removals'
import type { ConnectionHere } from '../assistant/connection'
import type { PlatformFeature } from '../platform-server'

/*
 * Made-up accounts for `/qa/account`, where the account page is
 * drawn without a session. Ada Marlow does not exist, every address is under the
 * reserved example domains, and the cities are invented. No IP address is written
 * here, because the page never receives one.
 */

/** The moment every date below is counted from, so two captures of one state are the same. */
export const SAMPLE_NOW = '2026-12-22T14:30:00Z'

export const ACCOUNT_STATES = [
  'free', 'pro', 'premium', 'internal', 'unnamed', 'new-plan', 'past-due', 'plan-failed', 'devices-failed', 'long', 'loading', 'ai-open', 'ai-apps', 'ai-chat', 'ai-tests', 'ai-doubt',
  'ai-ended', 'ai-reload', 'ai-failed', 'delete-by-email', 'delete-failed',
] as const
export type AccountState = (typeof ACCOUNT_STATES)[number]

/** What each state is there to show, in the words of the gallery's list. */
export const ACCOUNT_STATE_NOTES: Record<AccountState, string> = {
  free: 'New Free account: one device, no photo, empty watchlist',
  pro: 'Pro: photo, Google linked, four devices, two emails',
  premium: 'Premium: Google not linked, an email to verify',
  internal: 'Internal: Model Lab runs open, no billing account',
  unnamed: 'Paid features open, plan name not served, no password',
  'new-plan': 'A plan the site has no name for, with the paid features',
  'past-due': 'Pro named but not in force, a Google link that failed',
  'plan-failed': 'Plan and watchlist did not load',
  'devices-failed': 'Devices did not load, no name given',
  long: 'Long name, email, place and device names',
  loading: 'Plan, devices, watchlist and account deletion still loading',
  'ai-open': 'Two AI apps, and OpenRouter connected in this browser',
  'ai-apps': 'Two AI apps, the API key side still being built',
  'ai-chat': 'OpenRouter not connected, the AI app side still being built',
  'ai-tests': 'No AI app yet; one could also prepare a Model Lab test',
  'ai-doubt': 'One app whose last change was not confirmed, one expired',
  'ai-ended': 'No AI app yet, and the connection to OpenRouter ended',
  'ai-reload': 'OpenRouter in a browser that keeps nothing: connected until a reload, with a key that has no end',
  'ai-failed': 'The AI apps did not load',
  'delete-by-email': 'Deleting the account asks support, while the backend does not do it',
  'delete-failed': 'How the account is deleted did not load',
}

const NOW = Date.parse(SAMPLE_NOW)
const MINUTE = 60_000
const DAY = 86_400_000
const ago = (ms: number) => new Date(NOW - ms).toISOString()
const daysAgo = (days: number) => ago(days * DAY)
const ready = <T>(value: T): Read<T> => ({ status: 'ready', value })
const FAILED = { status: 'failed' } as const

/** Invented codes, as in the site's other samples (`lib/qa/ranking-sample.ts`): `QAC`, `QAJ`, … No company has one. */
const code = (place: number): string => (place < 26 ? '' : code(Math.floor(place / 26) - 1)) + String.fromCharCode(65 + (place % 26))
const followed = (count: number): Read<readonly string[]> => ready(Array.from({ length: count }, (_, index) => `QA${code(index * 7 + 2)}`))
const LOADING = { status: 'loading' } as const

/** A drawn figure, not a photograph of anyone. Inline, so the page asks no other host for it. */
const PHOTO = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#c9d3da"/><path d="M0 62 30 40l22 16 20-12 24 18v34H0z" fill="#aebcc6"/><path d="M42 48h12v18H42z" fill="#d6b7a0"/><circle cx="48" cy="39" r="16" fill="#e4c9b4"/><path d="M31 40c-2-18 8-25 18-25s19 7 16 26c-4-9-9-13-17-13-7 0-13 3-17 12z" fill="#4a3a33"/><path d="M16 96c2-24 12-33 26-34 3 5 9 5 12 0 14 1 24 10 26 34z" fill="#33485a"/></svg>',
)}`

const email = (id: string, address: string, marks: Partial<Omit<AccountEmail, 'id' | 'address'>> = {}): AccountEmail =>
  ({ id, address, primary: false, verified: true, linked: false, ...marks })

const PRIMARY = email('idn_sample1', 'ada.marlow@example.com', { primary: true })
/** The Google account every link in the gallery ends on. */
export const SAMPLE_GOOGLE = { id: 'eac_sample1', email: 'ada.marlow@example.org', verified: true } as const

const ADA: AccountPerson = {
  id: 'user_sampleAdaMarlow',
  firstName: 'Ada',
  lastName: 'Marlow',
  name: 'Ada Marlow',
  photoUrl: null,
  emails: [PRIMARY],
  openedAt: '2026-03-14T10:00:00.000Z',
}

const THIS_DEVICE: AccountDevice = {
  id: 'sess_sample1', current: true, label: 'Chrome on macOS', kind: 'desktop', place: 'Example City, EX', lastActiveAt: SAMPLE_NOW,
}
const PHONE: AccountDevice = {
  id: 'sess_sample2', current: false, label: 'Safari on iPhone', kind: 'phone', place: 'Example City, EX', lastActiveAt: ago(47 * MINUTE),
}
const WORK_PC: AccountDevice = {
  id: 'sess_sample3', current: false, label: 'Edge on Windows', kind: 'desktop', place: 'Sample Harbour, EX', lastActiveAt: daysAgo(3),
}
const OLD_PHONE: AccountDevice = {
  id: 'sess_sample4', current: false, label: 'Chrome on Android', kind: 'phone', place: 'Placeholder Point, EX', lastActiveAt: daysAgo(19),
}
/** A browser that said nothing about itself, from a place nobody could name. */
const UNKNOWN_DEVICE: AccountDevice = {
  id: 'sess_sample5', current: false, label: null, kind: 'desktop', place: null, lastActiveAt: daysAgo(11),
}

/*
 * Plans are read from a made-up answer of `GET /v1/accounts/{id}/access` by the product's own
 * reader, so a sample never shows a plan the page could not get. `refused` is the backend's
 * reason for keeping the paid features closed, null when they are open. AI research is
 * released to nobody but the internal plan, whose Model Lab here has a balance to run with.
 */
function samplePlan(plan: PlanKey | null, refused: string | null, billing: { status: string; confirmedAt: string | null }): AccountPlanModel {
  const internal = plan === 'internal'
  const feature = (reason: string | null): PlatformFeature => ({
    allowed: reason === null,
    reason: reason ?? (internal ? 'entitlement_active' : 'authorized'),
    plan_key: plan,
    grant_source: plan === 'free' ? null : internal ? 'admin' : 'stripe',
    verified_at: billing.confirmedAt,
  })
  return accountPlanModel({
    account_id: '00000000-0000-4000-8000-000000000001',
    policy_version: 'sample',
    can_manage_billing: true,
    features: { 'rankings.read': feature(refused), 'atlas.pro': feature(refused), 'research.ai': feature(internal ? null : 'feature_internal') },
    commercial_sync: { status: billing.status, last_confirmed_at: billing.confirmedAt, operational_read_until: null },
    research_actions: null,
  }, { labRuns: internal })
}

const FREE = samplePlan('free', 'entitlement_required', { status: 'not_confirmed', confirmedAt: null })
/** Given by an admin, so no billing customer stands behind it. */
const INTERNAL = samplePlan('internal', null, { status: 'not_confirmed', confirmedAt: null })
const paidPlan = (plan: PlanKey | null) => samplePlan(plan, null, { status: 'current', confirmedAt: ago(8 * 60 * MINUTE) })
/** The plan is still named, and its paid period ended without a payment. */
const PAST_DUE = samplePlan('pro', 'confirmed_period_expired', { status: 'expired', confirmedAt: daysAgo(4) })

const PASSWORD_ONLY: AccountSignIn = { hasPassword: true, google: null }

const PRO: AccountModel = {
  person: { ...ADA, photoUrl: PHOTO, emails: [PRIMARY, email('idn_sample2', SAMPLE_GOOGLE.email, { linked: true })] },
  signIn: { hasPassword: true, google: SAMPLE_GOOGLE },
  devices: ready([THIS_DEVICE, PHONE, WORK_PC, OLD_PHONE]),
  plan: ready(paidPlan('pro')),
  ai: { status: 'being-built' },
  work: { watchlist: followed(14) },
  deletion: ready('here'),
  options: { google: true },
}

const LONG_EMAIL = 'ada.wilhelmina.alexandra.marlow-featherstone@correspondence.example.com'

const CONNECTIONS: readonly AiConnection[] = [
  { id: 'conn_sample1', host: 'client.example.com', status: 'active', firstSeenAt: daysAgo(20), lastUsedAt: ago(95 * MINUTE) },
  { id: 'conn_sample2', host: 'assistant.example.org', status: 'blocked', firstSeenAt: daysAgo(48), lastUsedAt: daysAgo(13) },
]
/** Connected five days ago with a key that OpenRouter ends in a year. */
const CONNECTED: ConnectionHere = { status: 'connected', until: NOW + 25 * DAY, worksUntil: NOW + 360 * DAY }
const NOT_CONNECTED: ConnectionHere = { status: 'none' }

const SAMPLES: Record<AccountState, AccountModel> = {
  free: {
    // Production cannot link Google yet: this is the state that shows the page without it.
    person: { ...ADA, openedAt: daysAgo(4) },
    signIn: PASSWORD_ONLY,
    devices: ready([THIS_DEVICE]),
    plan: ready(FREE),
    ai: { status: 'being-built' },
    work: { watchlist: followed(0) },
    deletion: ready('here'),
    options: { google: false },
  },
  pro: PRO,
  premium: {
    ...PRO,
    person: { ...ADA, photoUrl: PHOTO, emails: [PRIMARY, email('idn_sample3', 'ada@marlow.example.com'), email('idn_sample4', 'a.marlow@example.net', { verified: false })] },
    signIn: PASSWORD_ONLY,
    devices: ready([THIS_DEVICE, PHONE, UNKNOWN_DEVICE]),
    plan: ready(paidPlan('premium')),
    work: { watchlist: followed(31) },
  },
  internal: {
    ...PRO,
    person: { ...ADA, emails: [PRIMARY] },
    signIn: PASSWORD_ONLY,
    devices: ready([THIS_DEVICE, WORK_PC]),
    plan: ready(INTERNAL),
    work: { watchlist: followed(22) },
  },
  unnamed: {
    ...PRO,
    person: { ...ADA, emails: [email('idn_sample2', SAMPLE_GOOGLE.email, { primary: true, linked: true })] },
    signIn: { hasPassword: false, google: SAMPLE_GOOGLE },
    devices: ready([THIS_DEVICE, PHONE]),
    plan: ready(paidPlan(null)),
    work: { watchlist: followed(8) },
  },
  'new-plan': { ...PRO, plan: ready(paidPlan('team_plus')) },
  'past-due': {
    ...PRO,
    person: ADA,
    signIn: { hasPassword: true, google: { ...SAMPLE_GOOGLE, verified: false } },
    devices: ready([THIS_DEVICE, WORK_PC]),
    plan: ready(PAST_DUE),
  },
  // Both come from the same service, so they fail together and one retry reads both again.
  'plan-failed': { ...PRO, plan: FAILED, work: { watchlist: FAILED } },
  'devices-failed': {
    ...PRO,
    person: { ...ADA, firstName: '', lastName: '', name: null },
    signIn: PASSWORD_ONLY,
    devices: FAILED,
    plan: ready(FREE),
    work: { watchlist: followed(3) },
  },
  long: {
    ...PRO,
    person: {
      ...ADA,
      firstName: 'Ada Wilhelmina Alexandra',
      lastName: 'Marlow-Featherstone',
      name: 'Ada Wilhelmina Alexandra Marlow-Featherstone',
      emails: [email('idn_sample1', LONG_EMAIL, { primary: true }), email('idn_sample2', `google.${LONG_EMAIL}`, { linked: true }), email('idn_sample3', `unverified.${LONG_EMAIL}`, { verified: false })],
    },
    signIn: { hasPassword: true, google: { ...SAMPLE_GOOGLE, email: `google.${LONG_EMAIL}` } },
    devices: ready([
      { ...THIS_DEVICE, label: 'Chrome Enterprise Extended Stable on Windows 11 Pro for Workstations', place: 'Saint Placeholder-upon-Example, North Sampleshire, EX' },
      { ...PHONE, label: 'Samsung Internet Browser on Android, tablet in desktop mode', place: 'Upper Example Harbour and Sample Islands, EX' },
      WORK_PC,
    ]),
    work: { watchlist: followed(1284) },
  },
  loading: { ...PRO, devices: LOADING, plan: LOADING, work: { watchlist: LOADING }, deletion: LOADING },
  // What a reader gets, by what is open to them.
  'ai-open': { ...PRO, ai: { status: 'ready', connections: ready(CONNECTIONS), key: CONNECTED } },
  'ai-apps': { ...PRO, ai: { status: 'ready', connections: ready(CONNECTIONS), key: { status: 'being-built' } } },
  'ai-chat': { ...PRO, ai: { status: 'ready', connections: { status: 'being-built' }, key: NOT_CONNECTED } },
  'ai-tests': { ...PRO, ai: { status: 'ready', connections: ready([]), key: NOT_CONNECTED, preparedTests: true } },
  'ai-doubt': { ...PRO, ai: { status: 'ready', connections: ready([{ ...CONNECTIONS[0], status: 'unconfirmed', asked: 'block' }, { ...CONNECTIONS[1], status: 'expired' }]), key: NOT_CONNECTED } },
  'ai-ended': { ...PRO, ai: { status: 'ready', connections: ready([]), key: { status: 'ended' } } },
  'ai-reload': { ...PRO, ai: { status: 'ready', connections: ready(CONNECTIONS), key: { status: 'connected', until: null, worksUntil: null } } },
  'ai-failed': { ...PRO, ai: { status: 'ready', connections: FAILED, key: CONNECTED } },
  'delete-by-email': { ...PRO, deletion: ready('support') },
  'delete-failed': { ...PRO, deletion: FAILED },
}

export function accountSample(state: AccountState): AccountModel {
  return SAMPLES[state]
}

/** What a retry brings back in the states whose read failed. */
export const SAMPLE_RETRY = {
  devices: PRO.devices,
  plan: PRO.plan,
  watchlist: PRO.work.watchlist,
  deletion: PRO.deletion,
  connections: ready(CONNECTIONS),
} as const

export function isAccountState(value: string): value is AccountState {
  return (ACCOUNT_STATES as readonly string[]).includes(value)
}

/** The states of the page of a closed account (`/qa/account/closing`). `switching`: the session is leaving an organization. */
const CLOSING_ANSWERS = {
  waiting: { state: 'waiting', id: '00000000-0000-4000-8000-000000000002', eraseAfter: new Date(NOW + 30 * DAY).toISOString() },
  /** Past its date, and not deleted yet. */
  due: { state: 'waiting', id: '00000000-0000-4000-8000-000000000002', eraseAfter: null },
  erasing: { state: 'erasing' },
  locked: { state: 'locked' },
  switching: { state: 'elsewhere' },
  failed: { state: 'failed' },
} as const satisfies Record<string, ClosingAnswer>

export type ClosingSample = keyof typeof CLOSING_ANSWERS
export const CLOSING_SAMPLES = Object.keys(CLOSING_ANSWERS) as readonly ClosingSample[]
export const closingSample = (state: ClosingSample): ClosingAnswer => CLOSING_ANSWERS[state]
