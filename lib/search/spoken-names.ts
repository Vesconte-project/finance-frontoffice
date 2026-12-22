import { fold, words } from './text'
import { NAME_LANGUAGES, NEW_MONEY } from './vocabulary'

/** The names of countries and currencies in the languages readers type, from the platform (`Intl`). */

export type SpokenName = { name: string; language: keyof typeof NAME_LANGUAGES }

/** The names of a country (its short one too: "Hong Kong", not only "Hong Kong SAR China") or of a currency. */
export function displayNames(type: 'region' | 'currency', code: string): SpokenName[] {
  return (Object.keys(NAME_LANGUAGES) as Array<keyof typeof NAME_LANGUAGES>).flatMap((language) =>
    (type === 'region' ? ['long', 'short'] as const : ['long'] as const).flatMap((style) => {
      let name: string | undefined
      try {
        name = namesIn(language, type, style)?.of(code)
      } catch {
        // Not a code (`of` throws): the row keeps the names the index sends.
      }
      return name && name !== code ? [{ name: fold(name), language }] : []
    }))
}

/** "yen", "real", "libra": the word for the money itself. */
export function moneyWord({ name, language }: SpokenName): string {
  const all = words(name)
  return NAME_LANGUAGES[language] === 'last' ? all[all.length - 1] : all.find((word) => !NEW_MONEY.has(word)) ?? name
}

const nameReaders = new Map<string, Intl.DisplayNames | null>()
function namesIn(language: string, type: 'region' | 'currency', style: 'long' | 'short'): Intl.DisplayNames | null {
  const key = `${language}:${type}:${style}`
  if (!nameReaders.has(key)) {
    let reader: Intl.DisplayNames | null = null
    try {
      reader = new Intl.DisplayNames([language], { type, style, fallback: 'code' })
    } catch {
      // A browser without the data keeps the names the index sends.
    }
    nameReaders.set(key, reader)
  }
  return nameReaders.get(key) ?? null
}
