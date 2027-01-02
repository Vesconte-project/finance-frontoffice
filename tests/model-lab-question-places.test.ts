import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { PLACES, placeOf } from '../lib/model-lab/question/places'

const FOLDER = join(process.cwd(), 'lib', 'model-lab', 'fixtures', 'question')
const read = (file: string) => JSON.parse(readFileSync(join(FOLDER, file), 'utf8')) as Record<string, unknown>
const files = readdirSync(FOLDER)
const PAGES = {
  start: files.filter((f) => f === 'ask.empty.json'),
  ask: files.filter((f) => /^ask\.(?!empty|explore)/.test(f)),
  answer: files.filter((f) => /^answer\.(?!deleted)/.test(f)),
} as const

/** The fields down to two steps: what is inside follows its field. */
const paths = (value: Record<string, unknown>): string[] => Object.entries(value).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) && (k === 'data' || k === 'facts') ? Object.keys(v).map((x) => `${k}.${x}`) : v === null && (k === 'data' || k === 'facts') ? [] : [k]))

test('every field of the examples has a place on its page, and every place has a field', () => {
  for (const page of ['start', 'ask', 'answer'] as const) {
    const seen = new Set(PAGES[page].flatMap((file) => paths(read(file))))
    assert.ok(PAGES[page].length > 0)
    for (const path of seen) assert.ok(placeOf(page, path), `${page}: ${path} has no place`)
    for (const path of Object.keys(PLACES[page])) assert.ok(seen.has(path), `${page}: nothing reaches ${path}`)
  }
})
