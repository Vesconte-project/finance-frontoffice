import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import ts from 'typescript'

/*
 * One file reads a currency label: lib/currency.ts. Everywhere else a label is passed on as it came.
 * This reads the site's own code for the three ways of breaking that: a label put in capitals, a
 * missing one filled in, and a minor unit by name.
 *
 * A label is what "currency" or "money" names, and every variable or parameter that is given one, also
 * in a function of another file. Not seen here: a label out of a field, a component's property, a list
 * or a function whose name says neither; a default that is not a code written in that place, as one after
 * an `if` that returned the label; a condition made of two; a minor unit spelled with a class of letters
 * (GB[pX]); the letters of a label changed in another way than to capitals; an amount divided by 100; and
 * one label in the place of another, which tests/listing-currency.test.mjs reads on the pages.
 */

const READER = 'lib/currency.ts'
/** Not the label of an amount: the money the reader asked for, and the currency every rate of the backend's table goes through. */
const NOT_LABELS = [
  "lib/display-currency.ts fills a missing label: displayCurrencyCode(record.pivot) ?? 'USD'",
  "lib/instruments/country-companies-reader.ts fills a missing label: currency ?? 'USD'",
]
const MINOR_UNITS = new Set(['GBp', 'GBX', 'GBx', 'ZAc', 'ZAC', 'ILA', 'ILa', 'KWF'])

const isCode = (node) => ts.isStringLiteralLike(node) && (/^[A-Z]{3}$/.test(node.text) || MINOR_UNITS.has(node.text))
const namesCurrency = (node) => /currency|money/i.test(node.getText())
const joins = (node, ...operators) => ts.isBinaryExpression(node) && operators.includes(node.operatorToken.kind)
const isFill = (node) => joins(node, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionEqualsToken, ts.SyntaxKind.BarBarEqualsToken)
const isNothing = (node) => node.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(node) && node.text === 'undefined') || (ts.isStringLiteralLike(node) && !node.text)
const isWrapper = (node) => ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node) || ts.isAwaitExpression(node)

/** What a condition asks for, and whether it holds when that is there: `x`, `!x`, `x == null`, `x !== ''`, `typeof x === 'string'`. */
function asked(node) {
  if (ts.isParenthesizedExpression(node)) return asked(node.expression)
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
    const [value, there] = asked(node.operand)
    return [value, !there]
  }
  const equal = joins(node, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.EqualsEqualsEqualsToken)
  if ((equal || joins(node, ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken)) && isNothing(node.right)) return [node.left, !equal]
  if (equal && ts.isTypeOfExpression(node.left)) return [node.left.expression, true]
  return [node, true]
}

/** What a branch answers with, or gives a name. */
function givenBy(node) {
  if (!node) return []
  if (ts.isBlock(node)) return node.statements.flatMap(givenBy)
  if (ts.isReturnStatement(node)) return node.expression ? [node.expression] : []
  if (ts.isExpressionStatement(node) && joins(node.expression, ts.SyntaxKind.EqualsToken)) return [node.expression.right]
  return ts.isStatement(node) ? [] : [node]
}

/** The files as one program, by the names they import from each other. Nothing outside them is read. */
function programOf(sources) {
  const files = new Map(Object.entries(sources).map(([file, source]) => [path.resolve(file), ts.createSourceFile(path.resolve(file), source, ts.ScriptTarget.ES2022)]))
  const fileOf = (name, from) => {
    if (!/^(@|\.+)\//.test(name)) return undefined
    const base = name.startsWith('@/') ? path.resolve(name.slice(2)) : path.resolve(path.dirname(from), name)
    return [`${base}.ts`, `${base}.tsx`].find((file) => files.has(file))
  }
  const checker = ts.createProgram([...files.keys()], { noLib: true, types: [], jsx: ts.JsxEmit.Preserve }, {
    ...ts.createCompilerHost({}), getSourceFile: (name) => files.get(name), fileExists: (name) => files.has(name), readFile: () => undefined,
    resolveModuleNames: (names, from) => names.map((name) => fileOf(name, from)).map((resolvedFileName) => resolvedFileName && { resolvedFileName }),
  }).getTypeChecker()
  return { files: [...files.values()], checker }
}

/** What the files do to a currency label that only the reader may do, a line for each. */
function broken(sources) {
  const { files, checker } = programOf(sources)
  const declared = (name) => {
    const symbol = checker.getSymbolAtLocation(name)
    return symbol && symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
  }
  /** The variables and parameters that are given a label. */
  const given = new Set()
  const isLabel = (node) => {
    if (ts.isIdentifier(node)) return namesCurrency(node) || given.has(declared(node))
    if (ts.isPropertyAccessExpression(node)) return namesCurrency(node.name)
    if (ts.isElementAccessExpression(node)) return namesCurrency(node.argumentExpression)
    // A method of a label (`trim`) and a function that is given one (`String`) answer with it. The first letter alone starts a sentence.
    if (ts.isCallExpression(node)) return node.arguments.some(isLabel)
      || (ts.isPropertyAccessExpression(node.expression) && !/^(at|charAt|slice|substring)$/.test(node.expression.name.text) && isLabel(node.expression.expression))
    if (isFill(node)) return isLabel(node.left) || isLabel(node.right)
    if (ts.isConditionalExpression(node)) return isLabel(node.whenTrue) || isLabel(node.whenFalse)
    return isWrapper(node) && isLabel(node.expression)
  }
  const parametersOf = (node) => {
    if (isWrapper(node)) return parametersOf(node.expression)
    if (!ts.isIdentifier(node)) return node.parameters
    const made = declared(node)?.valueDeclaration
    return made && ts.isVariableDeclaration(made) ? made.initializer?.parameters : made?.parameters
  }

  const gifts = [], sins = []
  const visit = (node) => {
    if (ts.isVariableDeclaration(node) && node.initializer) gifts.push([node.name, node.initializer])
    if (ts.isBindingElement(node) && node.propertyName) gifts.push([node.name, node.propertyName])
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) gifts.push([node.left, node.right])
    if (ts.isCallExpression(node) && node.arguments.length > 0) parametersOf(node.expression)?.forEach(({ name }, index) => node.arguments[index] && gifts.push([name, node.arguments[index]]))
    if ((ts.isStringLiteralLike(node) || ts.isIdentifier(node)) && MINOR_UNITS.has(node.text)) sins.push(['holds the minor unit', node])
    if (ts.isPropertyAccessExpression(node) && /^to(Locale)?UpperCase$/.test(node.name.text)) sins.push(['upper-cases', node.expression, node.expression])
    if (isFill(node) && isCode(node.right)) sins.push(['fills a missing label:', node, node.left])
    if (ts.isConditionalExpression(node) || ts.isIfStatement(node)) {
      const [value, there] = asked(node.condition ?? node.expression)
      const without = there ? node.whenFalse ?? node.elseStatement : node.whenTrue ?? node.thenStatement
      if (!ts.isBinaryExpression(value) && givenBy(without).some(isCode)) sins.push(['fills a missing label:', node, value])
    }
    if (ts.isRegularExpressionLiteral(node) && [...MINOR_UNITS].some((unit) => new RegExp(`\\b${unit}\\b`).test(node.text.replaceAll('\\b', ' ')))) sins.push(['holds the minor unit', node])
    if ((ts.isParameter(node) || ts.isBindingElement(node)) && node.initializer && isCode(node.initializer)) sins.push(['fills a missing label:', node, node.name])
    ts.forEachChild(node, visit)
  }
  files.forEach(visit)
  // A label goes from name to name: until no other one is given it.
  for (let before = -1; before !== given.size;) {
    before = given.size
    for (const [name, value] of gifts) if (ts.isIdentifier(name) && isLabel(value)) given.add(declared(name))
  }
  return sins.filter(([, , label]) => !label || namesCurrency(label) || isLabel(label))
    .map(([what, node]) => `${path.relative('', node.getSourceFile().fileName)} ${what} ${node.getText()}`)
    .filter((line) => !line.startsWith(`${READER} `))
}

test('only lib/currency.ts reads a currency label: no other upper-casing, default or list of minor units', () => {
  const files = ['app', 'components', 'hooks', 'lib'].flatMap((folder) =>
    readdirSync(folder, { recursive: true }).map((name) => `${folder}/${name}`).filter((name) => /\.tsx?$/.test(name)))
  assert.ok(files.length > 500 && files.includes(READER), 'the whole site is read')
  assert.deepEqual(broken(Object.fromEntries(files.map((file) => [file, readFileSync(file, 'utf8')]))).sort(), NOT_LABELS)
})

test('the rule sees each way of breaking it, also under another name', () => {
  for (const [source, count] of [
    ["const code = row.currency.trim().toUpperCase()", 1],
    ["const code = row.currency?.toUpperCase() ?? 'USD'", 2],
    ["const code = asset?.currency || 'USD'", 1],
    ["function Price({ currency = 'USD' }: { currency?: string }) { return currency }", 1],
    ["const code = summary.currency ? summary.currency : 'USD'", 1],
    ["const code = row.currency == null ? 'USD' : row.currency", 1],
    ["const code = !row.currency ? 'USD' : row.currency", 1],
    ["const code = typeof row.currency === 'string' ? row.currency : 'USD'", 1],
    ["const code = row.currency !== '' ? row.currency : 'USD'", 1],
    ["let currency = null\ncurrency ??= 'USD'", 1],
    ["if (!currency) currency = 'USD'", 1],
    ["function codeOf(row) { if (!row.currency) { return 'USD' } return row.currency }", 1],
    ["const pence = label === 'GBp' || label === 'GBX'", 2],
    ["const divisor = /^(GBX|ZAC|ILA)$/.test(row.currency) ? 100 : 1", 1],
    ["const codes = /\\b(?:USD|GBP|GBp)\\b/g", 1],
    ["const units = { ZAc: 100, 'KWF': 1000 }", 2],
    // Through a variable, a field taken by another name, and a parameter.
    ["const label = text(row.currency)\nconst code = label?.toUpperCase()", 1],
    ["const raw = row.currency, label = raw.trim(), code = label || 'USD'", 1],
    ["let label = null\nif (row) label = row.currency\nconst code = label ? label : 'USD'", 1],
    ["const { currency: code } = row\nconst shown = code.toUpperCase()", 1],
    ["function clean(label) { return label.trim().toUpperCase() }\nclean(row.currency)", 1],
    ["const clean = (label) => label?.toUpperCase() ?? null\nclean(text(item.currency))", 1],
    ["const code = ((label) => label?.toUpperCase() ?? null)(text(item.currency))", 1],
    ["const code = currencyUnit(row.currency)?.currency ?? row.currency", 0],
    ["const ticker = symbol.toUpperCase()", 0],
    ["const state = displayCurrency ? 'on' : 'off'", 0],
    ["const name = row.name ? row.name : 'ABC'\nif (!row.currency) return null", 0],
    ["const codes = /\\b(?:USD|GBP|ILS)\\b/g", 0],
    ["const other = listing.currency === 'USD' ? 'EUR' : 'USD'", 0],
    ["const label = row.name\nconst code = label.toUpperCase()\nfunction other() { const label = row.currency; return label }", 0],
    ["const said = nameOf(row.currency)\nconst opening = said.charAt(0).toUpperCase() + said.slice(1)", 0],
  ]) assert.equal(broken({ 'x.tsx': source }).length, count, source)
  // And in a function of another file.
  const clean = 'export function clean(label) { return label.toUpperCase() }'
  assert.deepEqual(broken({ 'lib/clean.ts': clean, 'lib/row.ts': "import { clean } from './clean'\nexport const code = clean(row.currency)" }), ['lib/clean.ts upper-cases label'])
  assert.deepEqual(broken({ 'lib/clean.ts': clean, 'lib/row.ts': "import { clean } from '@/lib/clean'\nexport const code = clean(row.symbol)" }), [])
})
