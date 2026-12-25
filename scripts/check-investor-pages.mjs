// Opens each address of lib/investor-pages.json once and lists what it found. Run by hand
// (npm run check:investor-pages); it changes nothing and is not part of CI. Pure Node, no dependencies.
import { readFileSync } from 'node:fs'
import { setTimeout as pause } from 'node:timers/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'

const LIST = fileURLToPath(new URL('../lib/investor-pages.json', import.meta.url))
const HOSTS_AT_ONCE = 8
const PAUSE_ON_ONE_HOST = 2_000
const WAIT = 20_000
const HEADERS = { 'user-agent': 'Mozilla/5.0 (compatible; link-check/1.0)', accept: 'text/html,application/xhtml+xml', 'accept-language': 'en' }

export const OUTCOMES = {
  opens: 'Opens',
  moved: 'Moved to another host',
  refused: 'Refused robots (not a fault: open it in a browser)',
  missing: 'Not found',
  silent: 'No answer, or a server error',
}

/** What an answer says about an address. `status` is null when nothing came; `url` is where the redirects ended. */
export function outcomeOf(address, { status, url = address, challenged = false }) {
  if (status === null) return 'silent'
  if (status === 404 || status === 410) return 'missing'
  if (new URL(url).host !== new URL(address).host) return 'moved'
  if (challenged || [401, 403, 405, 406, 429, 999].includes(status)) return 'refused'
  return status >= 200 && status < 300 ? 'opens' : 'silent'
}

function groupBy(items, keyOf) {
  const groups = new Map()
  for (const item of items) groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item])
  return groups
}

async function open(address) {
  try {
    const response = await fetch(address, { headers: HEADERS, redirect: 'follow', signal: AbortSignal.timeout(WAIT) })
    // The answer is enough; the page itself is not read.
    await response.body?.cancel().catch(() => {})
    return { status: response.status, url: response.url, challenged: response.headers.get('cf-mitigated') === 'challenge' }
  } catch (error) {
    return { status: null, why: error.cause?.code ?? error.cause?.message ?? error.message }
  }
}

/** Several hosts at a time; the addresses of one host one after the other, with a pause between them. */
async function openAll(addresses) {
  const hosts = [...groupBy(addresses, (address) => new URL(address).host).values()]
  const found = new Map()
  const next = async () => {
    for (let host = hosts.shift(); host; host = hosts.shift()) {
      for (const [index, address] of host.entries()) {
        if (index > 0) await pause(PAUSE_ON_ONE_HOST)
        found.set(address, await open(address))
      }
    }
  }
  await Promise.all(Array.from({ length: HOSTS_AT_ONCE }, next))
  return found
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { confirmed, pages } = JSON.parse(readFileSync(LIST, 'utf8'))
  // Share classes of one company have one address, opened once.
  const symbols = groupBy(Object.keys(pages), (symbol) => pages[symbol])
  const found = await openAll([...symbols.keys()])
  const lines = groupBy([...symbols.keys()], (address) => outcomeOf(address, found.get(address)))
  console.log(`${symbols.size} addresses, last confirmed ${confirmed}`)
  for (const [outcome, title] of Object.entries(OUTCOMES)) {
    const addresses = lines.get(outcome) ?? []
    console.log(`\n${title}: ${addresses.length}`)
    for (const address of addresses) {
      const { status, url, why } = found.get(address)
      const notes = [status ?? why, url && url !== address ? `now ${url}` : null].filter(Boolean)
      console.log(`  ${symbols.get(address).join(', ')}  ${address}  (${notes.join(', ')})`)
    }
  }
}
