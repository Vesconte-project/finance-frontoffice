import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { readRepoFile, scanCopy, walk, words } from './copy-scan'

/*
 * The site shows values, never a verdict on a share: no buy or sell, no bullish or bearish, no fair
 * price. This reads every string of the pages and the routes, by following the imports from app/, so
 * a component that no page draws is not read until a page draws it. The technical section has a
 * closed list of words and colours of its own: tests/technical-readings-render.test.mjs.
 */

const VERDICT = /(?<![\w-])(strong[- ]?(buy|sell)|(buy|sell)[- ](signal|idea|rating|call|now)s?|(what|when|stocks?|shares?|companies) to (buy|sell)|bullish|bearish|over(bought|sold)|(under|over)valued|fair(ly)? (price[sd]?|valued?)|trend (is|looks) (up|down)|(up|down)trends?)(?![\w-])/i
/** In a sentence these words can be about something else; in a label they are a verdict or a count of votes. */
const LABEL = /(?<![\w-])(buys?|sells?|neutral|outperform|underperform|points? (up|down))(?![\w-])/i
const LABEL_WORDS = 4

/** Words that are not the site's verdict on a share. Each one must still need its place here. */
const EXCEPTIONS: readonly { file: string; text: RegExp; why: string }[] = [
  { file: 'lib/analyst-consensus.ts', text: /^(Strong buy|Buy|Outperform|Underperform|Sell|Strong sell)$/, why: 'ratings published by analysts, named as theirs' },
  { file: 'components/marketing/ProductPage.tsx', text: /^Start with a view such as high-conviction/, why: 'the views of the signals screener, which is not published' },
  { file: 'lib/model-lab/fixtures/capabilities-v1.ts', text: /fair value/i, why: 'a question the reader tests in the Model Lab, marked as not built' },
  { file: 'lib/model-lab/fixtures/capabilities-rich.ts', text: /fair value/i, why: 'the same question, in the sample catalogue' },
]
/** Whole areas with their own meaning for these words. */
const OUTSIDE = [
  /^(app\/\(app\)\/qa|lib\/qa)\//, // no reader's page
]
/** The reader's own trading rules, where Buy and Sell are the names of the lines a reader draws. */
const OWN_RULES = /^(app\/\(app\)\/lab|components\/model-lab|lib\/model-lab)\//

function resolve(from: string, specifier: string): string | null {
  const base = specifier.startsWith('@/') ? specifier.slice(2) : specifier.startsWith('.') ? path.join(path.dirname(from), specifier) : null
  if (!base) return null
  return [base, `${base}.tsx`, `${base}.ts`, `${base}/index.tsx`, `${base}/index.ts`]
    .find((file) => /\.tsx?$/.test(file) && fs.existsSync(path.join(process.cwd(), file))) ?? null
}

/** Every module a page or a route can load, itself included. */
function shown(): string[] {
  const seen = new Set<string>()
  const queue = walk('app', /\.tsx?$/)
  while (queue.length) {
    const file = queue.pop()!
    if (seen.has(file) || OUTSIDE.some((area) => area.test(file))) continue
    seen.add(file)
    for (const [, specifier] of readRepoFile(file).matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
      const next = resolve(file, specifier)
      if (next) queue.push(next)
    }
  }
  return [...seen].sort()
}

const isVerdict = (text: string, ownRules = false) => VERDICT.test(text) || (!ownRules && words(text).length <= LABEL_WORDS && LABEL.test(text))

/** One lower-case word in a literal is a key in the code, not copy. */
const verdictsIn = (file: string) => scanCopy(file).strings
  .filter(({ text, kind }) => !(kind === 'literal' && /^[a-z_-]+$/.test(text)) && isVerdict(text, OWN_RULES.test(file)))

test('no page or route of the site gives a buy or sell verdict in its own words', () => {
  const files = shown()
  for (const page of ['components/stocks/StockOverviewClient.tsx', 'components/marketing/DockingSearch.tsx', 'lib/faq-content.ts', 'lib/state-copy.ts', 'app/api/tickers/index/route.ts']) {
    assert.ok(files.includes(page), `${page} is read`)
  }
  const found = files.flatMap((file) => verdictsIn(file).map(({ line, text }) => ({ file, line, text })))
  const excused = (entry: { file: string; text: string }) => EXCEPTIONS.some(({ file, text }) => file === entry.file && text.test(entry.text))
  assert.deepEqual(
    found.filter((entry) => !excused(entry)).map(({ file, line, text }) => `${file}:${line} ${text.slice(0, 100)}`), [],
    'show the value, its period and its scale instead',
  )
  for (const { file, text } of EXCEPTIONS) assert.ok(found.some((entry) => entry.file === file && text.test(entry.text)), `${file} no longer needs its exception`)
})

test('the verdict patterns catch the words they are for', () => {
  for (const text of [
    'Strong buy', 'Strong sell', 'Buy signals', 'Oversold', 'Bullish trend', 'Strong businesses, fair prices', 'Looks undervalued', 'Stocks to buy',
    'Trend is up', 'The trend looks down', 'In a downtrend', 'Points down', 'Buy', 'Neutral', '12 buy · 3 sell', 'Buy: 12 of 27', 'buy ·',
  ]) assert.ok(isVerdict(text), text)
  for (const text of ['It is not an instruction to buy or sell.', 'RSI (14 days)', 'signal-bg-bullish', 'Shares sold', 'What the company buys, what it makes and who pays for it']) assert.ok(!isVerdict(text), text)
  assert.ok(!isVerdict('Sell below', true) && isVerdict('Strong sell', true), 'a rule of the reader is not a verdict of the site')
})
