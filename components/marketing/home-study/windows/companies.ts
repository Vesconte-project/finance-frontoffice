/*
 * The company pages the debt window opens, photographed from the site on December 23, 2026.
 * Each figure is the company's latest full fiscal year, as filed. `phone` is the height of the page as a phone
 * shows it, down to a line between two years.
 */

export const COMPANIES = [
  { name: 'Microsoft', ticker: 'MSFT', phone: 613, alt: 'Microsoft’s debt and cash year by year: $40.3 billion owed and $20.9 billion in cash at the end of fiscal 2026.' },
  { name: 'Apple', ticker: 'AAPL', phone: 661, alt: 'Apple’s debt and cash year by year: $80.1 billion owed and $36.3 billion in cash at the end of fiscal 2026.' },
  { name: 'Nvidia', ticker: 'NVDA', phone: 660, alt: 'Nvidia’s debt and cash year by year: $8.47 billion owed and $10.6 billion in cash at the end of fiscal 2026.' },
] as const

export type Company = (typeof COMPANIES)[number]

/** The page as a wide screen shows it and, `phone`, as a phone does. */
export const pagesOf = ({ ticker }: Company, phone = false) => {
  const file = `/home-study/windows-owes-${ticker.toLowerCase()}${phone ? '-phone' : ''}`
  return { light: `${file}-light.webp`, dark: `${file}-dark.webp` }
}
