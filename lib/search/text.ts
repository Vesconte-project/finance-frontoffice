/** Text folding and typing distance for the search ranking. Pure, no React. */

/* "&" and its spoken forms are one word, so "at&t", "at and t" and "johnson e johnson" meet. */
const AND = '&'

/**
 * Lower case, no accents, one space between words. "J.P. Morgan" and "U.S." lose
 * their dots, "E.ON" too, "McDonald's" its apostrophe; the article of "L'Oréal" is a word apart; every other mark separates words.
 */
export function fold(raw: string): string {
  return raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ı/g, 'i')
    .replace(/(^|[^\p{L}])([ld])['’`´](?=\p{L})/gu, '$1$2 ')
    .replace(/['’`´]/g, '')
    .replace(/\b([a-z])\.(?=[a-z])/g, '$1')
    .replace(/&/g, ` ${AND} `)
    .replace(/[^\p{L}\p{N}&]+/gu, ' ')
    .trim()
}

export function words(folded: string): string[] {
  return folded ? folded.split(' ') : []
}

/** Words that only join others. They are never needed for a match. */
const JOINING = new Set([AND, 'and', 'the', 'of', 'e', 'y', 'und', 'et', 'de', 'do', 'da', 'dos', 'das', 'del', 'la', 'le', 'los', 'las', 'l', 'd', 'du', 'des', 'a', 'o', 'or', 'ou', 'in', 'for', 'to', 'em', 'para', 'vs', 'versus'])

export function isJoining(word: string): boolean {
  return JOINING.has(word)
}

/** A bit per letter or digit: two words whose sets differ too much cannot be a typing error apart. */
export function letterMask(word: string): number {
  let mask = 0
  for (let i = 0; i < word.length; i += 1) {
    const code = word.charCodeAt(i)
    if (code >= 97 && code <= 122) mask |= 1 << (code - 97)
    else mask |= 1 << (26 + (code % 6))
  }
  return mask
}

export function bitCount(value: number): number {
  let v = value - ((value >>> 1) & 0x55555555)
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333)
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24
}

/* Where each letter sits on a QWERTY keyboard; AZERTY and QWERTZ share most neighbours. */
const KEY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']
const KEYS = new Map<string, [number, number]>()
KEY_ROWS.forEach((row, y) => [...row].forEach((key, x) => KEYS.set(key, [x + y * 0.5, y])))

function neighbours(a: string, b: string): boolean {
  const [from, to] = [KEYS.get(a), KEYS.get(b)]
  return Boolean(from && to) && Math.abs(from![0] - to![0]) <= 1 && Math.abs(from![1] - to![1]) <= 1
}

/** What one slip costs. A swap, a doubled letter and a neighbouring key are the slips fingers make. */
export const FINGER_SLIP = 0.8
const OTHER = 1

const WIDTH = 40
let before = new Float64Array(WIDTH)
let above = new Float64Array(WIDTH)
let row = new Float64Array(WIDTH)

/**
 * The typing distance from `typed` to the closest beginning of `word` (swapped,
 * missing, extra and wrong letters), and how much of the word that beginning is.
 * Null when it is over `limit` slips.
 */
export function typingDistance(typed: string, word: string, limit: number): { cost: number; length: number } | null {
  const target = Math.min(word.length, typed.length + Math.ceil(limit), WIDTH - 1)
  if (target < typed.length - Math.ceil(limit)) return null
  for (let j = 0; j <= target; j += 1) above[j] = j
  for (let i = 1; i <= typed.length; i += 1) {
    const letter = typed[i - 1]
    row[0] = i
    let lowest = i
    for (let j = 1; j <= target; j += 1) {
      const other = word[j - 1]
      const wrong = above[j - 1] + (letter === other ? 0 : neighbours(letter, other) ? FINGER_SLIP : OTHER)
      const extra = above[j] + (i > 1 && letter === typed[i - 2] ? FINGER_SLIP : OTHER)
      const missing = row[j - 1] + (j > 1 && other === word[j - 2] ? FINGER_SLIP : OTHER)
      let cost = Math.min(wrong, extra, missing)
      if (i > 1 && j > 1 && letter !== other && letter === word[j - 2] && typed[i - 2] === other) cost = Math.min(cost, before[j - 2] + FINGER_SLIP)
      row[j] = cost
      if (cost < lowest) lowest = cost
    }
    if (lowest > limit) return null
    ;[before, above, row] = [above, row, before]
  }
  let best = Infinity
  let length = 0
  for (let j = Math.max(1, typed.length - Math.ceil(limit)); j <= target; j += 1) {
    // Equal cost: the longer beginning, so a whole word counts as whole.
    if (above[j] <= best) {
      best = above[j]
      length = j
    }
  }
  return best <= limit ? { cost: best, length } : null
}
