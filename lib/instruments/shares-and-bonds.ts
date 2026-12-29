/** By the page of a country's bonds: the fund of its shares, and those of its bonds that it is measured against. One line for each country. */
export const SHARES_AND_BONDS: Readonly<Record<string, { shares: string; /** What it holds. */ of: string; bonds: readonly string[]; /** The currency they trade in. */ traded: string }>> = {
  'yields:united-states': { shares: 'SPY', of: 'large US companies', bonds: ['TLT', 'AGG'], traded: 'USD' },
}
/** By the page of a country's bonds: those whose auctions the backend can have. One line for each country. Every other page asks for none and waits for none. */
export const WITH_AUCTIONS: Readonly<Record<string, true>> = {
  'yields:united-states': true,
}
