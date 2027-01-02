import type { LifeApi } from './api'

export type SealCheck = 'agrees' | 'differs' | 'open' | 'not-there'
const hex = (bytes: ArrayBuffer): string => [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('')

/**
 * Works the hash of a night out again in the reader's own browser: the hash of the night before, a line feed, and the
 * lines of the night. `agrees` when it is the one that was written down and the forecast's own line is in it.
 */
export async function checkSeal(api: Pick<LifeApi, 'night' | 'nights'>, of: Readonly<{ statement: string; sha256: string; night: number | null }>): Promise<SealCheck> {
  if (of.night === null) return 'open'
  const lines: string[] = []
  for (let cursor: string | null = null; ;) {
    const part = await api.night(of.night, cursor)
    lines.push(...part.lines)
    if (!part.next_cursor) break
    cursor = part.next_cursor
  }
  if (!lines.some((line) => line.startsWith(`${of.statement} ${of.sha256} `))) return 'not-there'
  for (let cursor: string | null = null; ;) {
    const page = await api.nights({ cursor, limit: 100 })
    const night = page.items.find((one) => one.night === of.night)
    if (night) return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${night.before_sha256 ?? ''}\n${lines.join('\n')}`))) === night.sha256 ? 'agrees' : 'differs'
    if (!page.next_cursor) return 'not-there'
    cursor = page.next_cursor
  }
}
