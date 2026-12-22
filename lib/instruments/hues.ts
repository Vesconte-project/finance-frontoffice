/**
 * One hue for each industry and each part of the world, on every page: an industry has the
 * same colour on a country's map and on a commodity's wheel. Drawn with the Atlas's own
 * saturation and lightness, by theme.
 */
const HUES: Readonly<Record<string, number>> = {
  'Utilities': 212, 'Food and household': 34, 'Banks and insurance': 262, 'Energy': 8, 'Materials': 110, 'Industry': 172, 'Media and telecom': 320,
  'Technology': 58, 'Shops and leisure': 190, 'Health care': 145, 'Property': 285, 'Cars and leisure': 84,
  'Producers': 8, 'Oil services': 34, 'Refiners': 58, 'Pipelines': 285, 'Airlines': 212, 'Freight': 172, 'Chemicals': 110,
  'Europe': 212, 'Americas': 34, 'Asia and Pacific': 145, 'Africa': 320,
}

export const hueOf = (name: string): number => HUES[name] ?? [...name].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 360, 7)
