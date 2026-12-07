import assert from 'node:assert/strict'
import test from 'node:test'
import ts from 'typescript'
import {
  formatClock,
  formatDay,
  formatDayMonth,
  formatDayRange,
  formatFullDay,
  formatFullMoment,
  formatMoment,
  formatMonth,
  formatMonthTick,
  formatMonthYearTick,
  formatTime,
  formatWeekday,
  formatWeekdayDay,
  parseDate,
} from '../lib/format-date'
import { readRepoFile, walk } from './copy-scan'

/*
 * Two founder decisions of 2026-12-01 (FV-19, FV-20), held by code (docs/design/design-system.md):
 *
 * FV-19: a missing value is a dashed empty mark with its reason (components/ui/MissingValue.tsx),
 * never "—", a blank or 0. A string or JSX text that is only a dash is a value drawn as a dash.
 * Dashes inside prose and ranges ("Nov 24 – 30") are punctuation and stay allowed.
 *
 * FV-20: every date is month first, in UTC, through lib/format-date.ts. Formatting a date
 * anywhere else (toLocaleDateString, Intl.DateTimeFormat, a toLocaleString with date fields)
 * fails here, so the later locale work changes one module.
 */

const DATE_MODULE = 'lib/format-date.ts'
const SOURCES = [...walk('app', /\.tsx?$/), ...walk('components', /\.tsx?$/), ...walk('lib', /\.tsx?$/)]
  .filter((file) => !/\.test\.tsx?$/.test(file) && !file.endsWith('.d.ts'))
  .sort()

const DATE_METHODS = new Set(['toLocaleDateString', 'toLocaleTimeString', 'toUTCString', 'toDateString', 'toTimeString', 'toGMTString'])
const DATE_OPTIONS = new Set(['weekday', 'era', 'year', 'month', 'day', 'hour', 'minute', 'second', 'timeZone', 'timeZoneName', 'dateStyle', 'timeStyle', 'hour12', 'hourCycle'])
const DASH_ONLY = /^\s*[—–]\s*$/

type Finding = { file: string; line: number; text: string }

function scan(file: string) {
  const source = ts.createSourceFile(file, readRepoFile(file), ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const dates: Finding[] = []
  const dashes: Finding[] = []
  const at = (node: ts.Node) => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1
  const visit = (node: ts.Node) => {
    if (ts.isPropertyAccessExpression(node)) {
      const name = node.name.text
      if (DATE_METHODS.has(name)) dates.push({ file, line: at(node), text: name })
      if (name === 'DateTimeFormat' && ts.isIdentifier(node.expression) && node.expression.text === 'Intl') dates.push({ file, line: at(node), text: 'Intl.DateTimeFormat' })
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'toLocaleString') {
      const options = node.arguments[1]
      const dateFields = options && ts.isObjectLiteralExpression(options) && options.properties.some((property) => property.name && ts.isIdentifier(property.name) && DATE_OPTIONS.has(property.name.text))
      if (dateFields) dates.push({ file, line: at(node), text: 'toLocaleString with date fields' })
    }
    if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && DASH_ONLY.test(node.text)) {
      dashes.push({ file, line: at(node), text: JSON.stringify(node.text) })
    }
    if (ts.isJsxText(node) && DASH_ONLY.test(node.text)) dashes.push({ file, line: at(node), text: JSON.stringify(node.text.trim()) })
    ts.forEachChild(node, visit)
  }
  visit(source)
  return { dates, dashes }
}

const findings = SOURCES.map(scan)
const list = (items: Finding[]) => items.map((item) => `${item.file}:${item.line} ${item.text}`).join('\n')

test('dates are formatted only by lib/format-date.ts', () => {
  const offenders = findings.flatMap((finding) => finding.dates).filter((item) => item.file !== DATE_MODULE)
  assert.equal(offenders.length, 0, `Format dates with lib/format-date.ts (FV-20):\n${list(offenders)}`)
})

test('no value is drawn as a dash: use components/ui/MissingValue.tsx', () => {
  const offenders = findings.flatMap((finding) => finding.dashes)
  assert.equal(offenders.length, 0, `A missing value is a MissingValue mark with its reason (FV-19), never a dash:\n${list(offenders)}`)
})

test('the guard sees what it guards', () => {
  const probe = (code: string) => {
    const source = ts.createSourceFile('probe.tsx', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    let dates = 0
    let dashes = 0
    const visit = (node: ts.Node) => {
      if (ts.isPropertyAccessExpression(node) && (DATE_METHODS.has(node.name.text) || node.name.text === 'DateTimeFormat')) dates++
      if ((ts.isStringLiteral(node) || ts.isJsxText(node)) && DASH_ONLY.test(node.text)) dashes++
      ts.forEachChild(node, visit)
    }
    visit(source)
    return { dates, dashes }
  }
  assert.deepEqual(probe("const a = d.toLocaleDateString('en-GB'); const b = new Intl.DateTimeFormat('en-US')"), { dates: 2, dashes: 0 })
  assert.deepEqual(probe("const a = v ?? '—'; const b = <b>—</b>; const c = 'Nov 24 – 30'"), { dates: 0, dashes: 2 })
})

const now = new Date('2026-12-01T10:00:00Z')

test('the four founder forms: full day, current-year day, moment, month', () => {
  assert.equal(formatFullDay('2026-11-28'), 'Nov 28, 2026')
  assert.equal(formatDay('2026-11-28', now), 'Nov 28')
  assert.equal(formatDay('2025-11-28', now), 'Nov 28, 2025')
  assert.equal(formatDayMonth('2025-11-28'), 'Nov 28')
  assert.equal(formatMoment('2026-11-28T14:12:00Z', now), 'Nov 28, 14:12 UTC')
  assert.equal(formatMoment('2025-11-28T14:12:00Z', now), 'Nov 28, 2025, 14:12 UTC')
  assert.equal(formatFullMoment('2026-11-28T14:12:00Z'), 'Nov 28, 2026, 14:12 UTC')
  assert.equal(formatMonth('2026-11'), 'Nov 2026')
  assert.equal(formatMonth('2026-11-28T23:00:00Z'), 'Nov 2026')
})

test('every date is read in UTC, whatever the reader’s zone', () => {
  // 23:30 at UTC−2 is the next day in UTC: the day shown is the UTC one.
  assert.equal(formatFullDay('2026-11-28T23:30:00-02:00'), 'Nov 29, 2026')
  assert.equal(formatTime('2026-11-28T23:30:00-02:00'), '01:30 UTC')
  assert.equal(formatClock('2026-11-28T23:30:00-02:00'), '01:30')
  // A calendar day never moves: it is that day's UTC midnight.
  assert.equal(parseDate('2026-01-01')?.toISOString(), '2026-01-01T00:00:00.000Z')
  assert.equal(formatFullDay(Date.UTC(2026, 0, 1)), 'Jan 1, 2026')
  assert.equal(formatWeekday('2026-11-30'), 'Mon')
  assert.equal(formatWeekday('2026-11-30', 'long'), 'Monday')
  assert.equal(formatWeekdayDay('2026-11-30'), 'Mon, Nov 30')
})

test('compact chart ticks and ranges stay month first', () => {
  assert.equal(formatMonthTick('2026-11-03'), 'Nov')
  assert.equal(formatMonthYearTick('2026-11-03'), "Nov '26")
  assert.equal(formatDayRange('2026-11-24', '2026-11-30'), 'Nov 24 – 30, 2026')
  assert.equal(formatDayRange('2026-11-30', '2026-12-06'), 'Nov 30 – Dec 6, 2026')
  assert.equal(formatDayRange('2025-12-29', '2026-01-04'), 'Dec 29, 2025 – Jan 4, 2026')
})

test('a value that is not a date gives null, never a made-up date', () => {
  for (const value of ['', 'not a date', null, undefined, Number.NaN]) {
    assert.equal(formatFullDay(value), null)
    assert.equal(formatMoment(value, now), null)
  }
})
