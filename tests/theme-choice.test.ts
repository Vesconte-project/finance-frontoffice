import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import test from 'node:test'
import vm from 'node:vm'
import { parseThemeChoice, themeAttribute, themeBootScript, themeControlInFooter, THEME_BAR_COLOR, THEME_STORAGE_KEY } from '../lib/theme'
import { onThemeChange, setThemeChoice, startThemeSync, subscribeThemeChoice, themeChoice, themeInForce } from '../lib/theme-store'

// Compiled into a build folder, so the sources are found from the working directory (the repository root).
const root = process.cwd()
const source = (path: string) => readFileSync(join(root, path), 'utf8')

/* ---------------------------------------------------------------- a page small enough to read */

type Meta = { name: string; content: string; property?: string; setAttribute(name: string, value: string): void; remove(): void }

function fakePage({ stored = null as string | null, dark = false, forced = false } = {}) {
  const state = { stored, dark, forced, readable: true, writable: true }
  const attributes = new Map<string, string>()
  const metas: Meta[] = []
  const windowEvents = new Map<string, Set<(event: unknown) => void>>()
  const mediaEvents = new Map<string, Set<() => void>>()
  const observers = new Set<() => void>()
  const on = <T>(map: Map<string, Set<T>>, key: string) => map.get(key) ?? map.set(key, new Set()).get(key)!
  const refuse = (allowed: boolean) => { if (!allowed) throw new Error('storage is blocked') }
  const documentElement = {
    getAttribute: (name: string) => attributes.get(name) ?? null,
    hasAttribute: (name: string) => attributes.has(name),
    setAttribute: (name: string, value: string) => { attributes.set(name, value); if (name === 'data-theme') observers.forEach((run) => run()) },
    removeAttribute: (name: string) => { attributes.delete(name); if (name === 'data-theme') observers.forEach((run) => run()) },
    classList: { contains: () => false },
  }
  const localStorage = {
    getItem: (key: string) => { refuse(state.readable); assert.equal(key, THEME_STORAGE_KEY); return state.stored },
    setItem: (key: string, value: string) => { refuse(state.writable); assert.equal(key, THEME_STORAGE_KEY); state.stored = value },
    removeItem: (key: string) => { refuse(state.writable); assert.equal(key, THEME_STORAGE_KEY); state.stored = null },
  }
  const document = {
    documentElement,
    hidden: false,
    getAnimations: () => [],
    createElement: () => {
      const meta: Meta = {
        name: '', content: '',
        setAttribute: (name, value) => { (meta as unknown as Record<string, string>)[name] = value },
        remove: () => { metas.splice(metas.indexOf(meta), 1) },
      }
      return meta
    },
    head: { prepend: (meta: Meta) => { metas.unshift(meta) }, querySelectorAll: () => metas.filter((meta) => meta.property === 'theme-choice') },
  }
  const matchMedia = (query: string) => ({
    get matches() { return query.includes('forced-colors') ? state.forced : query.includes('color-scheme') ? state.dark : false },
    addEventListener: (_: string, run: () => void) => { on(mediaEvents, query).add(run) },
    removeEventListener: (_: string, run: () => void) => { on(mediaEvents, query).delete(run) },
  })
  const window = {
    localStorage, matchMedia,
    requestAnimationFrame: (run: () => void) => { run(); return 0 },
    addEventListener: (name: string, run: (event: unknown) => void) => { on(windowEvents, name).add(run) },
    removeEventListener: (name: string, run: (event: unknown) => void) => { on(windowEvents, name).delete(run) },
  }
  return {
    state, window, document, localStorage, matchMedia,
    theme: () => attributes.get('data-theme') ?? null,
    switching: () => attributes.has('data-theme-switching'),
    metas: () => metas.map((meta) => `${meta.name}=${meta.content}`).sort(),
    fire: (name: string, event: unknown) => on(windowEvents, name).forEach((run) => run(event)),
    media: (part: string) => mediaEvents.forEach((runs, query) => { if (query.includes(part)) runs.forEach((run) => run()) }),
    listening: () => [...windowEvents.values(), ...mediaEvents.values()].reduce((sum, runs) => sum + runs.size, 0) + observers.size,
    MutationObserver: class {
      constructor(private readonly run: () => void) {}
      observe() { observers.add(this.run) }
      disconnect() { observers.delete(this.run) }
    },
  }
}

/* ---------------------------------------------------------------- the choice */

test('only light and dark are choices; everything else is System, which is no attribute', () => {
  assert.equal(parseThemeChoice('light'), 'light')
  assert.equal(parseThemeChoice('dark'), 'dark')
  for (const raw of [null, undefined, '', 'system', 'DARK', '"dark"', '<script>', 1]) assert.equal(parseThemeChoice(raw), 'system', String(raw))
  assert.deepEqual((['system', 'light', 'dark'] as const).map(themeAttribute), [null, 'light', 'dark'])
})

test('the head script shows what the module would, for every stored value', () => {
  const boot = (page: ReturnType<typeof fakePage>) => vm.runInNewContext(themeBootScript(), { document: page.document, localStorage: page.localStorage, matchMedia: page.matchMedia })
  for (const stored of [null, '', 'system', 'light', 'dark', 'DARK', '"dark"', '<script>']) {
    const page = fakePage({ stored })
    boot(page)
    const theme = themeAttribute(parseThemeChoice(stored))
    assert.equal(page.theme(), theme, String(stored))
    assert.deepEqual(page.metas(), theme ? [`color-scheme=${theme}`, `theme-color=${THEME_BAR_COLOR[theme]}`] : [], String(stored))
  }
  const blocked = fakePage({ stored: 'dark' })
  blocked.state.readable = false
  boot(blocked)
  assert.equal(blocked.theme(), null, 'blocked storage leaves System')
  const forced = fakePage({ stored: 'dark', forced: true })
  boot(forced)
  assert.equal(forced.theme(), null, "the reader's own forced palette wins")
  assert.doesNotMatch(themeBootScript(), /<\/script/i)
})

test('the choice in the page: kept, shared with other tabs, and never lost to blocked storage', () => {
  const page = fakePage({ stored: 'dark' })
  const globals = globalThis as unknown as Record<string, unknown>
  Object.assign(globals, { window: page.window, document: page.document, MutationObserver: page.MutationObserver })

  let told = 0
  let painted = 0
  const stopTelling = subscribeThemeChoice(() => { told += 1 })
  const stopPainting = onThemeChange(() => { painted += 1 })
  const idle = page.listening()
  const stop = startThemeSync()
  assert.equal(themeChoice(), 'dark')
  assert.equal(page.theme(), 'dark', 'an explicit choice is put back when React rebuilds <html>')
  assert.deepEqual(page.metas(), ['color-scheme=dark', `theme-color=${THEME_BAR_COLOR.dark}`])

  setThemeChoice('light')
  assert.deepEqual([page.state.stored, page.theme(), themeInForce(), told], ['light', 'light', 'light', 1])
  assert.deepEqual(page.metas(), ['color-scheme=light', `theme-color=${THEME_BAR_COLOR.light}`], 'the old pair is replaced, not joined')
  assert.equal(page.switching(), false, 'transitions come back')
  const paintedByNow = painted
  assert.ok(paintedByNow > 0, 'a drawing is told to repaint')

  setThemeChoice('light')
  assert.equal(told, 1, 'the same choice is not a change')

  setThemeChoice('system')
  assert.deepEqual([page.state.stored, page.theme(), page.metas()], [null, null, []], 'System leaves nothing behind')
  page.state.dark = true
  assert.equal(themeInForce(), 'dark', 'System follows the browser')

  page.state.stored = 'light'
  page.fire('storage', { key: 'another_key' })
  assert.equal(themeChoice(), 'system')
  page.fire('storage', { key: THEME_STORAGE_KEY })
  assert.deepEqual([themeChoice(), page.theme()], ['light', 'light'], 'another tab chose')
  page.state.stored = null
  page.fire('storage', { key: null })
  assert.deepEqual([themeChoice(), page.theme()], ['system', null], 'storage was cleared')
  page.state.stored = 'dark'
  page.fire('pageshow', { persisted: false })
  assert.equal(themeChoice(), 'system')
  page.fire('pageshow', { persisted: true })
  assert.equal(themeChoice(), 'dark', 'a page restored by the back button reads again')

  page.state.forced = true
  page.media('forced-colors')
  assert.deepEqual([themeChoice(), page.theme()], ['dark', null], 'a forced palette hides the choice and keeps it')
  page.state.forced = false
  page.media('forced-colors')
  assert.equal(page.theme(), 'dark')

  page.state.writable = false
  setThemeChoice('light')
  assert.deepEqual([page.state.stored, themeChoice(), page.theme()], ['dark', 'light', 'light'], 'full storage: the page keeps the choice')
  page.state.readable = false
  page.fire('pageshow', { persisted: true })
  assert.equal(themeChoice(), 'light', 'blocked storage: the page keeps the choice')

  stop()
  assert.equal(page.listening(), idle, 'nothing is left listening')

  // Another tab went back to System between the head script and the start: the old choice is still on <html>.
  page.state.readable = true
  page.state.writable = true
  setThemeChoice('system')
  page.document.documentElement.setAttribute('data-theme', 'dark')
  const stopAgain = startThemeSync()
  assert.deepEqual([themeChoice(), page.theme(), page.metas()], ['system', null, []], 'the start clears a choice nobody has')
  stopAgain()
  stopTelling()
  stopPainting()
  assert.equal(page.listening(), 0)
  for (const name of ['window', 'document', 'MutationObserver']) delete globals[name]
})

test('the footer carries the control, except on the homepage and where the account page has its own', () => {
  for (const path of ['/faq', '/stocks/QAS', '/sign-in', '/qa/states', '/accounts']) assert.equal(themeControlInFooter(path), true, path)
  for (const path of [null, '/', '/account', '/account/security', '/qa/account', '/qa/account/house']) assert.equal(themeControlInFooter(path), false, String(path))
})

test('the choice is on the page before it is drawn, and the error page that replaces the layout has it too', () => {
  const layout = source('app/layout.tsx')
  assert.match(layout, /<head>\s*<script dangerouslySetInnerHTML=\{\{ __html: themeBootScript\(\) \}\} \/>/)
  assert.match(layout, /suppressHydrationWarning/)
  assert.match(layout, /<ThemeSync \/>/)
  assert.match(source('app/global-error.tsx'), /<ThemeSync \/>/)
})

/* ---------------------------------------------------------------- the stylesheets */

type Rule = { at: string[]; selectors: string[]; declarations: string[] }

const tidy = (text: string) => text.replace(/\s+/g, ' ').replace(/"/g, "'").trim()

function parseCss(css: string): Rule[] {
  const rules: Rule[] = []
  const open: { prelude: string; declarations: string[] }[] = []
  let text = ''
  const declare = () => { if (tidy(text)) open.at(-1)?.declarations.push(tidy(text)); text = '' }
  // Strings and brackets are one piece, so a semicolon inside url(data:…) ends nothing.
  const pieces = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/"[^"]*"|'[^']*'|\((?:[^()]|\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))*\)|[{};]|[^{};"'(]+|./g) ?? []
  for (const piece of pieces) {
    if (piece === '{') { open.push({ prelude: tidy(text), declarations: [] }); text = '' }
    else if (piece === ';') declare()
    else if (piece === '}') {
      declare()
      const { prelude, declarations } = open.pop()!
      if (declarations.length && !prelude.startsWith('@')) {
        rules.push({ at: open.map((block) => block.prelude).filter((name) => name.startsWith('@')), selectors: splitSelectors(prelude), declarations })
      }
    } else text += piece
  }
  assert.equal(open.length, 0, 'every block closes')
  return rules
}

/** At the top level only: `:is(a, b)` is one selector. A CSS module's `:global(…)` says nothing here. */
function splitSelectors(prelude: string): string[] {
  let depth = 0
  return prelude.replace(/[(),]/g, (mark) => {
    if (mark === '(') depth += 1
    if (mark === ')') depth -= 1
    return mark === ',' && depth === 0 ? '\n' : mark
  }).split('\n').map((selector) => selector.trim().replace(/:global\(((?:[^()]|\([^()]*\))*)\)/g, '$1'))
}

const GUARD = ":root:not([data-theme='light']):not(.light)"
const CHOSEN = /^(:root\[data-theme='dark'\]|:root\.dark)/
const isDarkMedia = (rule: Rule) => rule.at.some((name) => /prefers-color-scheme: dark/.test(name))
const isVariant = (rule: Rule) => rule.at.some((name) => name.startsWith('@custom-variant'))
/** One rule's place, whoever chose dark: its cascade layer and its selectors with the theme test taken out. */
const place = (rule: Rule) => {
  const layer = rule.at.filter((name) => name.startsWith('@layer')).join(' ')
  const targets = rule.selectors.filter((selector) => !selector.startsWith('[data-theme-preview'))
    .map((selector) => selector.replace(GUARD, 'DARK').replace(CHOSEN, 'DARK'))
  return `${layer} ${[...new Set(targets)].sort().join(', ')}`.trim()
}

function stylesheets(): string[] {
  const found: string[] = []
  const walk = (folder: string) => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name)
      if (entry.isDirectory()) walk(path)
      else if (entry.name.endsWith('.css')) found.push(relative(root, path))
    }
  }
  walk(join(root, 'app'))
  walk(join(root, 'components'))
  return found
}

test("dark is written twice, for the browser and for the reader's choice, with the same values", () => {
  const files = stylesheets()
  assert.ok(files.includes('app/globals.css') && files.length > 100, `read ${files.length} stylesheets`)
  let pairs = 0
  for (const file of files) {
    const rules = parseCss(source(file)).filter((rule) => !isVariant(rule))
    const gather = (chosen: Rule[]) => {
      const byPlace = new Map<string, string[]>()
      for (const rule of chosen) byPlace.set(place(rule), [...(byPlace.get(place(rule)) ?? []), ...rule.declarations].sort())
      return byPlace
    }
    const media = rules.filter(isDarkMedia)
    for (const rule of media) for (const selector of rule.selectors) {
      assert.ok(selector.startsWith(GUARD), `${file}: \`${selector}\` stays dark for a reader who chose Light on a dark browser. Start it with ${GUARD}`)
    }
    const chosen = rules.filter((rule) => !isDarkMedia(rule) && rule.selectors.some((selector) => /data-theme='dark'|:root\.dark/.test(selector)))
    for (const rule of chosen) for (const selector of rule.selectors) {
      assert.ok(CHOSEN.test(selector) || selector === "[data-theme-preview='dark']", `${file}: \`${selector}\` reads the choice from somewhere other than <html>`)
    }
    const browser = gather(media)
    const reader = gather(chosen)
    assert.deepEqual([...reader.keys()].sort(), [...browser.keys()].sort(), `${file}: each dark rule needs its twin`)
    for (const [where, declarations] of browser) assert.deepEqual(reader.get(where), declarations, `${file}: ${where} differs between the browser's dark and the chosen one`)
    pairs += browser.size
    if (file === 'app/globals.css') assert.ok(browser.size >= 2, 'the palette and its older aliases were found')
    // Paper is light, in every file.
    for (const rule of [...media, ...chosen]) assert.ok(rule.at.some((name) => /^@media screen/.test(name)), `${file}: ${rule.selectors[0]} would print dark`)
  }
  assert.ok(pairs >= 6, `compared ${pairs} pairs`)
})

test('the `dark:` classes follow the choice as the palette does', () => {
  const variant = tidy(source('app/globals.css').match(/@custom-variant dark \{[\s\S]*?\n\}/)?.[0] ?? '')
  assert.match(variant, /@media screen and \(prefers-color-scheme: dark\) \{ &:where\(:root:not\(\[data-theme='light'\]\):not\(\.light\) \*\)/)
  assert.match(variant, /@media screen \{ &:where\(:root\[data-theme='dark'\] \*, :root\.dark \*\)/)
})

test("the browser's own bars take the page background of each theme", () => {
  const backgrounds = parseCss(source('app/globals.css'))
    .flatMap((rule) => rule.declarations.filter((line) => /^--bg: #/.test(line)).map((line) => [rule.selectors.some((selector) => /dark|:not\(/.test(selector)) ? 'dark' : 'light', line.slice(6)]))
  assert.deepEqual(backgrounds, [['light', THEME_BAR_COLOR.light], ['dark', THEME_BAR_COLOR.dark], ['dark', THEME_BAR_COLOR.dark]])
})
