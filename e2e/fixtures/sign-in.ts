import type { Page } from '@playwright/test'

/**
 * The sign-in service as the site meets it on most visits: its script comes, and says after `wait` milliseconds who the reader is.
 * The real one is another company's, comes when it likes, and needs a network that a test may not have.
 */
export async function signInComes(page: Page, { wait = 300, signedIn = false }: { wait?: number; signedIn?: boolean } = {}) {
  await page.route(/clerk\.browser\.js/, (route) => route.fulfill({ contentType: 'text/javascript', body: `(${clerk})(${wait}, ${signedIn})` }))
  await page.route(/ui\.browser\.js/, (route) => route.fulfill({ contentType: 'text/javascript', body: 'window.__internal_ClerkUICtor = class {}' }))
}

function clerk(wait: number, signedIn: boolean) {
  const told = new Map<string, ((status: string) => void)[]>(), heard = new Set<(now: object) => void>()
  const person = (name: string) => ({ id: `user_${name}`, firstName: name, lastName: 'Reader', fullName: `${name} Reader`, username: null, imageUrl: '', hasImage: false, primaryEmailAddress: { emailAddress: `${name}@qa.invalid` }, emailAddresses: [], organizationMemberships: [] })
  const stateOf = (name: string | null) => {
    const user = name ? person(name) : null
    const session = user ? { id: `sess_${name}`, status: 'active', user, actor: null, factorVerificationAge: null, lastActiveToken: { jwt: { claims: { sub: user.id, sid: `sess_${name}` } } }, getToken: async () => null } : null
    return { client: { sessions: session ? [session] : [], signedInSessions: session ? [session] : [], signIn: {}, signUp: {} }, session, user, organization: null }
  }
  let now = stateOf(signedIn ? 'qa' : null)
  const service = {
    ...now, loaded: false, status: 'loading', version: '6', telemetry: undefined, __internal_lastEmittedResources: undefined as object | undefined,
    on(event: string, tell: (status: string) => void, { notify = false } = {}) { told.set(event, [...(told.get(event) ?? []), tell]); if (notify) tell(service.status) },
    off(event: string, tell: (status: string) => void) { told.set(event, (told.get(event) ?? []).filter((one) => one !== tell)) },
    addListener(tell: (now: object) => void, { skipInitialEmit = false } = {}) { heard.add(tell); if (!skipInitialEmit) tell(now); return () => heard.delete(tell) },
    /** Another reader, or none: what the service says after a sign-out, in this tab or in another one, and when a session ends. */
    become(name: string | null) {
      now = stateOf(name)
      service.__internal_lastEmittedResources = now
      Object.assign(service, now)
      for (const tell of heard) tell(now)
    },
    async load() {
      await new Promise((done) => { setTimeout(done, wait) })
      service.loaded = true
      service.status = 'ready'
      service.__internal_lastEmittedResources = now
      for (const tell of heard) tell(now)
      for (const tell of told.get('status') ?? []) tell('ready')
    },
  }
  ;(window as unknown as { Clerk: object }).Clerk = service
}

/** The reader signs out, or is another one from here on. */
export const becomes = (page: Page, name: string | null) => page.evaluate((who) => (window as unknown as { Clerk: { become: (name: string | null) => void } }).Clerk.become(who), name)
