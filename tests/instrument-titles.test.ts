import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import ts from 'typescript'
import { BEING_BUILT, blocksOf, isChapter, named } from '../lib/instruments/being-built'
import { FALLS_TITLE } from '../lib/instruments/times'
import { INSTRUMENT_KINDS } from '../lib/instruments/kinds'

/**
 * FV-102: a title is the plain name of the thing drawn, never a question or a story. This reads
 * the titles of the instrument pages in their source: headings, labels of controls and series,
 * column heads and the names a screen reader says. Text built from data is read with `…` in place of its values.
 */

// Compiled into .test-build/tests, so the sources are two levels up.
const ROOT = join(__dirname, '..', '..')
const PLACES = ['components/instruments', 'components/charts', 'lib/instruments', 'lib/qa/instruments', 'app/(app)/qa/instruments', ...Object.values(INSTRUMENT_KINDS).filter(({ basePath }) => basePath !== '/stocks').map(({ basePath }) => `app/(app)${basePath}`)]

/** Props and fields that hold a title: `title`, `label`, `ariaLabel`, `rowName`, `short`, … */
const HOLDS_TITLE = /^(title|label|name|short|heading|caption|aria-label|\w+(Title|Label|Name|Heading|Caption))$/
const HEADS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'th', 'dt', 'caption', 'legend', 'label', 'summary'])

const QUESTION = /^(what|who|whose|whom|why|how|when|where|which|is|are|was|were|do|does|did|can|could|will|has|have|if)(['’]\w+)?\b/i
const PRONOUN = /\b(it|its|itself|they|them|their|here|you|your|my|we|our)\b/i
const STORY = /^any\b|\bbecame\b|, then\b/i

/** Why a title breaks the rule, or null. */
function fault(title: string): string | null {
  if (title.includes('?')) return 'a question'
  if (QUESTION.test(title)) return 'a question without its mark'
  if (PRONOUN.test(title)) return 'a pronoun in place of a name'
  return STORY.test(title) ? 'a story' : null
}

type Title = { where: string; text: string; heading: boolean }

const filesIn = (folder: string): string[] => readdirSync(join(ROOT, folder), { withFileTypes: true })
  .flatMap((entry) => (entry.isDirectory() ? filesIn(`${folder}/${entry.name}`) : /\.tsx?$/.test(entry.name) ? [`${folder}/${entry.name}`] : []))

/** The texts an expression can give: both sides of a choice, never what the choice asks. */
function textsOf(node: ts.Expression): string[] {
  if (ts.isStringLiteralLike(node)) return [node.text]
  if (ts.isTemplateExpression(node)) return [node.head.text + node.templateSpans.map((span) => `…${span.literal.text}`).join('')]
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node)) return textsOf(node.expression)
  if (ts.isConditionalExpression(node)) return [...textsOf(node.whenTrue), ...textsOf(node.whenFalse)]
  if (ts.isBinaryExpression(node) && [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)) return [...textsOf(node.left), ...textsOf(node.right)]
  return []
}

function titlesIn(file: string, code: string): Title[] {
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const found: Title[] = []
  const add = (node: ts.Node, texts: readonly string[], heading = false) => {
    const where = `${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`
    for (const text of texts) if (text.trim()) found.push({ where, text: text.trim(), heading })
  }
  const visit = (node: ts.Node): void => {
    if (ts.isJsxAttribute(node) && node.initializer) {
      const name = node.name.getText(), value = ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer
      const tag = node.parent.parent.tagName.getText()
      const heading = (name === 'title' && /^(InstrumentPanel|SwitchPanel|ChapterCard)$/.test(tag)) || (name === 'label' && tag === 'ResearchChapter')
      if (HOLDS_TITLE.test(name) && value && ts.isExpression(value)) add(node, textsOf(value), heading)
    } else if (ts.isPropertyAssignment(node) && HOLDS_TITLE.test(node.name.getText().replace(/['"]/g, ''))) {
      add(node, textsOf(node.initializer))
    } else if (ts.isBindingElement(node) && node.initializer && HOLDS_TITLE.test(node.name.getText())) {
      add(node, textsOf(node.initializer))
    } else if (ts.isJsxElement(node) && HEADS.has(node.openingElement.tagName.getText())) {
      add(node, [node.children.map((child) => (ts.isJsxText(child) ? child.text : ts.isJsxExpression(child) && child.expression ? textsOf(child.expression)[0] ?? '…' : '')).join('').replace(/\s+/g, ' ')])
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

test('the rule knows a question and a story from a name (FV-102)', () => {
  for (const title of ['Is that a lot', 'What $100 became', 'Who owns them', 'If yields rise', 'What’s inside', 'Any two measures', 'Its deepest falls', 'Foreign companies here', 'Your return', 'Members, then and now', 'Were past paths right?']) assert.ok(fault(title), title)
  for (const title of ['Holdings', 'Yield curve', 'Purchasing power', 'Italy', 'Island', 'Growth of …', 'Canada', 'Dollar', 'Expected rate path', 'Iron ore']) assert.equal(fault(title), null, title)
  const read = titlesIn('x.tsx', "const a = <InstrumentPanel title={why === 'what' ? 'Where money goes' : `What ${b} became`}><h3>Who pays {name}</h3></InstrumentPanel>; const b = { label: 'Its index' }")
  assert.deepEqual(read.map((title) => title.text), ['Where money goes', 'What … became', 'Who pays …', 'Its index'])
})

/** The pages of `being-built.ts` are data, whose headings no element names: every chapter and block of every tab. */
const BUILT = Object.entries(BEING_BUILT).flatMap(([kind, tabs]) => Object.entries(tabs).flatMap(([key, tab]): Title[] => {
  const chapters = [...(isChapter(tab.lead) ? [tab.lead] : []), ...tab.chapters.flat()].flatMap(({ title }) => (title ? [title] : []))
  return [...new Set([...chapters, ...blocksOf(tab).map(({ title }) => title)])].map((title) => ({ where: `being-built.ts, ${kind}/${key}`, text: named(title, '…'), heading: true }))
}))
const TITLES = [...PLACES.flatMap(filesIn).flatMap((file) => titlesIn(file, readFileSync(join(ROOT, file), 'utf8'))), ...BUILT]

test('every title of the instrument pages is a plain name (FV-102)', () => {
  assert.ok(TITLES.length > 1000, `only ${TITLES.length} titles read`)
  assert.deepEqual(TITLES.flatMap(({ where, text }) => (fault(text) ? [`${where} "${text}" is ${fault(text)}`] : [])), [])
})

/** Its five words are the founder's. */
test('a heading has at most four words, values aside', () => {
  const headings = TITLES.filter((title) => title.heading)
  assert.ok(headings.length > 100, `only ${headings.length} headings read`)
  const words = (text: string) => text.split(/\s+/).filter((word) => !/^…/.test(word)).length
  assert.deepEqual(headings.filter(({ text }) => words(text) > 4 && text !== FALLS_TITLE).map(({ where, text }) => `${where} "${text}"`), [])
})

test('every tab of every kind is a plain name', () => {
  for (const kind of Object.values(INSTRUMENT_KINDS)) for (const { label } of kind.tabs) assert.equal(fault(label), null, `${kind.label}: ${label}`)
})
