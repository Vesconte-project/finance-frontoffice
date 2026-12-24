import { existsSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import type { Page } from '@playwright/test'
import ts from 'typescript'

/**
 * Runs one component of this repository on an empty page, without the app: for a component whose
 * page a signed-out browser cannot open, or a prop no page changes. The files are the real ones,
 * compiled here; only the modules named in `stubs` are replaced, by CommonJS source.
 * On the page, `mount(props)` renders the component, and renders it again with new props.
 */
export async function serveComponent(page: Page, file: string, stubs: Record<string, string> = {}) {
  const root = process.cwd()
  const modules: Record<string, { code: string; imports: Record<string, string> }> = {}
  const extensions = ['', '.ts', '.tsx', '.js', '/index.ts', '/index.tsx']
  const resolve = (from: string, name: string) => {
    if (Object.hasOwn(stubs, name)) return `stub:${name}`
    if (!/^[.@]\/|^\.\.\//.test(name)) return createRequire(from).resolve(name)
    const base = name.startsWith('@/') ? path.join(root, name.slice(2)) : path.resolve(path.dirname(from), name)
    const found = extensions.map((extension) => base + extension).find((candidate) => existsSync(candidate) && statSync(candidate).isFile())
    if (!found) throw new Error(`${name}, imported by ${from}, is not a file`)
    return found
  }
  const add = (id: string) => {
    if (modules[id]) return
    const stub = id.startsWith('stub:')
    const source = stub ? stubs[id.slice(5)] : readFileSync(id, 'utf8')
    const code = id.endsWith('.css') ? 'module.exports = new Proxy({}, { get: (_, name) => String(name) })'
      : id.endsWith('.json') ? `module.exports = ${source}`
        : /\.tsx?$/.test(id) ? ts.transpileModule(source, {
          fileName: id,
          compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
        }).outputText : source
    modules[id] = { code, imports: {} }
    for (const [, name] of code.matchAll(/\brequire\(["']([^"']+)["']\)/g)) {
      const target = resolve(stub ? path.join(root, 'stub.js') : id, name)
      modules[id].imports[name] = target
      add(target)
    }
  }
  const entry = path.join(root, file)
  const react = path.join(root, 'stub.js')
  const [reactId, domId] = ['react', 'react-dom/client'].map((name) => resolve(react, name))
  for (const id of [entry, reactId, domId]) add(id)

  const script = `
    const process = { env: { NODE_ENV: 'development' } }
    const modules = {${Object.entries(modules).map(([id, { code, imports }]) =>
      `${JSON.stringify(id)}: [${JSON.stringify(imports)}, function (module, exports, require) {${code}\n}]`).join(',\n')}}
    const loaded = {}
    const load = (id) => {
      if (loaded[id]) return loaded[id].exports
      const module = loaded[id] = { exports: {} }
      const [imports, run] = modules[id]
      run.call(module.exports, module, module.exports, (name) => load(imports[name]))
      return module.exports
    }
    const { createElement } = load(${JSON.stringify(reactId)})
    const root = load(${JSON.stringify(domId)}).createRoot(document.getElementById('root'))
    window.mount = (props) => root.render(createElement(load(${JSON.stringify(entry)}).default, props))
  `
  await page.route('http://component.test/', (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><title>Component</title><div id="root"></div><script src="/component.js"></script>' }))
  await page.route('http://component.test/component.js', (route) => route.fulfill({ contentType: 'text/javascript; charset=utf-8', body: script }))
  await page.goto('http://component.test/')
}

/** Renders the served component, or renders it again, with these props. */
export const mount = (page: Page, props: Record<string, unknown> = {}) =>
  page.evaluate((next) => (window as unknown as { mount: (props: unknown) => void }).mount(next), props)
