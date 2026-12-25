import 'server-only'
import type { BeingBuiltKind } from './being-built'
import { INSTRUMENT_KINDS } from './kinds'
import { listedInstrument, surelyListed, type ListedInstrument } from './listed-funds'
import { WITHOUT_FIGURES } from './without-figures'

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

/**
 * What is true of an instrument whether or not it has figures: its name, its code and what it is. The one rule for
 * every kind (FV-140): an instrument the search lists has a page. Null for a slug nobody knows, which has none;
 * throws when the list cannot be read and nothing else knows the slug, so its page says that it did not load.
 */
export async function listedPage(kind: BeingBuiltKind, slug: string): Promise<(ListedInstrument & { line: string }) | null> {
  if (!SLUG.test(slug)) return null
  const id = `${kind}:${slug}`, ours = WITHOUT_FIGURES.find((row) => row.id === id)
  // The backend's own row wins, as in the search.
  const row = ours ? await listedInstrument(id) ?? ours : await surelyListed(id)
  return row && { name: row.name, code: row.code, line: row.line ?? INSTRUMENT_KINDS[kind].label }
}
