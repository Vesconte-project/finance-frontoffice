import { expect, test, type Page } from './fixtures/test'
import { mount, serveComponent } from './fixtures/mount'

/*
 * Compare synthetic variants (components/research/NativeComparison.tsx): what stays and what goes when the
 * reader changes account. Its page needs a session, so the component runs alone, with a session the
 * test sets (`__auth`) and the platform's answers given here.
 */

const PERSONAL = '11111111-1111-4111-8111-111111111111'
const TEAM = '22222222-2222-4222-8222-222222222222'
const FILE = '44444444-4444-4444-8444-444444444444'
const JOB = '33333333-3333-4333-8333-333333333333'

const CLERK = `
  const React = require('react')
  const auth = window.__auth = { value: { isLoaded: true, userId: 'user_1', orgId: null, getToken: async () => 'token' }, listeners: new Set() }
  window.signInAs = (next) => { auth.value = { ...auth.value, ...next }; for (const listener of auth.listeners) listener() }
  exports.useAuth = () => React.useSyncExternalStore((listener) => { auth.listeners.add(listener); return () => auth.listeners.delete(listener) }, () => auth.value)
  exports.OrganizationSwitcher = () => null
`

const signInAs = (page: Page, next: Record<string, unknown>) =>
  page.evaluate((value) => (window as unknown as { signInAs: (value: unknown) => void }).signInAs(value), next)

type Reads = { all: string[]; failing: Set<string>; held: Promise<void> | null }

async function open(page: Page): Promise<Reads> {
  const reads: Reads = { all: [], failing: new Set(), held: null }
  await page.route('http://component.test/api/platform/**', async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname.replace('/api/platform', '')
    reads.all.push(path + url.search)
    if (reads.held) await reads.held
    if (reads.failing.has(path)) return route.fulfill({ status: 404, json: {} })
    const account = url.searchParams.get('account_id') ?? path.split('/')[2]
    if (path === '/me') return route.fulfill({ json: { accounts: [{ id: PERSONAL, type: 'personal' }, { id: TEAM, type: 'organization', clerk_organization_id: 'org_1' }] } })
    if (path.endsWith('/access')) return route.fulfill({ json: { account_id: account, plan_key: 'pro', features: { 'research.ai': { allowed: true, reason: 'allowed' } }, research_actions: { can_create: true, remaining_units: 3 }, can_manage_billing: false } })
    if (path === '/research/jobs') return route.fulfill({ json: [{ id: JOB, name: `run_of_${account === TEAM ? 'team' : 'person'}`, status: 'completed', created_at: '2026-12-01T00:00:00Z', finished_at: null }] })
    if (path.endsWith('/results')) return route.fulfill({ json: { variants: ['baseline', 'forest'].map((variant) => ({ variant, metrics: { hit_rate: 0.5 }, definition_hash: 'd', config_hash: 'c', audit_summary: null })) } })
    if (path.endsWith('/events')) return route.fulfill({ json: { events: [] } })
    if (path.endsWith('/content')) return route.fulfill({ body: 'PK', headers: { 'Content-Disposition': 'attachment; filename="results.zip"' } })
    return route.fulfill({ json: { artifacts: [{ id: FILE, kind: 'execution_bundle', sha256: 'aa', size_bytes: 2 }] } })
  })
  await serveComponent(page, 'components/research/NativeComparison.tsx', { '@clerk/nextjs': CLERK })
  await mount(page)
  return reads
}

test('another account starts clean, keeps the form, and going back does not bring the old evidence', async ({ page }) => {
  const reads = await open(page)
  await expect(page.getByRole('heading', { name: 'Personal account' })).toBeVisible()
  expect(reads.all).toHaveLength(3)
  await page.getByLabel('Comparison name').fill('my_name')
  await page.getByLabel('Probability threshold').first().selectOption('0.6')
  await page.getByRole('button', { name: 'Inspect comparison' }).click()
  const evidence = page.getByRole('region', { name: 'Comparison evidence' })
  await expect(evidence).toBeVisible()

  await signInAs(page, { orgId: 'org_1' })
  await expect(page.getByRole('heading', { name: 'Organization account' })).toBeVisible()
  await expect(page.getByText('run_of_team')).toBeVisible()
  await expect(evidence).toHaveCount(0)
  await expect(page.getByLabel('Comparison name')).toHaveValue('my_name')
  await expect(page.getByLabel('Probability threshold').first()).toHaveValue('0.6')

  await signInAs(page, { orgId: null })
  await expect(page.getByText('run_of_person')).toBeVisible()
  await expect(evidence).toHaveCount(0)
  // three reads for each account shown, and three for the evidence
  expect(reads.all).toHaveLength(12)
})

test('a failed read says so, a refresh asks again, and the message does not follow the reader to another account', async ({ page }) => {
  const reads = await open(page)
  await expect(page.getByText('run_of_person')).toBeVisible()
  reads.failing.add(`/accounts/${TEAM}/access`)
  await signInAs(page, { orgId: 'org_1' })
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('The requested resource is unavailable.')
  await expect(page.getByText('Account data is unavailable.')).toBeVisible()

  // the next account loads without the last one's message, while it loads and after
  let release = () => {}
  reads.held = new Promise((resolve) => { release = resolve })
  await signInAs(page, { orgId: null })
  await expect(page.getByText('Loading account and history…')).toBeVisible()
  await expect(alert).toHaveCount(0)
  release()
  await expect(page.getByText('run_of_person')).toBeVisible()
  await expect(alert).toHaveCount(0)

  await signInAs(page, { orgId: 'org_1' })
  await expect(alert).toBeVisible()
  reads.failing.clear()
  await page.getByRole('button', { name: 'Refresh account and history' }).click()
  await expect(page.getByText('run_of_team')).toBeVisible()
  await expect(alert).toHaveCount(0)
})

test('an account no longer signed in is taken off the page', async ({ page }) => {
  const reads = await open(page)
  await expect(page.getByText('run_of_person')).toBeVisible()
  await signInAs(page, { isLoaded: false })
  await expect(page.getByText('Loading account and history…')).toBeVisible()
  await expect(page.getByText('run_of_person')).toHaveCount(0)
  expect(reads.all).toHaveLength(3)
})

test('a file of a run is a link that the browser writes to disk', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Inspect comparison' }).click()
  const coming = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Download artefact' }).click()
  const file = await coming
  expect(file.url()).toBe(`http://component.test/api/platform/artifacts/${FILE}/content?account_id=${PERSONAL}`)
})
