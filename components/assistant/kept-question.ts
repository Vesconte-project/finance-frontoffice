/** The question of a signed-out reader, kept in this tab alone while they sign in. */
const KEPT = 'vesconte:assistant-question'

export function keepQuestion(text: string) {
  try {
    if (text) window.sessionStorage.setItem(KEPT, text)
  } catch { /* Without storage the reader writes it again. */ }
}

/** The question kept, once. */
export function takeQuestion(): string {
  try {
    const text = window.sessionStorage.getItem(KEPT) ?? ''
    window.sessionStorage.removeItem(KEPT)
    return text
  } catch {
    return ''
  }
}
