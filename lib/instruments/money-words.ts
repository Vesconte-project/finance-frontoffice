const spoken = (code: string, count: number) => {
  try { return new Intl.NumberFormat('en', { style: 'currency', currency: code, currencyDisplay: 'name', maximumFractionDigits: 0 }).formatToParts(count).find((part) => part.type === 'currency')?.value ?? code } catch { return code }
}
/** A currency within a sentence, from its code: "euros", "Japanese yen". */
export const moneyWords = (code: string): string => spoken(code, 2)
/** One of it: "euro", "Swiss franc". */
export const oneOfMoney = (code: string): string => spoken(code, 1)
