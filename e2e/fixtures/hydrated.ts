import { expect, type Page } from '@playwright/test'

/**
 * The page has come whole and answers: its document has ended, nothing that was streamed is still out of its place, no block in view
 * says that it is being read, React holds every link, button and field that the reader sees, all that comes in with a movement
 * has come in, and the sign-in has started or failed to, where the page has one. That start is of another company's script, which asks for things
 * of its own: a test that goes on to another page before it ends calls them off, and that is written to the console as an error, of
 * the next page. Of what else the page asks for by itself nothing is said: a test that needs an answer waits for that one.
 *
 * It takes the place of waiting for a quiet network: now and then the browser never reports one although every request has ended, and
 * a page that keeps a request open has none.
 */
export async function hydrated(page: Page) {
  const left = () => page.evaluate(() => {
    if (document.readyState !== 'complete') return 'the document'
    if (document.querySelector('div[hidden][id^="S:"]')) return 'a streamed part'
    const seen = (part: Element) => part.getClientRects().length > 0
    const reading = [...document.querySelectorAll('[aria-busy="true"], [data-loading-pulse], [data-ticker-research-loading]')].find(seen)
    if (reading) return `what it reads: ${reading.outerHTML.slice(0, 160)}`
    const parts = [...document.querySelectorAll('body :is(a, button, input, select, textarea)')].filter(seen)
    const held = (part: Element) => Object.keys(part).some((key) => key.startsWith('__reactProps'))
    // A link in text that is set as HTML is never React's: what it stands in is, with no part between them that still waits (React marks where one begins).
    const waits = (part: Element) => {
      let below: Element = part, up = part.parentElement
      while (up && !held(up)) { below = up; up = up.parentElement }
      if (!up) return true
      for (let before = below.previousSibling; before; before = before.previousSibling) if (before instanceof Comment && before.data.startsWith('$')) return true
      return false
    }
    const still = parts.find((part) => !held(part) && waits(part))
    // Its script is in the page before it runs, and out of it when it does not come. One that says it failed has ended its start too.
    const signIn = (window as unknown as { Clerk?: { loaded?: boolean; status?: string } }).Clerk
    if (document.querySelector('script[data-clerk-js-script]') && !signIn?.loaded && signIn?.status !== 'error') return 'the start of the sign-in'
    if (!parts.length || still) return still?.outerHTML.slice(0, 160) ?? 'every control'
    // One without an end is a decoration, and one that follows the scroll moves with the reader.
    const moving = document.getAnimations().find(({ playState, timeline, effect }) => playState === 'running' && timeline === document.timeline && effect?.getComputedTiming().endTime !== Infinity)
    return moving ? `a movement of ${(moving.effect as KeyframeEffect).target?.outerHTML.slice(0, 160)}` : ''
  }).catch(() => 'the page that replaces this one')
  await expect.poll(left, { message: 'what the page still waits for', timeout: 15_000 }).toBe('')
}
