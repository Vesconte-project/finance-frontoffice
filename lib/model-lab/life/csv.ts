import type { Line } from './api'

export const MOST_LINES = 500
export type FileRead = Readonly<{ lines: readonly Line[] }> | Readonly<{ fault: 'empty' | 'no_columns' | 'too_many' }>

/** One line of a CSV in its cells. Quotes hold a comma, and two of them are one. */
function cells(line: string, by: string): string[] {
  const out: string[] = []
  let cell = '', quoted = false
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i]
    if (quoted && c === '"' && line[i + 1] === '"') { cell += '"'; i += 1 } else if (c === '"') quoted = !quoted
    else if (c === by && !quoted) { out.push(cell); cell = '' } else cell += c
  }
  return [...out, cell].map((one) => one.trim())
}

/** The two columns of a file, `for` and `value`, as they are written. The file stays in the browser, and the server judges each line. A spreadsheet of many countries parts its cells with `;`. */
export function readLines(text: string): FileRead {
  const rows = text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/).filter((row) => row.trim() !== '')
  if (rows.length === 0) return { fault: 'empty' }
  const by = [',', ';', '\t'].find((one) => rows[0].includes(one)) ?? ','
  const head = cells(rows[0], by).map((name) => name.toLowerCase())
  const on = head.indexOf('for'), value = head.indexOf('value')
  if (on < 0 || value < 0) return { fault: 'no_columns' }
  if (rows.length === 1) return { fault: 'empty' }
  if (rows.length - 1 > MOST_LINES) return { fault: 'too_many' }
  return { lines: rows.slice(1).map((row) => { const own = cells(row, by); return { for: own[on] ?? '', value: own[value] ?? '' } }) }
}

/** A cell of a CSV that we write. Text that a spreadsheet would run as a formula gets a mark before it. */
export function csvCell(value: string | number | null): string {
  if (value === null) return ''
  if (typeof value === 'number') return String(value)
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}
