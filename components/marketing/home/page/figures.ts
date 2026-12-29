/**
 * The day on which every fact on the pages was last read at its source, as the page of sources gives it (sources/). It is
 * moved by hand, and only after these have been read again:
 * - Apple's sales and the page of its report (ring/apple-accounts.ts): a new Form 10-K every autumn.
 * - BP's sales (city/bp.ts): a new Form 20-F every March.
 * - The nine cities (city/): each company's sales, which have the largest profits, whether its sales are still above
 *   its city's bound ($8 billion in Hong Kong, $5 billion elsewhere), and where its head office is. HSBC is to move to 81
 *   Newgate Street in the spring of 2027, and TotalEnergies to 6 cours Michelet, Puteaux, by February 2027. Hana Financial
 *   moved to Incheon on September 30, 2026, so Seoul leaves it out. In São Paulo, Casas Bahia has been in court-supervised
 *   recovery since August 2026, and an exchange offer for the shares of Santander Brasil was filed on December 23, 2026.
 * - Every name in a city that has no page here yet (`waits`): it may have one by now.
 * - The names and symbols of all of them, and that each still has a page here.
 */
export const CHECKED = 'December 24, 2026'
