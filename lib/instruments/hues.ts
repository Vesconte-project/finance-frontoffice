/**
 * One hue for each industry and each part of the world, on every page: an industry has the
 * same colour on a country's map and on a commodity's wheel. Drawn with the Atlas's own
 * saturation and lightness, by theme.
 */
const HUES: Readonly<Record<string, number>> = {
  'Utilities': 212, 'Food and household': 34, 'Banks and insurance': 262, 'Energy': 8, 'Materials': 110, 'Industry': 172, 'Media and telecom': 320,
  'Technology': 58, 'Shops and leisure': 190, 'Health care': 145, 'Property': 285, 'Cars and leisure': 84,
  // The same industries by the names that the companies' own data has for them.
  'Financial Services': 262, 'Healthcare': 145, 'Real Estate': 285, 'Basic Materials': 110, 'Industrials': 172, 'Communication Services': 320, 'Consumer Defensive': 34, 'Consumer Cyclical': 84,
  'Producers': 8, 'Oil services': 34, 'Refiners': 58, 'Pipelines': 285, 'Airlines': 212, 'Freight': 172, 'Chemicals': 110,
  'World': 212, 'Regions': 145, 'Sectors': 8, 'Bonds': 285, 'Gold': 58,
  'US government': 212, 'Companies': 34, 'Mixed': 145, 'Inflation protected': 320,
  'Apps': 34, 'Payments': 212, 'Trading and lending': 145, 'Data and storage': 285, 'Memes': 340,
  'Prices': 340, 'Homes': 285, 'Households': 34, 'Jobs': 145, 'Money and credit': 212,
  'Europe': 212, 'Americas': 34, 'Asia and Pacific': 145, 'Africa': 320,
}

export const hueOf = (name: string): number => HUES[name] ?? [...name].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 360, 7)
