import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import {
  PICK_FULL_LIST,
  PICK_VISIBLE_LIMITS,
  cutToTier,
  tierFor,
  type PickTier,
} from '../lib/picks-access-rules'
import { PICK_READING_KEYS, PICK_READING_TO_SLUG, picksSignInHref } from '../lib/picks-content'

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8')
}

const RANKING = Array.from({ length: PICK_FULL_LIST }, (_, index) => ({
  symbol: `SYM${index + 1}`,
  score: 100 - index,
}))

test('only a Pro viewer receives ranked rows', () => {
  for (const tier of ['anonymous', 'free'] as PickTier[]) {
    const cut = cutToTier(RANKING, tier)
    assert.equal(cut.items.length, 0, `${tier} must receive no rows`)
    assert.equal(cut.lockedCount, PICK_FULL_LIST)
    assert.equal(cut.totalRanked, PICK_FULL_LIST)
  }

  const pro = cutToTier(RANKING, 'pro')
  assert.equal(pro.items.length, PICK_FULL_LIST)
  assert.equal(pro.lockedCount, 0)
})

test('the rows a tier may not see are absent, not merely unrendered', () => {
  // The defect this guards against is returning the full list alongside a count
  // and trusting the view to render nothing. Anything in the returned object
  // reaches the browser, so no symbol may appear anywhere in it.
  for (const tier of ['anonymous', 'free'] as PickTier[]) {
    const serialized = JSON.stringify(cutToTier(RANKING, tier))
    assert.doesNotMatch(serialized, /SYM\d/, `${tier} payload must carry no symbol`)
  }
})

test('a short ranking never reports negative locked rows', () => {
  const cut = cutToTier(RANKING.slice(0, 4), 'pro')

  assert.equal(cut.items.length, 4)
  assert.equal(cut.lockedCount, 0)
  assert.equal(cut.totalRanked, 4)
})

test('no tier is allowed to see more than the ranking holds', () => {
  for (const [tier, limit] of Object.entries(PICK_VISIBLE_LIMITS)) {
    assert.ok(limit <= PICK_FULL_LIST, `${tier} may not exceed the fetched list`)
    assert.ok(limit >= 0, `${tier} cannot see a negative number of rows`)
  }
  assert.equal(PICK_VISIBLE_LIMITS.anonymous, 0)
  assert.equal(PICK_VISIBLE_LIMITS.free, 0)
  assert.ok(PICK_VISIBLE_LIMITS.pro > 0, 'Pro is the tier the ranking is for')
})

test('viewer state maps to the intended tier', () => {
  assert.equal(tierFor({ isSignedIn: false, isPro: false }), 'anonymous')
  assert.equal(tierFor({ isSignedIn: true, isPro: false }), 'free')
  assert.equal(tierFor({ isSignedIn: true, isPro: true }), 'pro')
})

test('each reading is a real route, so an unknown path misses the router', () => {
  // Not a [reading] segment. A dynamic segment can only reject an unknown slug
  // during render, and a force-dynamic response has already begun streaming by
  // then — which serves the 404 body under a 200 status. Verified: it did.
  assert.equal(
    fs.existsSync(path.join(process.cwd(), 'app/(app)/picks/[reading]')),
    false,
    'a dynamic segment here reintroduces the soft 404'
  )

  for (const reading of PICK_READING_KEYS) {
    const route = `app/(app)/picks/${PICK_READING_TO_SLUG[reading]}/page.tsx`
    assert.ok(fs.existsSync(path.join(process.cwd(), route)), `${route} must exist`)
  }
})

test('the modules that touch ranking data are server-only', () => {
  // Without this the full ranking could be imported by a Client Component and
  // serialised into the RSC payload, which is exactly the leak the gate prevents.
  for (const file of ['lib/picks.ts', 'lib/picks-access.ts']) {
    assert.match(readRepoFile(file), /^import 'server-only'/, `${file} must be server-only`)
  }
})

test('every picks route is dynamic, so one viewer never gets another viewer cache', () => {
  for (const reading of PICK_READING_KEYS) {
    const source = readRepoFile(`app/(app)/picks/${PICK_READING_TO_SLUG[reading]}/page.tsx`)

    assert.match(source, /export const dynamic = 'force-dynamic'/, `${reading} must be dynamic`)
    assert.doesNotMatch(source, /export const revalidate/, `${reading} must not be revalidated`)
  }
})

test('no client component reaches the gate or the raw ranking', () => {
  const roots = ['components', 'app']
  const offenders: string[] = []

  const walk = (relativeDir: string) => {
    const dir = path.join(process.cwd(), relativeDir)
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const relativePath = path.join(relativeDir, entry.name)
      if (entry.isDirectory()) {
        walk(relativePath)
        continue
      }
      if (!/\.(ts|tsx)$/.test(entry.name)) continue

      const source = fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8')
      if (!/^['"]use client['"]/m.test(source)) continue
      if (/from '@\/lib\/picks-access'|from '@\/lib\/picks'/.test(source)) {
        offenders.push(relativePath)
      }
    }
  }

  for (const root of roots) walk(root)
  assert.deepEqual(offenders, [])
})

test('a signed-out reader of a locked ranking signs in and comes back to it', () => {
  assert.equal(picksSignInHref('longTerm'), '/sign-in?redirect_url=%2Fpicks%2Flong-term')
  for (const reading of PICK_READING_KEYS) {
    const back = new URLSearchParams(picksSignInHref(reading).split('?')[1]).get('redirect_url')
    assert.equal(back, `/picks/${PICK_READING_TO_SLUG[reading]}`)
  }
  // Clerk's forceRedirectUrl outranks redirect_url, so the auth pages may only set a fallback.
  for (const page of ['app/(auth)/sign-in/[[...sign-in]]/page.tsx', 'app/(auth)/sign-up/[[...sign-up]]/page.tsx']) {
    assert.doesNotMatch(readRepoFile(page), /forceRedirectUrl/, page)
    assert.match(readRepoFile(page), /fallbackRedirectUrl="\/dashboard"/, page)
  }
  const page = readRepoFile('components/picks/PicksReadingPage.tsx')
  assert.match(page, /picksSignInHref\(reading\)/)
  assert.doesNotMatch(page, /dashboard\/research\/synthetic/)
})
