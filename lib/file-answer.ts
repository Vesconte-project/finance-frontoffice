import { isAccountClosing, PlatformError } from './platform-client'

/** What a file says of itself, as the backend wrote it. */
const OF_FILE = ['Content-Type', 'Content-Length', 'Content-Disposition', 'X-Content-SHA256']
const SAFE = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }

/** A file goes on as it comes, and never with a length that its bytes do not have: what came packed is open here. Cut on the way, it ends here as an error too, and the browser keeps no half file as a whole one. */
export function fileAnswer(upstream: Response): Response {
  return new Response(upstream.body, { status: upstream.status, headers: {
    ...Object.fromEntries(OF_FILE.flatMap((name) => { const value = name === 'Content-Length' && upstream.headers.get('Content-Encoding') ? null : upstream.headers.get(name); return value ? [[name, value]] : [] })), ...SAFE } })
}

/** A link opens the answer itself, so a file that does not come says why in words, and when to ask again. */
function refusalWords(said: PlatformError): string {
  const { status, retryAfter, detail } = said
  const again = `Try again ${retryAfter ? `in ${retryAfter} ${retryAfter === 1 ? 'second' : 'seconds'}` : 'in a minute'}.`
  const reason = (detail as { reason?: unknown } | null)?.reason
  if (reason === 'source_withdrawn') return 'This file is not available: the source of its figures took back the right to share them.'
  if (status === 410 || reason === 'files_expired') return 'This file is no longer kept.'
  if (status === 429) return `You asked for too many files at once. ${again}`
  if (isAccountClosing(said)) return 'Your account is closed. Open the site to see until when you can keep it.'
  if (status === 401) return 'Sign in again to get this file.'
  if (status === 403) return 'Your account does not have access to this file.'
  if (status === 404) return 'This file does not exist.'
  if (status === 409) return 'This file is not there yet. It comes when the run ends with a result.'
  return `This file cannot be sent now. ${again}`
}

/** What is no answer of the backend is a fault on the way to it. */
export function fileRefusal(error: unknown): Response {
  const said = error instanceof PlatformError ? error : new PlatformError(502)
  return new Response(refusalWords(said), { status: said.status, headers: {
    'Content-Type': 'text/plain; charset=utf-8', ...SAFE, ...(said.retryAfter ? { 'Retry-After': String(said.retryAfter) } : {}) } })
}
