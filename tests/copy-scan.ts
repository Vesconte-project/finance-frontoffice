import fs from 'node:fs'
import path from 'node:path'
import type * as TypeScript from 'typescript'

/*
 * Reads the words a reader can see out of the source, with the TypeScript AST.
 * Shared by the ticker copy test and the site-wide copy lint.
 */

// Tests compile to a temporary directory, so the compiler is loaded from the
// repository explicitly.
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const ts = require(path.join(process.cwd(), 'node_modules', 'typescript')) as typeof TypeScript

export function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8')
}

export function walk(relativeDir: string, pattern: RegExp): string[] {
  const directory = path.join(process.cwd(), relativeDir)
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const relativePath = path.join(relativeDir, entry.name)
    if (entry.isDirectory()) return walk(relativePath, pattern)
    return pattern.test(entry.name) ? [relativePath] : []
  })
}

function parse(relativePath: string): TypeScript.SourceFile {
  return ts.createSourceFile(relativePath, readRepoFile(relativePath), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
}

function lineOf(source: TypeScript.SourceFile, node: TypeScript.Node): number {
  return source.getLineAndCharacterOfPosition(node.getStart()).line + 1
}

function isStringNode(node: TypeScript.Node): node is TypeScript.StringLiteral | TypeScript.NoSubstitutionTemplateLiteral | TypeScript.TemplateHead | TypeScript.TemplateMiddle | TypeScript.TemplateTail {
  return ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)
}

/**
 * Text a reader can see: JSX text and string literals, minus module specifiers
 * and the arguments of server-side logging calls.
 */
export function visibleStrings(relativePath: string): Array<{ text: string; line: number }> {
  const source = parse(relativePath)
  const found: Array<{ text: string; line: number }> = []
  const isLogCall = (node: TypeScript.Node): boolean => {
    for (let parent = node.parent; parent; parent = parent.parent) {
      if (ts.isCallExpression(parent)) {
        const callee = parent.expression.getText(source)
        if (/^console\.|logStockPageEvent|logEvent|logger\./.test(callee)) return true
      }
    }
    return false
  }
  const visit = (node: TypeScript.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isImportTypeNode(node) || ts.isLiteralTypeNode(node)) return
    if (ts.isJsxText(node) || isStringNode(node)) {
      const text = node.text.trim()
      if (text && !isLogCall(node)) found.push({ text, line: lineOf(source, node) })
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

/** Attributes that never reach the reader as words. */
const SILENT_ATTRIBUTES = /^(className|class|href|src|srcSet|key|id|type|rel|target|style|variant|size|role|name|htmlFor|viewBox|d|fill|stroke\w*|transform|as|prefetch|method|action|sizes|loading|decoding|mode|align|side|tone|status|surface|headingLevel|analyticsId|eventName|control|icon|ref|lang|dir|inputMode|autoComplete|pattern|accept|form|tabIndex|preserveAspectRatio|x\d?|y\d?|r|cx|cy|width|height|points|offset|stopColor|gradientUnits|clipPath|mask|filter|profile|labelledBy|describedBy|titleId|descriptionId|edge|kind|layout|position|scroll|strategy|track|unit|format|period|range|value|defaultValue|initial|animate|exit|whileHover|whileTap|transition|variants|sizeClass|surfaceClass|aria-hidden|aria-live|aria-controls|aria-labelledby|aria-describedby|aria-current|aria-haspopup|aria-expanded|aria-pressed|aria-busy|aria-modal|aria-orientation|aria-sort|data-[\w-]+)$/

/** Calls whose string arguments are code, not copy. */
const SILENT_CALLS = /(^|\.)(cn|clsx|twMerge|buttonClass|trackEvent|trackState|fetch|redirect|notFound|push|replace|get|getAll|has|set|append|delete|includes|startsWith|endsWith|split|join|match|test|matchMedia|getPropertyValue|setProperty|querySelector|querySelectorAll|closest|getElementById|addEventListener|removeEventListener|dispatchEvent|createElement|setAttribute|getAttribute|removeAttribute|toLocaleString|toLocaleDateString|toLocaleTimeString|Intl\.\w+|NumberFormat|DateTimeFormat|encodeURIComponent|decodeURIComponent|URL|URLSearchParams|RegExp|require|import|useState|useRef|useMemo|useCallback|createContext|cookies|headers|localStorage\.\w+|sessionStorage\.\w+|emulateMedia|padStart|padEnd|replaceAll|indexOf|lastIndexOf|toFixed|parse|stringify|Symbol|assert\w*|describe|test|it|expect|cache|unstable_cache|revalidateTag|revalidatePath|logStockPageEvent|logEvent|signal|abort|setTimeout|mark|measure)$/

export type CopyString = {
  text: string
  line: number
  /** `jsx` for JSX text, `literal` for string literals and template parts. */
  kind: 'jsx' | 'literal'
  /** The JSX attribute or object property that holds the string, when there is one. */
  holder?: string
}

export type ElementText = { tag: string; text: string; line: number }

export type FileCopy = {
  file: string
  strings: CopyString[]
  /** Static text of `<h1>` elements and `PageHeader` titles. */
  pageTitles: ElementText[]
  /** `PageHeader subtitle` and similar ledes under a page title. */
  ledes: ElementText[]
  /** Static text of buttons and button-styled links. */
  buttons: ElementText[]
  imports: string[]
  /** Capitalised functions and constants the file declares (component candidates). */
  components: Array<{ name: string; line: number }>
  /** Each `<PromptPanel>` the file renders. */
  promptPanels: number[]
}

function jsxTagName(node: TypeScript.JsxOpeningLikeElement): string {
  return node.tagName.getText()
}

function staticText(children: readonly TypeScript.JsxChild[]): string {
  return children
    .map((child) => {
      if (ts.isJsxText(child)) return child.text
      if (ts.isJsxExpression(child) && child.expression && (ts.isStringLiteral(child.expression) || ts.isNoSubstitutionTemplateLiteral(child.expression))) return child.expression.text
      if (ts.isJsxElement(child)) return staticText(child.children)
      return ' '
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
}

function attributeString(node: TypeScript.JsxOpeningLikeElement, name: string): { text: string; line: number } | null {
  for (const property of node.attributes.properties) {
    if (!ts.isJsxAttribute(property) || property.name.getText() !== name || !property.initializer) continue
    const initializer = property.initializer
    if (ts.isStringLiteral(initializer)) return { text: initializer.text, line: 0 }
    if (ts.isJsxExpression(initializer) && initializer.expression) {
      const expression = initializer.expression
      if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) return { text: expression.text, line: 0 }
      if (ts.isTemplateExpression(expression)) return { text: expression.getText().slice(1, -1).replace(/\$\{[^}]*\}/g, 'X'), line: 0 }
    }
  }
  return null
}

function hasAttribute(node: TypeScript.JsxOpeningLikeElement, name: string): boolean {
  return node.attributes.properties.some((property) => ts.isJsxAttribute(property) && property.name.getText() === name)
}

const BUTTON_TAGS = new Set(['button', 'Button', 'RetryButton'])

/** Everything the copy lint needs from one file. */
export function scanCopy(relativePath: string): FileCopy {
  const source = parse(relativePath)
  const result: FileCopy = { file: relativePath, strings: [], pageTitles: [], ledes: [], buttons: [], imports: [], components: [], promptPanels: [] }

  const silent = (node: TypeScript.Node): boolean => {
    for (let parent = node.parent, child: TypeScript.Node = node; parent; child = parent, parent = parent.parent) {
      if (ts.isJsxAttribute(parent)) return SILENT_ATTRIBUTES.test(parent.name.getText())
      if (ts.isCallExpression(parent) && parent.arguments.includes(child as TypeScript.Expression)) {
        const callee = parent.expression.getText(source)
        if (SILENT_CALLS.test(callee) || /^console\./.test(callee)) return true
      }
      if (ts.isNewExpression(parent) && /Error$|^URL|^RegExp|^Intl/.test(parent.expression.getText(source))) return true
      if (ts.isThrowStatement(parent)) return true
      if (ts.isCaseClause(parent) && parent.expression === child) return true
      if (ts.isBinaryExpression(parent) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken].includes(parent.operatorToken.kind)) return true
      if (ts.isElementAccessExpression(parent) && parent.argumentExpression === child) return true
      if (ts.isPropertyAssignment(parent) && parent.name === child) return true
      if (ts.isTypeNode(parent)) return true
      if (ts.isJsxElement(parent) || ts.isJsxSelfClosingElement(parent) || ts.isJsxFragment(parent)) return false
      if (ts.isBlock(parent) || ts.isSourceFile(parent)) return false
    }
    return false
  }

  const holderOf = (node: TypeScript.Node): string | undefined => {
    for (let parent = node.parent; parent; parent = parent.parent) {
      if (ts.isJsxAttribute(parent)) return parent.name.getText()
      if (ts.isPropertyAssignment(parent)) return parent.name.getText()
      if (ts.isJsxElement(parent) || ts.isBlock(parent) || ts.isSourceFile(parent)) return undefined
    }
    return undefined
  }

  const visit = (node: TypeScript.Node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      result.imports.push(node.moduleSpecifier.text)
      return
    }
    if (ts.isExportDeclaration(node) || ts.isImportTypeNode(node) || ts.isLiteralTypeNode(node)) return

    if (ts.isFunctionDeclaration(node) && node.name && /^[A-Z]/.test(node.name.text)) {
      result.components.push({ name: node.name.text, line: lineOf(source, node) })
    }
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && /^[A-Z][a-z]/.test(node.name.text) && node.initializer && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))) {
      result.components.push({ name: node.name.text, line: lineOf(source, node) })
    }

    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = ts.isJsxElement(node) ? node.openingElement : node
      const tag = jsxTagName(opening)
      const line = lineOf(source, node)
      if (tag === 'PromptPanel') result.promptPanels.push(line)
      if (tag === 'PageHeader') {
        const title = attributeString(opening, 'title')
        if (title) result.pageTitles.push({ tag, text: title.text, line })
        const subtitle = attributeString(opening, 'subtitle')
        if (subtitle || hasAttribute(opening, 'subtitle')) result.ledes.push({ tag, text: subtitle?.text ?? '', line })
      }
      if (ts.isJsxElement(node)) {
        const text = staticText(node.children)
        if (tag === 'h1' && text) result.pageTitles.push({ tag, text, line })
        const buttonStyled = (tag === 'Link' || tag === 'a') && /buttonClass\(/.test(opening.getText(source))
        if ((BUTTON_TAGS.has(tag) || buttonStyled) && text && !hasAttribute(opening, 'aria-hidden')) result.buttons.push({ tag, text, line })
      }
    }

    if (ts.isJsxText(node) || isStringNode(node)) {
      const text = node.text.replace(/\s+/g, ' ').trim()
      if (text && !silent(node)) result.strings.push({ text, line: lineOf(source, node), kind: ts.isJsxText(node) ? 'jsx' : 'literal', holder: holderOf(node) })
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return result
}

/**
 * The words of a file as a reader meets them, for a rule about a few words in a row: what a tag, a
 * template, a `+`, a condition, the fields of one object or the attributes of one element cut is put
 * together again. Words that are shown only sometimes are read as if they always were.
 */
export function phrases(relativePath: string): Array<{ text: string; line: number }> {
  const source = parse(relativePath)
  const found: Array<{ text: string; line: number }> = []
  /** The words of one expression, or null when it is not text written in place. */
  const written = (node: TypeScript.Node): string | null => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text
    if (ts.isTemplateExpression(node)) return node.head.text + node.templateSpans.map((span) => (written(span.expression) ?? 'X') + span.literal.text).join('')
    if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node)) return written(node.expression)
    if (ts.isJsxExpression(node)) return node.expression ? written(node.expression) ?? 'X' : ''
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      const [left, right] = [written(node.left), written(node.right)]
      return left === null && right === null ? null : (left ?? 'X') + (right ?? 'X')
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) return written(node.right)
    if (ts.isConditionalExpression(node)) {
      const either = [written(node.whenTrue), written(node.whenFalse)].filter((text) => text !== null)
      return either.length === 0 ? null : either.join(' ')
    }
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) return ` ${line(node.children)} `
    return ts.isJsxSelfClosingElement(node) ? ' ' : null
  }
  const line = (children: readonly TypeScript.JsxChild[]): string => children.map((child) => ts.isJsxText(child) ? child.text : written(child)).join('')
  const visit = (node: TypeScript.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isTypeNode(node)) return
    const text = ts.isObjectLiteralExpression(node) ? node.properties.flatMap((property) => ts.isPropertyAssignment(property) ? written(property.initializer) ?? [] : []).join(' ')
      : ts.isJsxAttributes(node) ? node.properties.flatMap((property) => ts.isJsxAttribute(property) && !/^(className|style|id|key|href|src|data-)/.test(property.name.getText()) && property.initializer ? written(property.initializer) ?? [] : []).join(' ')
        : written(node)
    if (text?.trim()) found.push({ text: text.replace(/&(?:nbsp|#160|#xa0);|\s+/gi, ' ').trim(), line: lineOf(source, node) })
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

/** Words as a reader counts them: a placeholder or a number is one word. */
export function words(text: string): string[] {
  return text
    .replace(/\{[a-z]+\}/gi, 'X')
    .split(/[\s/]+/)
    .filter((token) => /[\p{L}\p{N}]/u.test(token))
}

/** Sentences in a string, split at final punctuation followed by a space or the end. */
export function sentences(text: string): string[] {
  return text
    .split(/(?<=[.?!])\s+(?=[A-Z0-9“"‘'(])/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => words(sentence).length > 0)
}

/**
 * A literal is copy when it reads as words: two or more words, or one
 * capitalised word. Class lists, keys, paths and identifiers are not copy.
 */
export function isProse(entry: CopyString): boolean {
  if (entry.kind === 'jsx') return /\p{L}/u.test(entry.text)
  const text = entry.text
  if (/^(\/|https?:|#|\.|@|mailto:)/.test(text)) return false
  const tokens = text.split(/\s+/)
  const classList = tokens.every((token) => /^[!a-z0-9\-:[\]/_.%()#&>@*=,'"]+$/.test(token)) && tokens.some((token) => /[-:[]/.test(token))
  if (classList) return false
  if (tokens.length >= 2) return tokens.filter((token) => /\p{L}{2,}/u.test(token)).length >= 2
  return /^\p{Lu}\p{Ll}+/u.test(text)
}
