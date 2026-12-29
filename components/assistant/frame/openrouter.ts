import { cleanText } from './protocol'

const API = 'https://openrouter.ai/api/v1'
export const DEFAULT_MODEL = 'openrouter/auto'

const MAX_TOKENS = 4_000
const MAX_TEXT = 8_000
const MAX_ARGUMENTS = 8_000
const MAX_TOOL_CALLS = 6
const MAX_LINE = 200_000
/** How long OpenRouter has for an answer of one piece, where the caller sets no time of its own. */
const SOON = 15_000

export type ProviderProblem = 'key' | 'credit' | 'limit' | 'model' | 'busy' | 'refused' | 'cut' | 'failed'
export class ProviderError extends Error {
  constructor(readonly problem: ProviderProblem) {
    super(problem)
  }
}

/** Why OpenRouter did not answer, from its HTTP status or the code of an error inside a stream. */
function problemOf(status: number): ProviderProblem {
  switch (status) {
    case 401: return 'key'
    case 402: return 'credit'
    case 403: return 'limit'
    case 404: return 'model'
    case 408: return 'failed'
    case 429: return 'busy'
    default: return status >= 400 && status < 500 ? 'refused' : 'failed'
  }
}

export type ToolCall = { id: string; type: 'function'; function: { name: string; arguments: string } }
export type Message =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string }
export type ToolSpec = { type: 'function'; function: { name: string; description: string; parameters: Record<string, unknown> } }
export type ChatRequest = { messages: Message[]; tools: ToolSpec[]; toolChoice: 'auto' | 'none'; onText: (text: string) => void; onCalls: () => void; signal: AbortSignal }
export type Reply = { text: string; calls: ToolCall[] }

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)))

export type Login = { verifier: string; state: string; codeChallenge: string }

export async function newLogin(): Promise<Login> {
  const verifier = random()
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return { verifier, state: random(), codeChallenge: base64url(new Uint8Array(digest)) }
}

async function call(path: string, init: RequestInit): Promise<Response> {
  const response = await fetch(`${API}${path}`, { ...init, credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer' })
  if (response.ok) return response
  throw new ProviderError(problemOf(response.status))
}

export async function exchangeCode(code: string, verifier: string, signal = AbortSignal.timeout(SOON)): Promise<string> {
  const response = await call('/auth/keys', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }),
    signal,
  })
  const { key } = (await response.json()) as { key?: unknown }
  if (typeof key !== 'string' || !/^[\x21-\x7e]{16,400}$/.test(key)) throw new ProviderError('failed')
  return key
}

export type KeyReading = {
  /** The most the key can spend in all, in dollars, and what is left of it; null when it has no limit. */
  limit: number | null
  left: number | null
  /** What it spent in OpenRouter's day, in dollars, with the provider keys the reader linked there. */
  today: number
  /** Whether the limit counts those linked keys. */
  countsLinked: boolean
  /** When the key ends, or null when it has no date. */
  worksUntil: number | null
}

/** What OpenRouter says of the key now. An answer that lacks any of it is a failure: nothing is guessed. */
export async function readKey(key: string, signal = AbortSignal.timeout(SOON)): Promise<KeyReading> {
  const response = await call('/key', { headers: { authorization: `Bearer ${key}` }, signal })
  const { data } = (await response.json().catch(() => ({}))) as { data?: Record<string, unknown> }
  const amount = (name: string): number => {
    const value = data?.[name]
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new ProviderError('failed')
    return value
  }
  const limit = data?.limit === null ? null : amount('limit')
  const end = data?.expires_at
  const worksUntil = typeof end === 'string' ? Date.parse(end) : null
  if (Number.isNaN(worksUntil) || (end !== null && worksUntil === null) || typeof data?.include_byok_in_limit !== 'boolean') throw new ProviderError('failed')
  return {
    limit, left: limit === null ? null : amount('limit_remaining'), worksUntil,
    today: amount('usage_daily') + amount('byok_usage_daily'), countsLinked: data.include_byok_in_limit,
  }
}

export type Model = { id: string; name: string }

/** The models that can use tools, by name. The list is public and needs no key. */
export async function listModels(): Promise<Model[]> {
  const response = await call('/models?supported_parameters=tools', {})
  const { data } = (await response.json()) as { data?: unknown }
  if (!Array.isArray(data)) return []
  return data.slice(0, 1000)
    .filter((model) => typeof model?.id === 'string' && /^[\w.:/~@-]{3,120}$/.test(model.id) && model.id !== DEFAULT_MODEL &&
      Array.isArray(model.supported_parameters) && model.supported_parameters.includes('tools'))
    .map((model) => ({ id: model.id, name: cleanText(model.name, 80) || model.id }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

type Delta = { content?: unknown; tool_calls?: { index?: unknown; id?: unknown; function?: { name?: unknown; arguments?: unknown } }[] }

/** Ends of a turn that leave its text unfinished. */
const UNFINISHED = ['length', 'content_filter', 'error']

/** One model turn, read as it streams. */
export async function streamChat(key: string, model: string, request: ChatRequest): Promise<Reply> {
  const response = await call('/chat/completions', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model,
      messages: request.messages,
      ...(request.tools.length ? { tools: request.tools, tool_choice: request.toolChoice } : {}),
      stream: true,
      max_tokens: MAX_TOKENS,
      provider: { data_collection: 'deny' },
    }),
    signal: request.signal,
  })
  if (!response.body) throw new ProviderError('failed')

  let text = ''
  const calls: ToolCall[] = []

  const read = (delta: Delta) => {
    if (typeof delta.content === 'string' && delta.content) {
      text += delta.content
      if (text.length > MAX_TEXT) throw new ProviderError('cut')
      if (!calls.length) request.onText(delta.content)
    }
    for (const part of Array.isArray(delta.tool_calls) ? delta.tool_calls : []) {
      const index = typeof part.index === 'number' ? part.index : 0
      if (!Number.isInteger(index) || index < 0 || index >= MAX_TOOL_CALLS || index > calls.length) continue
      if (!calls[index]) {
        calls[index] = { id: '', type: 'function', function: { name: '', arguments: '' } }
        if (index === 0) request.onCalls()
      }
      const entry = calls[index]
      if (typeof part.id === 'string' && !entry.id) entry.id = part.id.slice(0, 200)
      if (typeof part.function?.name === 'string') entry.function.name = (entry.function.name + part.function.name).slice(0, 64)
      if (typeof part.function?.arguments === 'string') entry.function.arguments = (entry.function.arguments + part.function.arguments).slice(0, MAX_ARGUMENTS)
    }
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let finished = false
  try {
    for (;;) {
      const { value, done } = await reader.read()
      buffer += done ? `${decoder.decode()}\n` : decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      if (buffer.length > MAX_LINE) throw new ProviderError('failed')
      for (const line of lines) {
        if (!line.startsWith('data:')) continue
        const data = line.slice(5).trim()
        if (data === '[DONE]') return { text, calls }
        let chunk: { error?: { code?: unknown }; choices?: { delta?: Delta; finish_reason?: unknown }[] }
        try {
          chunk = JSON.parse(data)
        } catch {
          throw new ProviderError('failed')
        }
        if (chunk?.error) throw new ProviderError(problemOf(Number(chunk.error.code)))
        const choice = chunk?.choices?.[0]
        if (choice?.delta) read(choice.delta)
        if (UNFINISHED.includes(choice?.finish_reason as string)) throw new ProviderError('cut')
        finished ||= Boolean(choice?.finish_reason)
      }
      if (done) {
        if (finished) return { text, calls }
        throw new ProviderError('cut')
      }
    }
  } finally {
    void reader.cancel().catch(() => {})
  }
}
