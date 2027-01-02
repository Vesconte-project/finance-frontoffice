import type { OutlineFile } from './outlines'

/** The shapes of one country, asked for when its map is drawn and kept for the next one. Each is a file of its own, of 4 to 53 kB. */
const FILES: Readonly<Record<string, () => Promise<{ default: unknown }>>> = {
  AT: () => import('./outlines/at.json'),
  BE: () => import('./outlines/be.json'),
  CH: () => import('./outlines/ch.json'),
  CZ: () => import('./outlines/cz.json'),
  DE: () => import('./outlines/de.json'),
  DK: () => import('./outlines/dk.json'),
  EL: () => import('./outlines/el.json'),
  ES: () => import('./outlines/es.json'),
  FI: () => import('./outlines/fi.json'),
  FR: () => import('./outlines/fr.json'),
  GB: () => import('./outlines/gb.json'),
  IE: () => import('./outlines/ie.json'),
  IT: () => import('./outlines/it.json'),
  NL: () => import('./outlines/nl.json'),
  NO: () => import('./outlines/no.json'),
  PT: () => import('./outlines/pt.json'),
  SE: () => import('./outlines/se.json'),
  TR: () => import('./outlines/tr.json'),
}
const read = new Map<string, Promise<OutlineFile>>()
export function outlineFile(country: string): Promise<OutlineFile> {
  const held = read.get(country) ?? FILES[country]().then(({ default: file }) => file as OutlineFile)
  read.set(country, held)
  // One that did not come is asked for again.
  held.catch(() => read.delete(country))
  return held
}
