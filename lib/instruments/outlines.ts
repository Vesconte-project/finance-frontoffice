import type { PlaceLevel, PlacesView } from './regions'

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
  insets: readonly { box: readonly [number, number, number, number]; /** Of one that shows small places again, larger: which part of the country it is. */ name?: string; only: Readonly<Partial<Record<PlaceLevel, string>>> }[]
} & Readonly<Partial<Record<PlaceLevel, Readonly<Record<string, string>>>>>

type Credit = readonly { words: string; href: string }[]
export type Outlines = { size: readonly [number, number]; levels: readonly PlaceLevel[]; /** The list of an office with codes of its own, with its year. A later list has no map until its outlines are here. */ codes?: string; credit: Credit; /** The lines of the credit stand each by itself, in the words of the office. */ sentences?: true }

const BOTH = ['nuts3', 'nuts2'] as const
const CC_BY = { words: 'CC BY 4.0', href: 'https://creativecommons.org/licenses/by/4.0/' }
/** In the public domain: it asks for no credit, and has one all the same. */
const NATURAL_EARTH = { words: 'Natural Earth', href: 'https://www.naturalearthdata.com/about/terms-of-use/' }
const by = (words: string, href: string): Credit => [{ words, href }, CC_BY]

/** By the first two letters of the code of a place, those of Greece being `EL`; or of the country, for a list of its own. */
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
  GB: {
    // Read on 2026-12-31: "supplied under the Open Government Licence", with these two lines in its own words. The edition is "Local Authority Districts (May 2026) Boundaries UK BUC".
    size: [946, 1008], levels: ['municipality'], codes: 'Local authorities 2026', sentences: true,
    credit: [
      { words: 'Source: Office for National Statistics licensed under the Open Government Licence v.3.0', href: 'https://www.ons.gov.uk/methodology/geography/licences' },
      { words: 'Contains OS data © Crown copyright and database right 2026', href: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/' },
    ],
  },
  IE: { size: [713, 1008], levels: BOTH, credit: by('© Tailte Éireann', 'https://data-osi.opendata.arcgis.com/datasets/ed592af6f0444bf1b0becdb5925f9477_0') },
  IT: { size: [765, 1008], levels: BOTH, credit: by('Istat', 'https://www.istat.it/note-legali/') },
  NL: { size: [854, 1008], levels: BOTH, credit: by('CBS and Kadaster', 'https://www.pdok.nl/introductie/-/article/cbs-gebiedsindelingen') },
  NO: { size: [860, 1008], levels: BOTH, credit: [...by('© Kartverket', 'https://www.kartverket.no/api-og-data/vilkar-for-bruk'), NATURAL_EARTH] },
  PT: { size: [851, 1008], levels: BOTH, credit: [...by('Direção-Geral do Território', 'https://www.dgterritorio.gov.pt/dados-abertos'), NATURAL_EARTH] },
  SE: { size: [451, 1008], levels: BOTH, credit: [NATURAL_EARTH] },
  TR: { size: [1008, 445], levels: BOTH, credit: [NATURAL_EARTH] },
}
/** The outlines of a map and the country that they are of, or null where there are none of its places. */
export function outlinesOf({ level, codes, places: [first] }: Pick<PlacesView, 'level' | 'codes'> & { places: readonly { id: string }[] }): (Outlines & { country: string }) | null {
  const country = level === 'municipality' ? Object.keys(OUTLINES).find((key) => OUTLINES[key].codes === codes) : first?.id.slice(0, 2), own = country ? OUTLINES[country] : undefined
  return country && own?.levels.includes(level) ? { ...own, country } : null
}
