import type { PlaceLevel } from './regions'

/**
 * The outlines of the places inside a country: which countries have them, how large each drawing is, and the credit that its
 * source asks for. The shapes are in `outlines/`, a file for each country (`outline-files.ts` reads one when it is drawn), and
 * `scripts/country-outlines.mjs` makes them. A country, or a level, that is not here has no map: its list and its line stand alone.
 *
 * Only sources whose own terms allow commercial use, read on 2026-12-30. Eurostat's outlines are not among them: "the data will
 * not be used for commercial purposes" (ec.europa.eu/eurostat/web/gisco/geodata/administrative-units).
 */
export type OutlineFile = {
  /** Left, top, width and height of the drawing. */
  box: readonly [number, number, number, number]
  /** Far parts, each in a frame of its own. `only`: the one place that a frame holds, by level: a press anywhere in it is on that place. */
  insets: readonly { box: readonly [number, number, number, number]; only: Readonly<Partial<Record<PlaceLevel, string>>> }[]
} & Readonly<Partial<Record<PlaceLevel, Readonly<Record<string, string>>>>>

type Credit = readonly { words: string; href: string }[]
export type Outlines = { size: readonly [number, number]; levels: readonly PlaceLevel[]; credit: Credit }

const BOTH = ['nuts3', 'nuts2'] as const
const CC_BY = { words: 'CC BY 4.0', href: 'https://creativecommons.org/licenses/by/4.0/' }
/** In the public domain: it asks for no credit, and has one all the same. */
const NATURAL_EARTH = { words: 'Natural Earth', href: 'https://www.naturalearthdata.com/about/terms-of-use/' }
const by = (words: string, href: string): Credit => [{ words, href }, CC_BY]

/** By the first two letters of the code of a place: those of Greece are `EL`. */
export const OUTLINES: Readonly<Record<string, Outlines>> = {
  AT: { size: [1008, 523], levels: BOTH, credit: by('Statistik Austria - data.statistik.gv.at', 'https://data.statistik.gv.at/web/meta.jsp?dataset=OGDEXT_NUTS_1') },
  BE: { size: [1008, 824], levels: BOTH, credit: by('Statbel, January 1, 2024', 'https://statbel.fgov.be/en/open-data/statistical-sectors-2024') },
  CH: { size: [1008, 642], levels: BOTH, credit: [NATURAL_EARTH] },
  CZ: { size: [1008, 577], levels: BOTH, credit: [NATURAL_EARTH] },
  DE: { size: [747, 1008], levels: BOTH, credit: [{ words: '© BKG (2026)', href: 'https://www.bkg.bund.de' }, { words: 'dl-de/by-2-0', href: 'https://www.govdata.de/dl-de/by-2-0' }, { words: 'data sources', href: 'https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_vg_nuts.pdf' }] },
  DK: { size: [1008, 801], levels: ['nuts2'], credit: [NATURAL_EARTH] },
  EL: { size: [986, 1008], levels: ['nuts2'], credit: [NATURAL_EARTH] },
  ES: { size: [1022, 952], levels: BOTH, credit: [NATURAL_EARTH] },
  FI: { size: [569, 1008], levels: BOTH, credit: by('Statistics Finland, regions 2024, downloaded December 30, 2026', 'https://stat.fi/en/about-us/get-to-know-statistics-finland/legislation/terms-of-use') },
  FR: { size: [1008, 1192], levels: BOTH, credit: [NATURAL_EARTH] },
  IE: { size: [713, 1008], levels: BOTH, credit: by('© Tailte Éireann', 'https://data-osi.opendata.arcgis.com/datasets/ed592af6f0444bf1b0becdb5925f9477_0') },
  IT: { size: [765, 1008], levels: BOTH, credit: by('Istat', 'https://www.istat.it/note-legali/') },
  NL: { size: [854, 1008], levels: BOTH, credit: by('CBS and Kadaster', 'https://www.pdok.nl/introductie/-/article/cbs-gebiedsindelingen') },
  NO: { size: [860, 1008], levels: BOTH, credit: [...by('© Kartverket', 'https://www.kartverket.no/api-og-data/vilkar-for-bruk'), NATURAL_EARTH] },
  PT: { size: [851, 1008], levels: BOTH, credit: [...by('Direção-Geral do Território', 'https://www.dgterritorio.gov.pt/dados-abertos'), NATURAL_EARTH] },
  SE: { size: [451, 1008], levels: BOTH, credit: [NATURAL_EARTH] },
  TR: { size: [1008, 445], levels: BOTH, credit: [NATURAL_EARTH] },
}
export const outlinesOf = (place: string, level: PlaceLevel): Outlines | null => { const own = OUTLINES[place.slice(0, 2)]; return own?.levels.includes(level) ? own : null }
