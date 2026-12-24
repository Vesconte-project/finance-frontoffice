import { emailProblem, findEmail, keyOwner, keyProblem, passwordProblem, photoProblem, providerName } from '../../../../lib/account/facts'
import type { AccountActions, AccountEmail, AccountModel, ActionField, ActionRefusal, ActionResult, AddEmailResult, AiConnection, AiKey, Read } from '../../../../lib/account/model'
import { askToDelete } from '../../../../lib/account/removals'
import { accountSample, SAMPLE_GOOGLE, SAMPLE_NOW, SAMPLE_RETRY, type AccountState } from '../../../../lib/qa/account-sample'

/*
 * The account page's actions with nobody behind them: each answers after a short
 * wait and changes the sample in memory, so a flow can be walked to its end.
 * Nothing leaves the browser. A reload starts again from the sample.
 */

/** The code that verifies any email in the gallery. */
export const SAMPLE_CODE = '424242'

/** `?fail=1`, `?fail=limited` and `?fail=cancelled`: every action gives this answer and changes nothing. */
type EveryAnswer = 'failed' | 'limited' | 'cancelled'

/*
 * What the backend answers to the one ask that ends the account (finance-backend `app/removals/api.py`),
 * and what the site's own route passes on. Each has its `?fail=`; the other actions work. `null` is a lost connection.
 */
const refusal = (status: number, body: unknown, retryAfter?: number) => () =>
  Response.json(body, { status, headers: retryAfter ? { 'Retry-After': String(retryAfter) } : {} })
const DELETION_ANSWERS = {
  team: refusal(409, { detail: { reason: 'team_member' } }),
  organization: refusal(409, { detail: { reason: 'organization' } }),
  billing: refusal(409, { detail: { reason: 'billing_record' } }),
  locked: refusal(403, { detail: 'Account access is unavailable' }),
  five: refusal(429, { error: 'Too many' }, 86_400),
  unknown: null,
} as const

/** `GET /v1/me`, which says what became of an ask whose own answer was lost. */
const accountIs = (status: 'active' | 'closing') => Response.json({ accounts: [{ type: 'personal', status }] })

/** What "Keep my account" and the read after it answer in `/qa/account/closing`, by its `?fail=`. */
export function keepingAnswer(path: string, fail: string | null): Response {
  if (path.endsWith('/me') && fail !== 'unknown') return accountIs('closing')
  if (fail === 'erasing') return refusal(409, { detail: { reason: 'erasing' } })()
  if (fail === 'locked') return DELETION_ANSWERS.locked()
  return fail ? new Response(null, { status: 502 }) : Response.json({ state: 'undone' })
}

type DeletionAnswer = keyof typeof DELETION_ANSWERS
const isDeletionAnswer = (value: string): value is DeletionAnswer => Object.hasOwn(DELETION_ANSWERS, value)

export type ForcedAnswer = EveryAnswer | DeletionAnswer
export function forcedAnswer(value: string | undefined): ForcedAnswer | null {
  if (value === '1') return 'failed'
  if (value === undefined) return null
  return value === 'limited' || value === 'cancelled' || isDeletionAnswer(value) ? value : null
}

export type FakeAccount = Readonly<{
  read(): AccountModel
  subscribe(listener: () => void): () => void
  actions: AccountActions
}>

const OK: ActionResult = { ok: true }
const FAILED: ActionRefusal = { ok: false, reason: 'failed' }
const field = (name: ActionField, message: string): ActionRefusal => ({ ok: false, reason: 'field', field: name, message })

/** Passwords and an address that only a server can refuse. */
const LEAKED_PASSWORDS = new Set(['password', 'password1', '12345678', 'qwertyuiop'])
export const TAKEN_EMAIL = 'taken@example.com'
/** It verifies, and the first try to make it primary is refused. */
export const SLOW_EMAIL = 'second-try@example.com'
const KEY_PREFIX = { anthropic: 'sk-ant-', openai: 'sk-', xai: 'xai-' } as const

const values = <T>(read: Read<readonly T[]>): readonly T[] => (read.status === 'ready' ? read.value : [])

export function fakeAccount(state: AccountState, options: Readonly<{ forced?: ForcedAnswer | null; delayMs?: number }> = {}): FakeAccount {
  const { forced: asked = null, delayMs = 600 } = options
  const forced: EveryAnswer | null = asked === null || isDeletionAnswer(asked) ? null : asked
  const listeners = new Set<() => void>()
  let model = accountSample(state)
  let added = 0
  let refusedOnce = false

  const change = (next: Partial<AccountModel>): ActionResult => {
    model = { ...model, ...next }
    listeners.forEach((listener) => listener())
    return OK
  }
  const wait = () => new Promise<void>((done) => setTimeout(done, delayMs))
  const answer = async <Result>(act: () => Result): Promise<Result | ActionRefusal> => {
    await wait()
    return forced ? { ok: false, reason: forced } : act()
  }

  const setEmails = (emails: readonly AccountEmail[]) => change({ person: { ...model.person, emails } })
  /** Runs on one address the account holds; an unknown one fails, as it would on the server. */
  const onEmail = (id: string, act: (email: AccountEmail) => ActionResult) => answer((): ActionResult => {
    const email = model.person.emails.find((candidate) => candidate.id === id)
    return email ? act(email) : FAILED
  })
  const verify = (id: string) => setEmails(model.person.emails.map((email) => (email.id === id ? { ...email, verified: true } : email)))

  const thisDeviceOnly = () => change({ devices: { status: 'ready', value: values(model.devices).filter((device) => device.current) } })

  const setConnection = (id: string, status: AiConnection['status']) => answer((): ActionResult => {
    if (model.ai.status !== 'ready' || !values(model.ai.connections).some((connection) => connection.id === id)) return FAILED
    const value = values(model.ai.connections).map((connection) => (connection.id === id ? { ...connection, status } : connection))
    return change({ ai: { ...model.ai, connections: { status: 'ready', value } } })
  })
  const setKeys = (next: (keys: readonly AiKey[]) => readonly AiKey[]): ActionResult =>
    model.ai.status === 'ready' ? change({ ai: { ...model.ai, keys: { status: 'ready', value: next(values(model.ai.keys)) } } }) : FAILED

  /** Only what failed is asked again: an answer already on the page stays. */
  const readServer = () => {
    const plan = model.plan.status === 'failed'
    const watchlist = model.work.watchlist.status === 'failed'
    const deletion = model.deletion.status === 'failed'
    if (!plan && !watchlist && !deletion) return
    const setReads = (read: Pick<typeof SAMPLE_RETRY, 'plan' | 'watchlist' | 'deletion'>) =>
      change({ ...(plan ? { plan: read.plan } : {}), ...(watchlist ? { work: { watchlist: read.watchlist } } : {}), ...(deletion ? { deletion: read.deletion } : {}) })
    const all = (status: 'loading' | 'failed') => setReads({ plan: { status }, watchlist: { status }, deletion: { status } })
    all('loading')
    void wait().then(() => (forced ? all('failed') : setReads(SAMPLE_RETRY)))
  }

  const actions: AccountActions = {
    saveName: (input) => answer(() => {
      const firstName = input.firstName.trim()
      const lastName = input.lastName.trim()
      if (firstName.length > 64 || lastName.length > 64) return field('name', 'Use 64 characters or fewer for each name.')
      return change({ person: { ...model.person, firstName, lastName, name: [firstName, lastName].filter(Boolean).join(' ') || null } })
    }),

    savePhoto: (file) => answer(() => {
      const problem = file && photoProblem(file)
      if (problem) return field('photo', problem)
      return change({ person: { ...model.person, photoUrl: file ? URL.createObjectURL(file) : null } })
    }),

    addEmail: (typed) => answer((): AddEmailResult => {
      const problem = emailProblem(typed, model.person)
      if (problem) return field('email', problem)
      const address = typed.trim().toLowerCase()
      if (address === TAKEN_EMAIL) return field('email', 'Another account uses this address.')
      // An address still waiting for its code gets a new one.
      const waiting = findEmail(model.person, address)
      if (waiting) return { ok: true, emailId: waiting.id }
      added += 1
      const emailId = `idn_added${added}`
      setEmails([...model.person.emails, { id: emailId, address, primary: false, verified: false, linked: false }])
      return { ok: true, emailId }
    }),
    sendCode: (id) => onEmail(id, (email) => (email.verified ? FAILED : OK)),
    verifyEmail: (id, code) => onEmail(id, () =>
      code.replace(/\s/g, '') === SAMPLE_CODE ? verify(id) : field('code', 'That code is not right. Check the newest email.')),
    makePrimary: (id) => onEmail(id, (email) => {
      if (!email.verified) return field('email', 'Verify this address first.')
      if (email.address === SLOW_EMAIL && !refusedOnce) {
        refusedOnce = true
        return FAILED
      }
      return setEmails(model.person.emails.map((other) => ({ ...other, primary: other.id === id })))
    }),
    removeEmail: (id) => onEmail(id, (email) => {
      if (email.primary) return field('email', 'Make another address primary first.')
      if (email.linked) return field('email', 'This address leaves when you unlink Google.')
      return setEmails(model.person.emails.filter((other) => other.id !== id))
    }),

    savePassword: ({ password, signOutOthers }) => answer(() => {
      const problem = passwordProblem(password)
      if (problem) return field('password', problem)
      if (LEAKED_PASSWORDS.has(password.toLowerCase())) return field('password', 'This password appeared in a data leak. Choose another.')
      if (signOutOthers && model.devices.status === 'ready') thisDeviceOnly()
      return change({ signIn: { ...model.signIn, hasPassword: true } })
    }),

    linkGoogle: () => answer(() => {
      if (!model.options.google) return FAILED
      const known = model.person.emails.some((email) => email.address === SAMPLE_GOOGLE.email)
      const linked = { id: 'idn_google', address: SAMPLE_GOOGLE.email, primary: false, verified: true, linked: true }
      return change({
        signIn: { ...model.signIn, google: SAMPLE_GOOGLE },
        person: known ? model.person : { ...model.person, emails: [...model.person.emails, linked] },
      })
    }),
    // The linked address leaves too, unless it is the primary one: an account always keeps one.
    unlinkGoogle: () => answer(() => (model.signIn.google
      ? change({
          signIn: { ...model.signIn, google: null },
          person: { ...model.person, emails: model.person.emails.filter((email) => !email.linked || email.primary).map((email) => ({ ...email, linked: false })) },
        })
      : FAILED)),

    signOutDevice: (id) => answer(() => {
      const devices = values(model.devices)
      if (!devices.some((device) => device.id === id && !device.current)) return FAILED
      return change({ devices: { status: 'ready', value: devices.filter((device) => device.id !== id) } })
    }),
    signOutOthers: () => answer(() => (model.devices.status === 'ready' ? thisDeviceOnly() : FAILED)),

    retryDevices: () => {
      if (model.devices.status !== 'failed') return
      change({ devices: { status: 'loading' } })
      void wait().then(() => change({ devices: forced ? { status: 'failed' } : SAMPLE_RETRY.devices }))
    },
    // The product reads all three again in one request, whichever asked.
    retryPlan: () => readServer(),
    retryWatchlist: () => readServer(),
    retryDeletion: () => readServer(),
    retryAi: () => {
      if (model.ai.status !== 'ready') return
      const apps = model.ai.connections.status === 'failed'
      const keys = model.ai.keys.status === 'failed'
      if (!apps && !keys) return
      /** Only the reads that failed: the other one, and what the reader did in it meanwhile, stays. */
      const setReads = (connections: Read<readonly AiConnection[]>, savedKeys: Read<readonly AiKey[]>) => {
        if (model.ai.status !== 'ready') return
        change({ ai: { ...model.ai, ...(apps ? { connections } : {}), ...(keys ? { keys: savedKeys } : {}) } })
      }
      setReads({ status: 'loading' }, { status: 'loading' })
      void wait().then(() => (forced ? setReads({ status: 'failed' }, { status: 'failed' }) : setReads(SAMPLE_RETRY.connections, SAMPLE_RETRY.keys)))
    },

    signOut: () => answer(() => OK),

    blockConnection: (id) => setConnection(id, 'blocked'),
    allowConnection: (id) => setConnection(id, 'active'),
    // The key is read here and dropped: only its prefix and last four characters are kept.
    saveKey: ({ provider, key }) => answer(() => {
      if (model.ai.status !== 'ready') return FAILED
      const problem = keyProblem(key, provider)
      if (problem) return field('key', problem)
      const typed = key.trim()
      // The provider knows its own keys: too short to be one, or made to be refused.
      if (keyOwner(typed) !== provider || typed.length < 16 || typed.endsWith('refused')) return field('key', `${providerName(provider)} refused this key.`)
      const status = typed.endsWith('no-credit') ? 'no-credit' : 'working'
      const saved: AiKey = { provider, prefix: KEY_PREFIX[provider], lastFour: typed.slice(-4), addedAt: SAMPLE_NOW, status }
      return setKeys((keys) => [...keys.filter((other) => other.provider !== provider), saved])
    }),
    removeKey: (provider) => answer(() => setKeys((keys) => keys.filter((key) => key.provider !== provider))),

    // The product's own ask over a made-up answer, so every sentence in the dialog is the one the product would say.
    deleteAccount: () => askToDelete({
      fetcher: async (_path, init) => {
        await wait()
        const lost = asked === 'unknown'
        if (lost) throw new TypeError('The connection was lost')
        if (init?.method !== 'POST') return accountIs('active')
        if (asked !== null && isDeletionAnswer(asked)) return DELETION_ANSWERS[asked]?.() ?? new Response(null, { status: 500 })
        if (forced === 'limited') return refusal(429, {}, 30)()
        return forced ? new Response(null, { status: 422 }) : Response.json({}, { status: 201 })
      },
      recheck: async (change) => {
        if (forced !== 'cancelled') return change()
        await wait()
        throw { code: 'reverification_cancelled' }
      },
      freshToken: async () => null,
    }),
  }

  return {
    read: () => model,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    actions,
  }
}
