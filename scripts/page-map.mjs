// Writes lib/page-map.json from lib/page-map.ts, for systems that link to the chapters of the page of a company or a fund.
// `sha256` is over the destinations as compact JSON. Usage: node scripts/page-map.mjs
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export function pageMapJson(destinations) {
  const served = destinations.map(({ id, tab, chapter, fund, label, kinds }) => ({ id, tab, chapter, ...(fund ? { fund } : {}), label, kinds }))
  const sha256 = createHash('sha256').update(JSON.stringify(served)).digest('hex')
  return `${JSON.stringify({ version: 1, sha256, destinations: served }, null, 2)}\n`
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { DESTINATIONS } = await import('../lib/page-map.ts')
  writeFileSync(new URL('../lib/page-map.json', import.meta.url), pageMapJson(DESTINATIONS))
}
