import assert from 'node:assert/strict'
import test from 'node:test'
import type * as TypeScript from 'typescript'
import { readRepoFile, ts, visibleStrings, walk } from './copy-scan'

const TICKER_SURFACES = [
  ...walk('components/stocks', /\.tsx$/),
  ...walk('app/(app)/stocks/[ticker]', /\.tsx$/),
  ...walk('components/instruments/pages', /company(-(overview|fundamentals|financials|valuation|rankings|events|relationships|business|ownership|ai-research|methodology))?\.tsx$/),
  'components/instruments/CompanyBand.tsx',
  // Shared components the ticker tabs render.
  'components/atlas/CompanyAtlasPlace.tsx',
  'components/atlas/RelationshipOrbit.tsx',
  'components/charts/TemporalLineChart.tsx',
  'components/charts/price/PriceChart.tsx',
  'components/charts/price/usePriceHistory.ts',
  'components/ui/BeingBuilt.tsx',
]

// Internal language the ticker page must never show (Spec: "Página de ticker —
// leitura em camadas V1", Being built rule and acceptance criteria).
const FORBIDDEN = /\b(canonical|contract|payload|finance-backend|endpoints?|dataset)\b|Pending integration|Integration pending|Data pending|\bENG-\d+|\bREQ-\d+/i

test('no visible text on the ticker page uses internal language', () => {
  const offenders = TICKER_SURFACES.flatMap((file) =>
    visibleStrings(file)
      .filter(({ text }) => FORBIDDEN.test(text))
      .map(({ text, line }) => `${file}:${line} "${text.slice(0, 80)}"`),
  )
  assert.deepEqual(offenders, [])
})

test('the scan covers every ticker tab and the shared research primitives', () => {
  for (const file of [
    'components/stocks/StockOverviewClient.tsx',
    'components/stocks/StockOwnershipResearch.tsx',
    'components/stocks/StockBusinessResearch.tsx',
    'components/stocks/StockMethodologyResearch.tsx',
    'components/ui/BeingBuilt.tsx',
    'components/stocks/research/ResearchChapter.tsx',
    'components/stocks/research/ChartFrame.tsx',
    'components/instruments/pages/company-overview.tsx',
    'components/instruments/pages/company-relationships.tsx',
    'components/atlas/CompanyAtlasPlace.tsx',
    'components/atlas/RelationshipOrbit.tsx',
  ]) assert.ok(TICKER_SURFACES.includes(file), `${file} is not scanned`)
  // The scanner itself must see the words it is meant to forbid.
  assert.ok(FORBIDDEN.test('Pending integration') && FORBIDDEN.test('the canonical summary'))
  assert.ok(FORBIDDEN.test('The relationship endpoint did not return') && FORBIDDEN.test('(ENG-152)'))
  assert.ok(!FORBIDDEN.test('Being built'))
})

/** Visible strings, leaving out a literal compared with `===` / `!==` (an internal sentinel, never shown). */
function shownStrings(relativePath: string): Array<{ text: string; line: number }> {
  const source = ts.createSourceFile(relativePath, readRepoFile(relativePath), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const compared = new Set<number>()
  const visit = (node: TypeScript.Node) => {
    if (ts.isBinaryExpression(node) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(node.operatorToken.kind)) {
      for (const side of [node.left, node.right]) if (ts.isStringLiteral(side)) compared.add(source.getLineAndCharacterOfPosition(side.getStart()).line + 1)
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return visibleStrings(relativePath).filter(({ text, line }) => !(compared.has(line) && /^[—–-]$/.test(text)))
}

test('no ticker tab shows a dash in place of a value (Spec PRD-78, Being built rule)', () => {
  const offenders = TICKER_SURFACES.flatMap((file) =>
    shownStrings(file)
      .filter(({ text }) => /^[—–]$/.test(text))
      .map(({ line }) => `${file}:${line}`),
  )
  assert.deepEqual(offenders, [])
})

test('a block waiting for data shows the badge and a sentence, never a value', () => {
  // The block lives in components/ui (shared with the Model Lab); the ticker pages keep their import path.
  assert.match(readRepoFile('components/stocks/research/BeingBuilt.tsx'), /export \{ default, BeingBuiltBadge[^}]*\} from '@\/components\/ui\/BeingBuilt'/)
  const beingBuilt = readRepoFile('components/ui/BeingBuilt.tsx')
  assert.match(beingBuilt, />Being built</)
  assert.match(beingBuilt, /data-being-built\b/)
  assert.doesNotMatch(beingBuilt, /value\s*[?:]/, 'BeingBuilt takes no value to show')
  for (const file of [
    'components/stocks/StockOverviewClient.tsx',
    'components/stocks/StockFundamentalsResearch.tsx',
    'components/stocks/StockValuationResearch.tsx',
    'components/stocks/StockOwnershipResearch.tsx',
    'components/stocks/StockBusinessResearch.tsx',
    'components/stocks/StockEventsResearch.tsx',
    'components/stocks/StockAiResearch.tsx',
    'components/instruments/pages/company-relationships.tsx',
  ]) {
    assert.match(readRepoFile(file), /from '@\/components\/stocks\/research\/BeingBuilt'/, `${file} uses the shared Being built block`)
  }
})

test('research primitives respond to their own width and use only the semantic palette', () => {
  const chapter = readRepoFile('components/stocks/research/ResearchChapter.module.css')
  const chart = readRepoFile('components/stocks/research/ChartFrame.module.css')
  const being = readRepoFile('components/ui/BeingBuilt.module.css')
  assert.match(chapter, /container:\s*research-chapter\s*\/\s*inline-size/)
  assert.match(chapter, /@container research-chapter \(width >= 56rem\)/)
  assert.match(chapter, /position:\s*sticky/)
  assert.match(chart, /container:\s*research-chart\s*\/\s*inline-size/)
  assert.match(chart, /@container research-chart \(width >= 32\.5rem\)/)
  assert.match(chart, /vector-effect:\s*non-scaling-stroke/)
  assert.match(chart, /pointer-events:\s*none/)
  for (const css of [chapter, chart, being]) {
    assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b/i, 'literal colours belong in app/globals.css')
    assert.doesNotMatch(css, /@media \((min|max)-width/, 'layout follows the component width, not the device')
  }
  // Chart labels are page text over the drawing, never SVG text.
  assert.doesNotMatch(readRepoFile('components/stocks/research/ChartFrame.tsx'), /<text\b/)
})
