import type { BrowserContext, Page } from '@playwright/test'

/**
 * A made-up signed-in reader in the browser: the login SDK's object is put in place before the
 * page asks for it, and the AI routes answer from the fixture backend without a server session.
 */
export async function signIn(context: BrowserContext) {
  await context.route(/clerk\.offline|\.clerk\.accounts\.dev/, (route) => route.abort())
  await context.addInitScript(() => {
    if (window !== window.top) return
    const reader = (id: string) => {
      const user = { id, fullName: 'Local Reader', firstName: 'Local', lastName: 'Reader', imageUrl: '', hasImage: false, emailAddresses: [], externalAccounts: [], passkeys: [], organizationMemberships: [], publicMetadata: {} }
      const claims = { sub: id, sid: `sess_${id}` }
      return { id: claims.sid, status: 'active', user, getToken: async () => 'fixture', lastActiveToken: { jwt: { claims } }, checkAuthorization: () => false }
    }
    const listeners = new Set<(resources: object) => void>()
    const clerk: Record<string, unknown> = { loaded: false, version: '0', status: 'ready', off() {}, navigate() {}, signOut() {} }
    const resources = () => ({ client: clerk.client, session: clerk.session, user: clerk.user, organization: null })
    const show = (id: string | null) => {
      const session = id === null ? null : reader(id)
      const sessions = session ? [session] : []
      Object.assign(clerk, { session, user: session?.user ?? null, organization: null, client: { sessions, signedInSessions: sessions } })
      clerk.__internal_lastEmittedResources = resources()
      listeners.forEach((listener) => listener(resources()))
    }
    clerk.load = async () => { clerk.loaded = true }
    clerk.addListener = (listener: (value: object) => void) => { listeners.add(listener); listener(resources()); return () => listeners.delete(listener) }
    clerk.on = (event: string, listener: (value: string) => void) => { if (event === 'status') listener('ready') }
    show('user_one')
    const open = /^(mount|unmount|open|close|__unstable|__internal_)/
    Object.assign(window, {
      __internal_ClerkUICtor: class {},
      showReader: show,
      Clerk: new Proxy(clerk, { get: (target, key) => (key in target ? target[key as string] : typeof key === 'string' && open.test(key) ? () => {} : undefined) }),
    })
  })
}

/** Another reader takes the session of this page, or nobody. */
export const signInAs = (page: Page, id: string | null) => page.evaluate((user) => (window as unknown as { showReader: (id: string | null) => void }).showReader(user), id)
