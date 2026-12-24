import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import type { PageKind } from '../../lib/instruments/href'

/** What the file of a kind says: the tabs its example pages draw, by slug, and whether every page it has is an example. */
export type DrawnKind = { pages: Record<string, readonly string[]>; onlyExamples: boolean }

/**
 * The example pages in the files that draw them (`components/instruments/pages/`), by kind. Read from the
 * source, because the pages import styles. A kind may read some of its instruments from the backend: its
 * examples are the ones it gives to `exampleSource`.
 */
export function examplePages(): Partial<Record<PageKind, DrawnKind>> {
  const folder = path.join(process.cwd(), 'components/instruments/pages')
  const nameOf = (node: ts.ObjectLiteralElementLike) => (node.name && (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) ? node.name.text : '')
  const objectIn = (source: ts.Node, wanted: (parent: ts.Node) => boolean): ts.ObjectLiteralExpression[] => {
    const found: ts.ObjectLiteralExpression[] = []
    const visit = (node: ts.Node) => { if (ts.isObjectLiteralExpression(node) && wanted(node.parent)) found.push(node); ts.forEachChild(node, visit) }
    visit(source)
    return found
  }
  const isNamed = (name: string) => (parent: ts.Node) => (ts.isVariableDeclaration(parent) || ts.isPropertyAssignment(parent)) && parent.name.getText().replace(/'/g, '') === name
  return Object.fromEntries(readdirSync(folder).flatMap((file) => {
    const code = readFileSync(path.join(folder, file), 'utf8'), kind = /\bexampleSource\('([a-z-]+)', pages\)/.exec(code)?.[1]
    if (!kind) return []
    const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const pages = Object.fromEntries(objectIn(source, isNamed('pages'))[0].properties.map((page) => {
      const own = objectIn(page, isNamed('tabs')), tabs = own.length ? own : objectIn(source, isNamed('tabs'))
      return [nameOf(page), tabs.flatMap((list) => list.properties.map(nameOf))]
    }))
    return [[kind, { pages, onlyExamples: /^export default exampleSource\(/m.test(code) }]]
  }))
}
