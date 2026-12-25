/** One and many of the currencies that `Intl` calls otherwise than their own page does, which has the backend's name. */
const NAMED: Readonly<Record<string, readonly [one: string, many: string]>> = {
  ISK: ['Icelandic krona', 'Icelandic kronur'],
  ILS: ['Israeli shekel', 'Israeli shekels'],
  TWD: ['Taiwan dollar', 'Taiwan dollars'],
}
const spoken = (code: string, count: 1 | 2) => {
  if (Object.hasOwn(NAMED, code)) return NAMED[code][count - 1]
  try { return new Intl.NumberFormat('en', { style: 'currency', currency: code, currencyDisplay: 'name', maximumFractionDigits: 0 }).formatToParts(count).find((part) => part.type === 'currency')?.value ?? code } catch { return code }
}
/** A currency within a sentence, from its code: "euros", "Japanese yen". */
export const moneyWords = (code: string): string => spoken(code, 2)
/** One of it: "euro", "Swiss franc". */
export const oneOfMoney = (code: string): string => spoken(code, 1)
