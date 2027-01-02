import { createHash } from 'node:crypto'
import { expect, type BrowserContext, type Frame, type FrameLocator } from '@playwright/test'

export const KEY = 'sk-or-v1-canary0000000000000000000000000000'

export type Turn = { text?: string[]; calls?: [string, unknown][]; hang?: boolean; status?: number; cut?: boolean }

/** What OpenRouter says of the key at `/api/v1/key`, which a test may change; `status` refuses the reading. */
export type Account = { status?: number; limit: number | null; limit_remaining: number | null; usage_daily: number; byok_usage_daily: number; include_byok_in_limit: boolean; expires_at: string | null }

const providers = new WeakMap<BrowserContext, Map<string, string>>()

/** OpenRouter in the browser: each question to the model takes the next turn, and the last one repeats. */
export async function openRouter(context: BrowserContext, turns: Turn[]) {
  const seen: { path: string; authorization: string; body: string }[] = []
  const challenges = new Map<string, string>()
  providers.set(context, challenges)
  const account: Account = {
    limit: 5, limit_remaining: 4.25, usage_daily: 0.12, byok_usage_daily: 0, include_byok_in_limit: true, expires_at: new Date(Date.now() + 30 * 86_400_000 - 60_000).toISOString(),
  }
  let turn = 0
  await context.route('https://openrouter.ai/**', async (route) => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (pathname === '/auth' || pathname.startsWith('/settings')) return route.fulfill({ contentType: 'text/html', body: '<title>OpenRouter</title>' })
    seen.push({ path: pathname, authorization: request.headers().authorization ?? '', body: request.postData() ?? '' })
    if (pathname === '/api/v1/models') return route.fulfill({ headers, json: { data: [{ id: 'example/tools', name: 'Example with tools', supported_parameters: ['tools'] }] } })
    if (pathname === '/api/v1/key') {
      const { status, ...data } = account
      return route.fulfill(status ? { status, headers, json: {} } : { headers, json: { data } })
    }
    if (pathname === '/api/v1/auth/keys') {
      const { code, code_verifier } = request.postDataJSON()
      const matches = createHash('sha256').update(code_verifier).digest('base64url') === challenges.get(code)
      return route.fulfill(matches ? { headers, json: { key: KEY } } : { status: 403, headers, json: {} })
    }
    const { text = [], calls = [], hang, status, cut } = turns[Math.min(turn++, turns.length - 1)]
    if (hang) return
    if (status) return route.fulfill({ status, headers, json: {} })
    const events = [
      ...text.map((content) => ({ content })),
      ...calls.map(([name, input], index) => ({ tool_calls: [{ index, id: `call_${index}`, function: { name, arguments: JSON.stringify(input) } }] })),
    ].map((delta) => `data: ${JSON.stringify({ choices: [{ delta }] })}\n\n`)
    return route.fulfill({ headers, contentType: 'text/event-stream', body: `${events.join('')}${cut ? '' : 'data: [DONE]\n\n'}` })
  })
  return { seen, challenges, account, turns: () => seen.filter(({ path }) => path.endsWith('/chat/completions')).length }
}

let logins = 0

/** Connects as a reader does: OpenRouter's page opens, and sends them back with a code. Call `openRouter` first. */
export async function connectAI(context: BrowserContext, frame: Frame | FrameLocator) {
  const opened = context.waitForEvent('page')
  await frame.getByRole('button', { name: 'Connect OpenRouter' }).click()
  const popup = await opened
  await popup.waitForURL('https://openrouter.ai/auth?**')
  const asked = new URL(popup.url()).searchParams
  const code = `login-${++logins}`
  providers.get(context)!.set(code, asked.get('code_challenge')!)
  // The page it goes back to closes itself.
  await popup.goto(`${asked.get('callback_url')}?code=${code}&state=${asked.get('state')}`).catch(() => {})
  await expect(frame.getByRole('button', { name: 'Connect OpenRouter' })).toBeHidden()
}
