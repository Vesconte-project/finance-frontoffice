import assert from 'node:assert/strict'
import test from 'node:test'
import type * as TypeScript from 'typescript'
import { BOARD_ELEMENTS, BOARD_PAGES, BOARD_VIEWPORTS, SIZE_TOLERANCE, auditBoardElements, isServed, requiredAt, servedLinkOf, servedPayload, type BoardViewport, type FoundElement } from '../lib/model-lab/board-elements'
import { composerServed } from '../lib/model-lab/composer-served'
import { DEFAULT_FIXTURE_STATE, FixtureSource } from '../lib/model-lab/fixtures/source'
import { readRepoFile, ts, walk } from './copy-scan'

/*
 * The board-element guard (FV-36): a Lab page fails when an element of its round-3 board
 * vanishes instead of staying in place as "Being built". The browser half is
 * e2e/model-lab-board-elements.spec.ts; this holds the audit itself, so a guard that sees
 * nothing can never pass, and the words every Lab "Being built" says to the reader.
 */

const SIZES = {
  strip: { width: 208, height: 28 }, stamp: { width: 176, height: 24 }, jobs: { width: 1200, height: 190 },
  axis: { width: 208, height: 34 }, coins: { width: 320, height: 56 }, rail: { width: 320, height: 200 },
}
const node = (id: string, over: Partial<FoundElement> = {}): FoundElement => ({ id, beingBuilt: false, text: 'x', drawing: false, width: 100, height: 24, row: null, ...over })
const rowIds = (n: number) => Array.from({ length: n }, (_, i) => `t${i + 1}`)
const fullHome = (theses: number): FoundElement[] => [
  ...rowIds(theses).map((row) => node('home.run-strip', { beingBuilt: true, text: 'Being built', ...SIZES.strip, row })),
  node('home.price-stamp', { beingBuilt: true, ...SIZES.stamp }),
  node('home.strip-axis', SIZES.axis),
  node('home.coins', SIZES.coins),
  node('home.kept-models', SIZES.rail),
  node('home.recent-runs', SIZES.rail),
  node('home.start-by-job', SIZES.jobs),
]
/** The home's elements besides the strip, the legend, the stamp and Start by job (round-3 HOME unit). */
const HOME_REST = ['home.strip-axis', 'home.coins', 'home.kept-models', 'home.recent-runs']
const swap = (all: FoundElement[], id: string, over: Partial<FoundElement>) => all.map((f) => (f.id === id ? { ...f, ...over } : f))

test('the registry names each page’s board elements once, each with its size or its absence at every width', () => {
  assert.ok(BOARD_PAGES.length > 0)
  for (const page of BOARD_PAGES) {
    const ids = BOARD_ELEMENTS[page].map((e) => e.id)
    assert.ok(ids.length > 0, page)
    assert.equal(new Set(ids).size, ids.length, `${page}: an id is listed twice`)
    for (const e of BOARD_ELEMENTS[page]) {
      assert.match(e.id, new RegExp(`^${page}\\.[a-z][a-z-]*$`))
      for (const viewport of Object.keys(BOARD_VIEWPORTS) as BoardViewport[]) {
        const at = e.at[viewport]
        assert.ok(at, `${e.id}: nothing said at ${viewport}`)
        if ('absent' in at) assert.match(at.absent, /^[A-Z]\w+:/, `${e.id}: an absence names its board`)
        else assert.ok(at.width || at.height, `${e.id}: no size at ${viewport}`)
      }
      // The width between has no board: only a phone board may leave an element out.
      assert.ok(!('absent' in e.at.desktop) && !('absent' in e.at.tablet), `${e.id} vanishes above the phone`)
    }
  }
  assert.deepEqual(BOARD_ELEMENTS.home.map((e) => e.name), ['Per-thesis run strip', 'Price stamp', 'Strip axis', 'Coins and New thesis', 'Kept models', 'Recent runs by job', 'Start by job'])
  // HomePhone: kept models is the second part of the rail's switch (checked in the home's e2e); Start by job is drawn.
  assert.deepEqual(requiredAt('home', 'phone').map((e) => e.id), ['home.run-strip', 'home.price-stamp', ...HOME_REST.filter((id) => id !== 'home.kept-models'), 'home.start-by-job'])
  // Runs: the group heads and the pick tray are registered, so the guard catches their loss.
  assert.deepEqual(requiredAt('runs', 'phone').map((e) => e.id), ['runs.stats', 'runs.price-stamp', 'runs.group-by', 'runs.measure', 'runs.group-head', 'runs.pick-tray'])
  assert.equal(requiredAt('runs', 'desktop').length, 11)
})

test('a page that draws every element at its board size, as content or Being built, passes', () => {
  const audit = auditBoardElements('home', fullHome(6), { thesis: rowIds(6) })
  assert.deepEqual([audit.missing, audit.blank, audit.wrongSize, audit.unknown, audit.placeholder], [[], [], [], [], []])
  assert.equal(audit.checked, 7)
  assert.equal(audit.states['home.run-strip'], 'being-built')
  assert.equal(audit.states['home.start-by-job'], 'content')
  // Within the tolerance either way.
  const near = swap(fullHome(2), 'home.price-stamp', { width: 176 * (1 + SIZE_TOLERANCE) - 1, height: 22 })
  assert.deepEqual(auditBoardElements('home', near, { thesis: rowIds(2) }).wrongSize, [])
})

test('the guard fails when an element vanishes, is blank, or is not registered', () => {
  // A rail panel dropped (the FV-36 failure).
  const dropped = fullHome(6).filter((f) => f.id !== 'home.kept-models')
  assert.deepEqual(auditBoardElements('home', dropped, { thesis: rowIds(6) }).missing, ['home.kept-models'])
  // A marked element with nothing in it, or with no box, is not "drawn".
  const blank = swap(swap(fullHome(2), 'home.start-by-job', { text: '' }), 'home.coins', { width: 0 })
  assert.deepEqual(auditBoardElements('home', blank, { thesis: rowIds(2) }).blank, ['home.coins', 'home.start-by-job'])
  // A drawing with no text counts as content.
  const drawn = swap(fullHome(2), 'home.start-by-job', { text: '', drawing: true })
  assert.deepEqual(auditBoardElements('home', drawn, { thesis: rowIds(2) }).blank, [])
  // An element the page draws under its prefix that nobody registered.
  assert.deepEqual(auditBoardElements('home', [...fullHome(1), node('home.sparkline')], { thesis: rowIds(1) }).unknown, ['home.sparkline'])
  // Nothing found at all fails every element, never passes.
  assert.equal(auditBoardElements('home', [], { thesis: rowIds(3) }).missing.length, 7)
  // A per-row element needs the rows: the audit refuses to guess them.
  assert.throws(() => auditBoardElements('home', fullHome(1)), /pass rows\.thesis/)
  // A first-use page with no theses expects no strip.
  assert.deepEqual(auditBoardElements('home', fullHome(0), { thesis: [] }).missing, [])
})

test('the guard fails when an element is shrunk into a small tag, or a placeholder outgrows its board size', () => {
  // Mutation B of the review: the price stamp as a 32 × 15 "Not yet" tag, the coins 14 wide.
  const tag = swap(swap(fullHome(3), 'home.price-stamp', { beingBuilt: false, text: 'Not yet', width: 32, height: 15 }), 'home.coins', { width: 14 })
  const audit = auditBoardElements('home', tag, { thesis: rowIds(3) })
  assert.deepEqual(audit.wrongSize, ['home.price-stamp', 'home.coins'])
  assert.ok(audit.notes.some((n) => n === 'home.price-stamp: width 32 under 176 at desktop'), audit.notes.join('; '))
  // A placeholder drawn as a full-width bar is off its board too (a placeholder holds its board size).
  assert.deepEqual(auditBoardElements('home', swap(fullHome(3), 'home.price-stamp', { width: 704 }), { thesis: rowIds(3) }).wrongSize, ['home.price-stamp'])
  assert.deepEqual(auditBoardElements('home', swap(fullHome(3), 'home.price-stamp', { height: 60 }), { thesis: rowIds(3) }).wrongSize, ['home.price-stamp'])
  // Content may be larger than its board, never smaller.
  assert.deepEqual(auditBoardElements('home', swap(fullHome(3), 'home.start-by-job', { width: 1400 }), { thesis: rowIds(3) }).wrongSize, [])
  assert.deepEqual(auditBoardElements('home', swap(fullHome(3), 'home.start-by-job', { height: 40 }), { thesis: rowIds(3) }).wrongSize, ['home.start-by-job'])
  // A rail panel narrower than the rail.
  assert.deepEqual(auditBoardElements('home', swap(fullHome(3), 'home.kept-models', { width: 120 }), { thesis: rowIds(3) }).wrongSize, ['home.kept-models'])
})

test('an element that needs no data fails when drawn as Being built (the Models search is fixed words)', () => {
  const audit = auditBoardElements('models', [node('models.search', { beingBuilt: true, text: 'Being built', width: 280, height: 36 })], { thesis: [], run: [], feature: [] })
  assert.deepEqual(audit.placeholder, ['models.search'])
  assert.equal(BOARD_ELEMENTS.models.find((e) => e.id === 'models.search')?.drawn, 'content')
})

test('a per-row element must sit once in every row: not on some rows, not twice on one', () => {
  const rows = rowIds(4)
  // Strips on three of four rows.
  const some = fullHome(4).filter((f) => !(f.id === 'home.run-strip' && f.row === 't4'))
  assert.deepEqual(auditBoardElements('home', some, { thesis: rows }).missing, ['home.run-strip'])
  // Four strips, the right total, but two on one row and none on another.
  const doubled = fullHome(4).map((f) => (f.id === 'home.run-strip' && f.row === 't4' ? { ...f, row: 't3' } : f))
  const audit = auditBoardElements('home', doubled, { thesis: rows })
  assert.deepEqual(audit.missing, ['home.run-strip'])
  assert.ok(audit.notes.includes('home.run-strip: not once in 2 of 4 rows'), audit.notes.join('; '))
  // A strip outside any row does not stand in for a row's.
  const stray = fullHome(4).map((f) => (f.id === 'home.run-strip' && f.row === 't1' ? { ...f, row: null } : f))
  assert.deepEqual(auditBoardElements('home', stray, { thesis: rows }).missing, ['home.run-strip'])
})

test('each width has its own board: the phone shows kept models as the second part of its switch; the width between keeps every element', () => {
  const phoneSized = fullHome(3).map((f) =>
    f.id === 'home.run-strip' ? { ...f, width: 150, height: 24 } : f.id === 'home.strip-axis' ? { ...f, width: 150 } : f,
  )
  const phone = phoneSized.filter((f) => f.id !== 'home.kept-models')
  const audit = auditBoardElements('home', phone, { thesis: rowIds(3) }, 'phone')
  assert.deepEqual([audit.missing, audit.blank, audit.wrongSize, audit.unknown], [[], [], [], []])
  assert.equal(audit.checked, 6)
  // Start by job is on the phone board now: leaving it out fails there too.
  assert.deepEqual(auditBoardElements('home', phone.filter((f) => f.id !== 'home.start-by-job'), { thesis: rowIds(3) }, 'phone').missing, ['home.start-by-job'])
  // Hidden at a mid width (the review's 640–1023 px gap): the tablet width fails it.
  const tablet = fullHome(3).filter((f) => f.id !== 'home.start-by-job' && f.id !== 'home.run-strip')
  assert.deepEqual(auditBoardElements('home', tablet, { thesis: rowIds(3) }, 'tablet').missing, ['home.run-strip', 'home.start-by-job'])
  // The phone's strip at desktop is shrunk there.
  assert.deepEqual(auditBoardElements('home', phoneSized, { thesis: rowIds(3) }, 'desktop').wrongSize, ['home.run-strip', 'home.strip-axis'])
})

/* ---------- the reader-facing sentence of every Lab "Being built" ---------- */

// The team's words, never the reader's (vesconte-ui-writer §2; design-system.md, "Being built").
const TEAM_WORDS = /\b(backend|endpoint|api|served|serve|payload|pipeline|fixtures?|ENG-\d+|REQ-\d+|platform|contract|not built|soon|coming|todo|later|yet)\b/i

function beingBuiltSentences(file: string): Array<{ text: string; line: number }> {
  const source = ts.createSourceFile(file, readRepoFile(file), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const out: Array<{ text: string; line: number }> = []
  const visit = (n: TypeScript.Node) => {
    if (ts.isJsxElement(n) && ts.isIdentifier(n.openingElement.tagName) && n.openingElement.tagName.text === 'BeingBuilt') {
      const text = n.children.map((c) => (ts.isJsxText(c) ? c.text : ts.isJsxExpression(c) && c.expression && ts.isStringLiteralLike(c.expression) ? c.expression.text : '{…}')).join('').replace(/\s+/g, ' ').trim()
      out.push({ text, line: source.getLineAndCharacterOfPosition(n.getStart()).line + 1 })
    }
    // The composer's BoardSlot (ENG-890 U5): a block placeholder's `text`.
    if (ts.isJsxAttribute(n) && n.name.getText() === 'placeholder' && n.initializer && ts.isJsxExpression(n.initializer) && n.initializer.expression && ts.isObjectLiteralExpression(n.initializer.expression)) {
      const props = new Map(n.initializer.expression.properties.filter(ts.isPropertyAssignment).map((p) => [p.name.getText(), p.initializer]))
      const kind = props.get('kind')
      const text = props.get('text')
      if (kind && ts.isStringLiteralLike(kind) && ['chart', 'block', 'inline'].includes(kind.text)) {
        out.push({ text: text && ts.isStringLiteralLike(text) ? text.text : '', line: source.getLineAndCharacterOfPosition(n.getStart()).line + 1 })
      }
    }
    ts.forEachChild(n, visit)
  }
  visit(source)
  return out
}

test('a block drawn only while unserved is served as its parts, and the guard counts those parts in every row', () => {
  const groups = BOARD_ELEMENTS.catalogue.find((e) => e.id === 'catalogue.groups')
  assert.ok(groups?.servedAs, 'catalogue.groups names the parts it is served as')
  assert.equal(groups.servedAs.part, 'catalogue.group-row')
  const rows = rowIds(5)
  const others = requiredAt('catalogue', 'desktop').filter((e) => e.id !== 'catalogue.groups').map((e) => node(e.id, { width: e.size.width ?? 100, height: e.size.height ?? 24 }))
  // Served: one group row per row of the map.
  const parts = (ids: readonly string[], width = 1270) => ids.map((row) => node('catalogue.group-row', { row, width, height: 48 }))
  const served = auditBoardElements('catalogue', [...others, ...parts(rows)], { feature: rows })
  assert.deepEqual([served.missing, served.wrongSize, served.unknown], [[], [], []])
  assert.equal(served.states['catalogue.groups'], 'served-as-parts')
  // No block and no parts: missing; parts on some rows only, or outside any row: missing.
  assert.deepEqual(auditBoardElements('catalogue', others, { feature: rows }).missing, ['catalogue.groups'])
  assert.deepEqual(auditBoardElements('catalogue', [...others, ...parts(rows.slice(0, 4))], { feature: rows }).missing, ['catalogue.groups'])
  assert.deepEqual(auditBoardElements('catalogue', [...others, ...parts(rows), node('catalogue.group-row')], { feature: rows }).missing, ['catalogue.groups'])
  // No rows at all is not a served table.
  assert.deepEqual(auditBoardElements('catalogue', others, { feature: [] }).missing, ['catalogue.groups'])
  assert.throws(() => auditBoardElements('catalogue', others), /pass rows.feature/)
  // Not served: the block alone, at its board size both ways.
  const built = auditBoardElements('catalogue', [...others, node('catalogue.groups', { beingBuilt: true, width: 1270, height: 480 })], { feature: [] })
  assert.equal(built.states['catalogue.groups'], 'being-built')
  assert.deepEqual([built.missing, built.wrongSize], [[], []])
  assert.deepEqual(auditBoardElements('catalogue', [...others, node('catalogue.groups', { beingBuilt: true, width: 1270, height: 120 })], { feature: [] }).wrongSize, ['catalogue.groups'])
  // Any other element still goes missing when it is not drawn.
  assert.deepEqual(auditBoardElements('catalogue', [...others.filter((f) => f.id !== 'catalogue.table'), ...parts(rows)], { feature: rows }).missing, ['catalogue.table'])
})

test('every Lab "Being built" tells the reader what will appear, in one sentence of 20 words or fewer', () => {
  // BoardSlot draws its callers' placeholder text; the scan reads that text where it is written.
  const files = [...walk('components/model-lab', /\.tsx$/), ...walk('app/(app)/lab', /\.tsx$/)].filter((f) => !f.endsWith('/BoardSlot.tsx'))
  const found = files.flatMap((file) => beingBuiltSentences(file).map((s) => ({ ...s, file })))
  // The words it forbids are the ones a team writes; the scan must see the Home's placeholders, or it checks nothing.
  assert.ok(TEAM_WORDS.test('The backend does not serve runs yet.') && !TEAM_WORDS.test('Two runs of one job, side by side.'))
  assert.ok(found.length >= 1, `found ${found.length}`)
  for (const { file, line, text } of found) {
    const where = `${file}:${line} "${text}"`
    assert.ok(text.length > 0, `${where}: no sentence`)
    assert.doesNotMatch(text, TEAM_WORDS, `${where}: says why it is missing, not what will appear`)
    assert.ok(text.split(/\s+/).length <= 20, `${where}: over 20 words`)
    assert.equal((text.match(/[.!?](\s|$)/g) ?? []).length, 1, `${where}: one sentence`)
  }
})

/* ---------- ENG-890 U5: Being built in the composer only where nothing serves the element ---------- */

const COMPOSER_PAGES = BOARD_PAGES.filter((p) => p.startsWith('composer-'))

test('every composer element names what serves it, or is drawn from fixed words', () => {
  const elements = COMPOSER_PAGES.flatMap((page) => BOARD_ELEMENTS[page])
  assert.ok(elements.length >= 20, `found ${elements.length}`)
  for (const e of elements) {
    assert.ok(e.served || e.drawn === 'content', `${e.id}: no served link`)
    if (e.served && 'none' in e.served) assert.match(e.served.none, /ENG-\d+/, `${e.id}: a none link names the issue that will serve it`)
    if (e.served) assert.deepEqual(servedLinkOf(e.id), e.served)
  }
  assert.equal(servedLinkOf('composer-job.ideas'), null)
  assert.equal(servedLinkOf('nowhere.at-all'), null)
})

test('a fully served composer serves every element with a served link: none of them may be drawn as Being built', async () => {
  const capabilities = await new FixtureSource({ ...DEFAULT_FIXTURE_STATE }).capabilities()
  // The default fixture keeps the feature catalogue off (BE-40); a platform with it on serves it.
  const entry = { id: 'ret_21d' } as unknown as NonNullable<typeof capabilities.features.catalogue>[number]
  const served = composerServed({
    capabilities: { ...capabilities, features: { ...capabilities.features, catalogue: [entry] } },
    settingsRoute: true,
    describedColumns: [],
    priceSpans: true,
    quote: null,
    newThesis: true,
    context: null,
    holdout: true,
    confidence: 'loading',
  })
  const linked = COMPOSER_PAGES.flatMap((page) => BOARD_ELEMENTS[page]).filter((e) => e.served && !('none' in e.served))
  assert.ok(linked.length >= 15, `found ${linked.length}`)
  for (const e of linked) assert.ok(isServed(e.served!, served), `${e.id}: served link ${JSON.stringify(e.served)} is not in a fully served payload`)
  // "Search settings for me" is a served setting (ENG-828): its tag and reason, never Being built.
  assert.ok(isServed({ setting: 'search' }, served))
  // A platform without the route, a job without facts, no spans: those links are absent.
  const older = composerServed({ capabilities: { ...capabilities, jobs: capabilities.jobs.map((j) => ({ ...j, facts: null })) }, settingsRoute: false, describedColumns: [], priceSpans: false, quote: null, newThesis: false, context: null, holdout: false, confidence: { state: 'not-served' } })
  for (const link of [{ field: 'job.facts' }, { field: 'resolved.price_spans' }, { field: 'thesis.context' }, { field: 'holdout' }, { route: 'settings' }, { route: 'predictions' }]) {
    assert.equal(isServed(link, older), false, JSON.stringify(link))
  }
  // A none link is never served.
  assert.equal(isServed({ none: 'ENG-364' }, servedPayload({ fields: ['ENG-364'] })), false)
})

test('nothing in the composer draws Being built except BoardSlot', () => {
  const files = [...walk('components/model-lab/composer', /\.tsx?$/), 'components/model-lab/Composer.tsx']
  assert.ok(files.length >= 8, `found ${files.length}`)
  const FORBIDDEN = /@\/components\/ui\/BeingBuilt|<\s*(BeingBuilt\w*|PendingSetting)\b|\bfunction\s+PendingSetting\b/
  for (const file of files) {
    if (file.endsWith('/BoardSlot.tsx')) {
      assert.match(readRepoFile(file), /@\/components\/ui\/BeingBuilt/, 'BoardSlot draws the placeholders')
      continue
    }
    readRepoFile(file).split('\n').forEach((line, i) => {
      assert.doesNotMatch(line, FORBIDDEN, `${file}:${i + 1}: Being built outside BoardSlot`)
    })
  }
  // The rule bites: the line it exists to refuse.
  assert.match("import { BeingBuiltCell } from '@/components/ui/BeingBuilt'", FORBIDDEN)
  assert.match('<PendingSetting id="window" />', FORBIDDEN)
})

test('an element drawn only for some jobs is not required on a draft of another job (ENG-906)', () => {
  const size = (id: string) => requiredAt('composer-target', 'desktop').find((e) => e.id === id)!.size
  const draw = (ids: readonly string[]) => ids.map((id) => node(id, { width: size(id).width ?? 100, height: size(id).height ?? 24 }))
  const all = requiredAt('composer-target', 'desktop').map((e) => e.id)
  assert.ok(all.includes('composer-target.beats-by'))
  const withoutBeats = draw(all.filter((id) => id !== 'composer-target.beats-by'))
  // Go up (`judges`): no Beats by at least, and nothing missing.
  const goUp = auditBoardElements('composer-target', withoutBeats, {}, 'desktop', { benchmarkRole: 'judges' })
  assert.deepEqual(goUp.missing, [])
  assert.equal(goUp.states['composer-target.beats-by'], undefined)
  // Beat a benchmark (`defines_target`), or a role not told: required as before.
  assert.deepEqual(auditBoardElements('composer-target', withoutBeats, {}, 'desktop', { benchmarkRole: 'defines_target' }).missing, ['composer-target.beats-by'])
  assert.deepEqual(auditBoardElements('composer-target', withoutBeats).missing, ['composer-target.beats-by'])
})

/* ---------- ENG-975: an element with a served link draws its content only through its BoardSlot ---------- */

/**
 * Where an element is marked as drawn content (`boardElement('<id>')`, `data-board-element`) and
 * whether that place is reached only through a `BoardSlot` for the same element: lexically inside
 * one, or inside a function of the same file that such a slot's content renders or calls (at any depth).
 */
function unslottedMarks(file: string, code: string = readRepoFile(file)): Array<{ id: string; line: number }> {
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const elementOf = (n: TypeScript.JsxOpeningLikeElement): string | null => {
    const attr = n.attributes.properties.find((p): p is TypeScript.JsxAttribute => ts.isJsxAttribute(p) && p.name.getText() === 'element')
    if (!attr?.initializer) return null
    if (ts.isStringLiteral(attr.initializer)) return attr.initializer.text
    return ts.isJsxExpression(attr.initializer) && attr.initializer.expression ? `{${attr.initializer.expression.getText()}}` : null
  }
  const slotOf = (n: TypeScript.Node): TypeScript.JsxOpeningLikeElement | null => {
    const opening = ts.isJsxElement(n) ? n.openingElement : ts.isJsxSelfClosingElement(n) ? n : null
    return opening && opening.tagName.getText() === 'BoardSlot' ? opening : null
  }
  // Top-level functions by name, and the names each one renders or calls.
  const functions = new Map<string, TypeScript.Node>()
  for (const st of source.statements) {
    if (ts.isFunctionDeclaration(st) && st.name) functions.set(st.name.text, st)
    if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer) functions.set(d.name.text, d.initializer)
  }
  const used = (n: TypeScript.Node): Set<string> => {
    const out = new Set<string>()
    const visit = (m: TypeScript.Node) => {
      if ((ts.isJsxOpeningElement(m) || ts.isJsxSelfClosingElement(m)) && ts.isIdentifier(m.tagName)) out.add(m.tagName.text)
      if (ts.isCallExpression(m) && ts.isIdentifier(m.expression)) out.add(m.expression.text)
      ts.forEachChild(m, visit)
    }
    visit(n)
    return out
  }
  // For each slotted element: the functions its slots' content reaches.
  const reach = new Map<string, Set<string>>()
  const collect = (n: TypeScript.Node) => {
    const slot = slotOf(n)
    const id = slot ? elementOf(slot) : null
    if (slot && id) {
      const seen = reach.get(id) ?? new Set<string>()
      const queue = [...used(n)]
      while (queue.length) {
        const name = queue.pop()!
        if (seen.has(name) || !functions.has(name)) continue
        seen.add(name)
        queue.push(...used(functions.get(name)!))
      }
      reach.set(id, seen)
    }
    ts.forEachChild(n, collect)
  }
  collect(source)
  const topFunction = (n: TypeScript.Node): string | null => {
    let at: TypeScript.Node | undefined = n
    while (at && at.parent !== source) at = at.parent
    if (!at) return null
    if (ts.isFunctionDeclaration(at) && at.name) return at.name.text
    if (ts.isVariableStatement(at)) {
      const d = at.declarationList.declarations[0]
      return ts.isIdentifier(d.name) ? d.name.text : null
    }
    return null
  }
  const insideSlot = (n: TypeScript.Node, id: string) => {
    for (let at = n.parent; at; at = at.parent) {
      const slot = slotOf(at)
      if (slot && elementOf(slot) === id) return true
    }
    return false
  }
  const marks: Array<{ id: string; line: number }> = []
  // A function a slot reaches is reached only through it: no other caller in the file, and not exported.
  const references = (name: string): TypeScript.Node[] => {
    const out: TypeScript.Node[] = []
    const visit = (m: TypeScript.Node) => {
      if ((ts.isJsxOpeningElement(m) || ts.isJsxSelfClosingElement(m)) && ts.isIdentifier(m.tagName) && m.tagName.text === name) out.push(m)
      if (ts.isCallExpression(m) && ts.isIdentifier(m.expression) && m.expression.text === name) out.push(m)
      ts.forEachChild(m, visit)
    }
    visit(source)
    return out
  }
  const exported = (name: string) => {
    const node = functions.get(name)
    const statement = node && (ts.isFunctionDeclaration(node) ? node : node.parent?.parent?.parent)
    return !!statement && ts.canHaveModifiers(statement) && (ts.getModifiers(statement) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
  }
  const marksIn = (n: TypeScript.Node, id: string): boolean => {
    let found = false
    const visit = (m: TypeScript.Node) => {
      if (ts.isCallExpression(m) && ts.isIdentifier(m.expression) && m.expression.text === 'boardElement' && m.arguments[0] && ts.isStringLiteralLike(m.arguments[0]) && m.arguments[0].text === id) found = true
      if (ts.isJsxAttribute(m) && m.name.getText() === 'data-board-element' && m.initializer && ts.isStringLiteral(m.initializer) && m.initializer.text === id) found = true
      if (!found) ts.forEachChild(m, visit)
    }
    visit(n)
    return found
  }
  for (const [id, names] of reach) {
    // The reached functions that lead to a mark of this element (shared helpers such as a heading do not).
    const carrying = new Set([...names].filter((name) => marksIn(functions.get(name)!, id)))
    for (let grew = true; grew; ) {
      grew = false
      for (const name of names) {
        if (!carrying.has(name) && [...used(functions.get(name)!)].some((u) => carrying.has(u))) {
          carrying.add(name)
          grew = true
        }
      }
    }
    for (const name of carrying) {
      const stray = references(name).filter((ref) => !insideSlot(ref, id) && !names.has(topFunction(ref) ?? ''))
      if (exported(name) || stray.length > 0) marks.push({ id: `${id} via ${name}`, line: source.getLineAndCharacterOfPosition((stray[0] ?? functions.get(name)!).getStart()).line + 1 })
    }
  }
  const visit = (n: TypeScript.Node) => {
    let id: string | null = null
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'boardElement' && n.arguments[0]) {
      id = ts.isStringLiteralLike(n.arguments[0]) ? n.arguments[0].text : `{${n.arguments[0].getText()}}`
    }
    if (ts.isJsxAttribute(n) && n.name.getText() === 'data-board-element' && n.initializer) {
      id = ts.isStringLiteral(n.initializer) ? n.initializer.text : ts.isJsxExpression(n.initializer) && n.initializer.expression ? `{${n.initializer.expression.getText()}}` : null
    }
    if (id) {
      const fn = topFunction(n)
      const reached = insideSlot(n, id) || (fn !== null && (reach.get(id)?.has(fn) ?? false))
      if (!reached) marks.push({ id, line: source.getLineAndCharacterOfPosition(n.getStart()).line + 1 })
    }
    ts.forEachChild(n, visit)
  }
  visit(source)
  return marks
}

test('a composer element with a served link draws its content only through its BoardSlot, so an unserved link cannot draw it', () => {
  const files = [...walk('components/model-lab/composer', /\.tsx$/), 'components/model-lab/Composer.tsx']
  const linked = new Set(COMPOSER_PAGES.flatMap((page) => BOARD_ELEMENTS[page]).filter((e) => e.served && !('none' in e.served)).map((e) => e.id))
  // Drawn without its link on purpose: a waiting state that asks for an input, not served content.
  // Or a frame of words served elsewhere whose own parts each sit in a slot of their own.
  const WAITING: Readonly<Record<string, string>> = {
    'composer-target.classes': 'no job chosen: an empty state asking for one (ENG-890 U6)',
    'composer-review.run-context': 'the quote\'s "this run makes N"; tried and lands-in are each slotted (context.tried, context.next_run)',
    'composer-job.job-decides': 'the served job names and report chips; each fact cell and head is slotted (job.facts:<job>, job.facts)',
  }
  const found = files.flatMap((file) => unslottedMarks(file).map((m) => ({ ...m, file })))
  for (const { id, line, file } of found) {
    // A mark whose id is an expression (a settings row) must sit inside a slot for that same expression.
    assert.ok(!linked.has(id.split(' via ')[0]) || id in WAITING, `${file}:${line}: ${id} draws content outside its BoardSlot`)
    assert.ok(!id.startsWith('{'), `${file}:${line}: ${id} marks an element outside a BoardSlot for it`)
  }
  // Every element listed in ENG-975 is now drawn through its slot, and each id is in the sources.
  const sources = files.map(readRepoFile).join('\n')
  for (const id of ['composer-review.report-shows', 'composer-review.round-trip', 'composer-rules.positions', 'composer-model.how-tested', 'composer-model.testing-fields', 'composer-model.model-cards', 'composer-features.selected-features', 'composer-target.beats-by', 'composer-job.job-decides']) {
    assert.ok(linked.has(id), `${id} has a served link`)
    assert.ok(sources.includes(`'${id}'`) || sources.includes(`"${id}"`), `${id} is drawn in the composer`)
  }
  // The rule bites: content marked outside its slot, or in a function no slot of its element reaches.
  const bite = (code: string) => unslottedMarks('bite.tsx', code)
  assert.deepEqual(bite(`export function A() { return <div {...boardElement('composer-review.round-trip')} /> }`).map((m) => m.id), ['composer-review.round-trip'])
  assert.deepEqual(bite(`export function A() { return <BoardSlot element="composer-review.round-trip" placeholder={p}>{() => <B />}</BoardSlot> }\nfunction B() { return <C /> }\nfunction C() { return <div {...boardElement('composer-review.round-trip')} /> }`), [])
  assert.deepEqual(bite(`export function A() { return <BoardSlot element="composer-review.report-shows" placeholder={p}>{() => <B />}</BoardSlot> }\nfunction B() { return <div data-board-element="composer-review.round-trip" /> }`).map((m) => m.id), ['composer-review.round-trip'])
  assert.deepEqual(bite(`export function A({ e }) { return <div data-board-element={e} /> }`).map((m) => m.id), ['{e}'])
  // A second way in to the slotted content (another caller, or an export) is refused too.
  const slotted = `export function A() { return <BoardSlot element="composer-review.round-trip" placeholder={p}>{() => <B />}</BoardSlot> }\nfunction B() { return <div {...boardElement('composer-review.round-trip')} /> }`
  assert.deepEqual(bite(`${slotted}\nexport function D() { return <B /> }`).map((m) => m.id), ['composer-review.round-trip via B'])
  assert.deepEqual(bite(slotted.replace('function B', 'export function B')).map((m) => m.id), ['composer-review.round-trip via B'])
})
