import { build, type Plugin } from 'esbuild'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { connectPage, framePage } from '../components/assistant/frame/document'
import { aiToolAnswer, aiToolsFixture } from './fixtures/ai-access.mjs'
import { FRAME } from './fixtures/frame'
import { connectAI, openRouter, type Turn } from './fixtures/openrouter'

/*
 * The assistant on a kind of page the site does not have, described in `fixtures/assistant-pages.ts`
 * alone. The host, the panel, the messages, the frame and its loop are the real ones, in a small
 * site of their own; the router and the sign-in stand in for the site's.
 */

/** What the framework gives the assistant, over the browser's own history. */
const FRAMEWORK: Record<string, string> = {
  'next/navigation': `
    import { useSyncExternalStore } from 'react'
    const subscribe = (moved) => { addEventListener('popstate', moved); addEventListener('moved', moved); return () => { removeEventListener('popstate', moved); removeEventListener('moved', moved) } }
    const router = { push(href) { history.pushState(null, '', href); dispatchEvent(new Event('moved')) } }
    export const usePathname = () => useSyncExternalStore(subscribe, () => location.pathname)
    export const useSearchParams = () => new URLSearchParams(location.search)
    export const useRouter = () => router
    window.go = router.push`,
  'next/dynamic': `
    import { Suspense, createElement, lazy } from 'react'
    export default (load) => { const Part = lazy(load); return (props) => createElement(Suspense, null, createElement(Part, props)) }`,
  'next/link': `
    import { createElement } from 'react'
    export default ({ prefetch, ...props }) => createElement('a', props)`,
  '@clerk/nextjs': `
    const reader = { userId: 'user_one', getToken: async () => 'fixture' }
    export const useAuth = () => reader`,
}

const SITE = `
  import { createRoot } from 'react-dom/client'
  import { usePathname } from 'next/navigation'
  import AssistantAnswered from '@/components/assistant/AssistantAnswered'
  import AssistantHost from '@/components/assistant/AssistantHost'
  import { ScrollRuntimeProvider } from '@/components/motion/ScrollRuntime'
  import { ASSISTANT_PAGES } from './e2e/fixtures/assistant-pages'

  const Chapter = ({ id }) => <section id={id}><h2 id={id + '-label'}>{id}</h2><div data-chapter-main=""><div style={{ height: 300, border: '1px solid' }}>Notes</div></div></section>
  const OPEN = { open: { chat: '${FRAME}' }, read: true, reader: null }
  function Site() {
    const path = usePathname()
    return <ScrollRuntimeProvider>
      <main data-arrival-part="content" key={path} style={{ position: 'relative', padding: '900px 0 1200px' }}><Chapter id={path.endsWith('/sources') ? 'list' : 'summary'} /></main>
      {ASSISTANT_PAGES.some(({ address }) => address.test(path)) ? <AssistantAnswered answer={OPEN} /> : null}
      <AssistantHost />
    </ScrollRuntimeProvider>
  }
  createRoot(document.getElementById('site')).render(<Site />)`

const standIns: Plugin = {
  name: 'stand-ins',
  setup({ onResolve, onLoad }) {
    onResolve({ filter: /^(?:next\/(?:navigation|dynamic|link)|@clerk\/nextjs)$/ }, ({ path }) => ({ path, namespace: 'framework' }))
    onResolve({ filter: /^\.\/pages$/ }, () => ({ path: `${process.cwd()}/e2e/fixtures/assistant-pages.ts` }))
    onLoad({ filter: /.*/, namespace: 'framework' }, ({ path }) => ({ contents: FRAMEWORK[path], resolveDir: process.cwd() }))
  },
}

const site = build({
  stdin: { contents: SITE, resolveDir: process.cwd(), loader: 'tsx' }, plugins: [standIns],
  bundle: true, write: false, format: 'iife', outdir: 'out', tsconfig: 'tsconfig.json', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'silent',
}).then(({ outputFiles }) => {
  const [js, css] = ['.js', '.css'].map((end) => outputFiles.find(({ path }) => path.endsWith(end))!.text)
  return { js, css }
})

const panel = (page: Page) => page.locator('[data-assistant-panel]')
const field = (page: Page) => panel(page).getByRole('combobox')
const frameOf = (page: Page) => page.frameLocator('[data-assistant-panel] iframe')
const go = (page: Page, path: string) => page.evaluate((to) => (window as unknown as { go: (path: string) => void }).go(to), path)
const ask = async (page: Page, text: string) => { await field(page).fill(text); await field(page).press('Enter') }

/** The small site at any address, with the frame, the tools and the model of the fixtures. */
async function openSite(page: Page, context: BrowserContext, baseURL: string | undefined, path: string, turns: Turn[]) {
  const { js, css } = await site
  const served = async (answer: Response) => ({ status: answer.status, headers: Object.fromEntries(answer.headers), body: await answer.text() })
  const [document, loginEnd] = [await served(await framePage(new URL(baseURL!).origin)), await served(await connectPage())]
  await context.route((url) => !url.hostname.endsWith('openrouter.ai'), (route) => {
    const { origin, pathname } = new URL(route.request().url())
    if (origin === FRAME) return route.fulfill(document)
    if (pathname === '/assistant-connect') return route.fulfill(loginEnd)
    if (pathname === '/site.js') return route.fulfill({ contentType: 'text/javascript', body: js })
    if (pathname.endsWith('/ai/tools')) return route.fulfill({ json: aiToolsFixture() })
    if (pathname.includes('/ai/tools/')) return route.fulfill({ json: aiToolAnswer(pathname.split('/').at(-1), route.request().postDataJSON(), [{ id: 'QAS', kind: 'company', name: 'Qa Short Inc.' }]).body })
    return route.fulfill({ contentType: 'text/html', body: `<!doctype html><meta charset="utf-8"><title>Notebooks</title><style>${css}</style><div id="site"></div><script src="/site.js"></script>` })
  })
  const provider = await openRouter(context, turns)
  await page.goto(path)
  return { sent: () => provider.seen.filter(({ path }) => path.endsWith('/chat/completions')).map(({ body }) => JSON.parse(body)) }
}
async function connect(page: Page) {
  await panel(page).getByRole('button', { name: 'Connect', exact: true }).click()
  await expect(frameOf(page).getByText('Connect OpenRouter and ask anything about the notebook on screen.')).toBeVisible()
  await connectAI(page.context(), frameOf(page))
  await expect(field(page)).toBeFocused()
}

test('a new kind of page brings its own words, places and questions', async ({ page, context, baseURL }) => {
  await openSite(page, context, baseURL, '/elsewhere', [])
  await expect(page.locator('#summary')).toBeAttached()
  await expect(page.locator('[data-assistant]')).toHaveCount(0)
  await go(page, '/notebooks/first')
  await page.locator('[data-assistant] > button').click()
  await expect(panel(page).getByText('The first notebook · Notes')).toBeVisible()
  await expect(field(page)).toHaveAttribute('placeholder', 'Ask about The first notebook')
  await expect(panel(page).getByRole('list', { name: 'Go to' }).getByRole('button')).toHaveText(['Summary', 'Where it comes from'])
  await expect(panel(page).getByRole('list', { name: 'Ask' }).getByRole('button')).toHaveText(['What does it say first?'])

  await field(page).fill('where')
  await expect(page.getByRole('option').first()).toHaveText('Where it comes fromSources')
  await field(page).press('Enter')
  await expect(page).toHaveURL(/\/notebooks\/first\/sources#list$/)
  await expect(panel(page).locator('[data-assistant-place]')).toContainText('Showing Where it comes from')
  await expect(panel(page).getByText('The first notebook · Sources')).toBeVisible()
  await expect(page.locator('[data-place-mark]')).toBeInViewport()
  await panel(page).getByRole('button', { name: 'Back', exact: true }).click()
  await expect(page).toHaveURL(/\/notebooks\/first$/)

  await go(page, '/elsewhere')
  await expect(page.locator('[data-assistant] > button')).toBeHidden()
})

test('the AI is told of the page it is on, moves it, and starts again with another subject of any kind', async ({ page, context, baseURL }) => {
  const { sent } = await openSite(page, context, baseURL, '/notebooks/first', [
    { calls: [['go_to', { destination: 'sources.list' }], ['company_brief', { ticker: 'QAS' }]] }, { text: ['Revenue was [[f1]].'] },
    { text: ['It is a company.'] }, { hang: true },
  ])
  await page.locator('[data-assistant] > button').click()
  await connect(page)
  await ask(page, 'What is behind it?')
  await expect(page).toHaveURL(/\/notebooks\/first\/sources#list$/)
  // No company is the page's own, so the figure names its own.
  await expect(frameOf(page).locator('.rows li')).toContainText('QAS Revenue')
  const [first] = sent()
  expect(first.messages[0].content).toContain('The page the reader has open:\nNotebook: "The first notebook"\nAnswer in')
  expect(first.tools.at(-1).function.parameters.properties.destination.enum).toEqual(['notes.summary', 'sources.list'])

  await go(page, '/stocks/QAS')
  await expect(panel(page).getByText('QAS · Overview')).toBeVisible()
  await expect(frameOf(page).locator('.subject')).toHaveText('Now on QAS')
  await ask(page, 'What is this?')
  await expect(frameOf(page).locator('article').last()).toContainText('It is a company.')
  const { messages } = sent().at(-1)
  expect(messages[0].content).toContain('Company: "QAS"\nTicker: "QAS"\nTab: "overview"')
  expect(messages.slice(1).map(({ content }: { content: string }) => content)).toEqual(['What is this?'])

  await go(page, '/notebooks/second')
  await expect(frameOf(page).locator('.subject').last()).toHaveText('Now on The second notebook')
  await ask(page, 'And this one?')
  await expect.poll(() => sent().length).toBe(4)
  // Another part of the same notebook is the same conversation.
  await go(page, '/notebooks/second/sources')
  await expect(panel(page).getByText('The second notebook · Sources')).toBeVisible()
  await expect(panel(page).getByRole('button', { name: 'Stop' })).toBeVisible()
  await go(page, '/notebooks/third')
  await expect(frameOf(page).getByText('Ended when you changed notebook.')).toBeVisible()
  await expect(page.locator('iframe')).toHaveCount(1)
})
