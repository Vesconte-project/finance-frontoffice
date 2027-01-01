import { test as base, type Browser, type Page } from '@playwright/test'
import { streamed } from './streaming'

export * from '@playwright/test'

/** What goes to a page is over when what was streamed of it is in its place. `commit` asks for the page before that, and has it. */
function arrives(page: Page) {
  const goto = page.goto.bind(page), reload = page.reload.bind(page), goBack = page.goBack.bind(page), goForward = page.goForward.bind(page)
  const whole = async <T>(going: Promise<T>, waitUntil?: string) => { const answer = await going; if (waitUntil !== 'commit') await streamed(page); return answer }
  page.goto = (url, options) => whole(goto(url, options), options?.waitUntil)
  page.reload = (options) => whole(reload(options), options?.waitUntil)
  page.goBack = (options) => whole(goBack(options), options?.waitUntil)
  page.goForward = (options) => whole(goForward(options), options?.waitUntil)
}

/**
 * The `test` of every spec: Playwright's, with pages that have come whole when `goto`, `reload`, `goBack` or `goForward` ends. While
 * a page streams in it holds a second, hidden copy of a part for a moment, and a selector finds both (streaming.ts says why).
 *
 * Usage: `import { expect, test, type Page } from './fixtures/test'`. Pages of a context that the test makes itself are the same, but for
 * one without JavaScript, where nothing takes its place. What comes by a press (a form sent, a link) is the test's to wait for: `streamed()`.
 */
export const test = base.extend<object, { browser: Browser }>({
  browser: [async ({ browser }, run) => {
    const newContext = browser.newContext.bind(browser)
    browser.newContext = async (options) => {
      const context = await newContext(options)
      if (options?.javaScriptEnabled !== false) context.on('page', arrives)
      return context
    }
    await run(browser)
  }, { scope: 'worker' }],
})
