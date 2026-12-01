import { expect, test } from '@playwright/test'

/**
 * The account page lives behind sign-in. A signed-out request for any of its
 * sections is turned away before the page renders: no profile frame, no plan
 * read. The signed-in page (Clerk's profile in our frame, the plan page and its
 * states) is reviewed from local captures with a Clerk Development session.
 */
for (const path of ['/account', '/account/security', '/account/plan']) {
  test(`signed out, ${path} sends the reader to sign in`, async ({ request }) => {
    const response = await request.get(path, { maxRedirects: 0 })
    expect([302, 303, 307, 308]).toContain(response.status())
    const location = response.headers()['location'] ?? ''
    expect(location).not.toBe('')
    expect(new URL(location, 'http://localhost').pathname).not.toMatch(/^\/account/)
  })
}
