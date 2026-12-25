import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { LEGAL_TOKENS, readLegalEntity } from '../lib/legal/entity'
import { researchDisclosure } from '../lib/legal/research'
import {
  LEGAL_DOCUMENTS, fillLegalText, legalIsSearchable, legalPath, legalStrings, openLegalDocuments, printsIdentity, searchableLegalPaths, type LegalBody,
} from '../lib/legal'

// Made-up details: the real ones never appear in this repository.
const OPERATOR = {
  LEGAL_OPERATOR_NAME: 'Example Operator',
  LEGAL_OPERATOR_FORM: 'Example form',
  LEGAL_OPERATOR_TAX_ID: '000000000',
  LEGAL_OPERATOR_ADDRESS: '1 Example Street, Example Town',
  LEGAL_OPERATOR_REGISTRY: 'Não tem | None',
  LEGAL_DISPUTE_CENTRE: 'Example Centre',
}
const PHONE = { LEGAL_OPERATOR_PHONE: '+351 000 000 000' }
const PRODUCTION = { VERCEL_ENV: 'production' }
const versions = LEGAL_DOCUMENTS.flatMap((document) => document.versions.map((version) => ({ document, version, name: `${document.slug} ${version.version}` })))
const published = versions.filter(({ version }) => version.status === 'published')

test('section ids are unique, safe in an address and clear of the page\'s own', () => {
  for (const { version, name } of versions) {
    const ids = version.sections.map(({ id }) => id)
    assert.equal(new Set(ids).size, ids.length, name)
    for (const id of ids) {
      assert.match(id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, name)
      assert.ok(!['in-short', 'site-header-menu', 'site-header-search'].includes(id), `${name}: ${id}`)
    }
  }
  assert.equal(new Set(LEGAL_DOCUMENTS.map(({ slug }) => slug)).size, LEGAL_DOCUMENTS.length)
})

test('every token has a value and every table row fills its columns', () => {
  for (const { version, name } of versions) {
    for (const text of legalStrings(version)) assert.doesNotThrow(() => fillLegalText(text, LEGAL_TOKENS), name)
    for (const block of version.sections.flatMap(({ blocks }) => blocks)) {
      if (block.kind === 'table') for (const row of block.rows) assert.equal(row.length, block.head.length, `${name}: ${row[0]}`)
    }
  }
  assert.throws(() => fillLegalText('{operater}', LEGAL_TOKENS), /Unknown token/)
})

test('links inside the documents lead to a document, a section or a page that exists', () => {
  const sections = new Map(LEGAL_DOCUMENTS.map((document) => [legalPath(document.slug), document.versions[0].sections.map(({ id }) => id)]))
  for (const { version, name } of versions) {
    for (const [, href] of legalStrings(version).join('\n').matchAll(/\]\(([^)]+)\)/g)) {
      if (/^(mailto:|https:\/\/)/.test(href)) continue
      const [path, id] = href.split('#')
      if (path === '') assert.ok(version.sections.some((section) => section.id === id), `${name}: ${href}`)
      else if (path.startsWith('/legal/')) {
        assert.ok(sections.has(path), `${name}: ${href}`)
        if (id) assert.ok(sections.get(path)?.includes(id), `${name}: ${href}`)
      } else assert.ok(['/legal', '/account', '/faq', '/pricing', '/product'].includes(path), `${name}: ${href}`)
    }
  }
})

test('a published version has a date, no blanks, and a text that never changes', () => {
  const hashes = JSON.parse(readFileSync('tests/fixtures/legal-published.json', 'utf8')) as Record<string, string>
  for (const { version, name } of published) {
    assert.match(version.effectiveDate ?? '', /^\d{4}-\d{2}-\d{2}$/, name)
    // The site opens the newest published version at once, so one is published only on the day it starts.
    assert.ok((version.effectiveDate ?? '') <= new Date().toISOString().slice(0, 10), `${name} is dated in the future`)
    assert.doesNotMatch(legalStrings(version).join('\n'), /\b(TODO|TBD|TBC|FIXME)\b|\[[^\]]*\](?!\()/, name)
    // Readers agreed to, or were told, these exact words. To change them, add a new version.
    assert.equal(hashes[name], createHash('sha256').update(JSON.stringify(version)).digest('hex'), `${name} changed after it was published`)
  }
  assert.deepEqual(Object.keys(hashes).sort(), published.map(({ name }) => name).sort())
})

test('production opens a document only when it is published and the operator is known', () => {
  assert.deepEqual(openLegalDocuments(PRODUCTION), [])
  const open = openLegalDocuments({ ...PRODUCTION, ...OPERATOR })
  assert.deepEqual(open.map(({ slug }) => slug), LEGAL_DOCUMENTS.filter(({ versions: all }) => all.some(({ status }) => status === 'published')).map(({ slug }) => slug))
  assert.ok(open.every(({ draft }) => !draft))
  for (const variable of Object.keys(OPERATOR)) {
    assert.deepEqual(openLegalDocuments({ ...PRODUCTION, ...OPERATOR, [variable]: '  ' }), [], variable)
  }
  assert.deepEqual(readLegalEntity({}), { missing: Object.keys(OPERATOR) })
})

test('a line that needs an absent optional detail is left out', () => {
  const page = (env: Record<string, string>) => JSON.stringify(openLegalDocuments({ ...OPERATOR, ...env }))
  const without = page({})
  assert.doesNotMatch(without, /Phone|mobile network/)
  assert.doesNotMatch(without, /\{[a-zA-Z]+\}/)
  assert.match(page(PHONE), /\+351 000 000 000 \(call to the Portuguese national mobile network\)/)
})

test('a detail written in both languages shows one of them on each page', () => {
  const page = (language: 'en' | 'pt') => JSON.stringify(openLegalDocuments(OPERATOR, language))
  assert.match(page('en'), /"Business registry","None"/)
  assert.match(page('pt'), /"Registo comercial","Não tem"/)
  for (const language of ['en', 'pt'] as const) assert.match(page(language), /Example Centre/, 'a detail in one language is on both')
})

test('the Portuguese text matches the English one, section by section', () => {
  const shape = (body: LegalBody) => body.sections.map(({ id, blocks }) => [id, blocks.map((block) => {
    if (block.kind === 'text') return 'text'
    return block.kind === 'list' ? `list ${block.items.length}` : `table ${block.head.length}x${block.rows.length}`
  })])
  const details = (body: LegalBody) => [...legalStrings(body).join('\n').matchAll(/\{[a-zA-Z]+\}|`[^`]+`|\]\([^)]+\)/g)].map(([match]) => match.replace('(/pt/', '(/')).sort()
  for (const { version, name } of versions) {
    if (!version.pt) continue
    assert.deepEqual(shape(version.pt), shape(version), name)
    assert.equal(version.pt.summary.length, version.summary.length, name)
    assert.deepEqual(details(version.pt), details(version), `${name}: same links, names and details`)
    assert.doesNotMatch(legalStrings(version.pt).join('\n'), /\]\(\/legal/, `${name}: a Portuguese page links to Portuguese pages`)
  }
  for (const { version, name } of published) assert.ok(version.pt, `${name} needs its Portuguese text`)
})

test('a preview opens every document and marks it as a draft', () => {
  const open = openLegalDocuments({ VERCEL_ENV: 'preview' })
  assert.equal(open.length, LEGAL_DOCUMENTS.length)
  assert.ok(open.every(({ draft }) => draft))
  assert.ok(JSON.stringify(open).includes(LEGAL_TOKENS.operator), 'a stand-in shows where the name goes')
})

test('the address and the tax number are on the legal notice alone', () => {
  for (const { document, version, name } of versions) {
    if (document.slug !== 'notice') assert.doesNotMatch(legalStrings(version).join('\n'), /\{(address|taxId|registry|phone)\}/, name)
  }
})

test('a document that identifies a person stays out of search engines', () => {
  const env = { ...PRODUCTION, ...OPERATOR }
  assert.equal(legalIsSearchable('notice', env), false)
  for (const path of searchableLegalPaths(env).filter((path) => path !== '/legal')) {
    const document = LEGAL_DOCUMENTS.find(({ slug }) => legalPath(slug) === path)
    assert.ok(document && document.versions.filter(({ status }) => status === 'published').every((version) => !printsIdentity(version)), path)
  }
  assert.deepEqual(searchableLegalPaths(PRODUCTION), [])
  assert.match(readFileSync('components/legal/legal-pages.tsx', 'utf8'), /legalIsSearchable\(slug\) \? \{\} : \{ robots: \{ index: false/)
})

test('a ranking names the person responsible only when the disclosures page is open', () => {
  const author = { LEGAL_RESEARCH_AUTHOR: 'Autor de exemplo, função | Example Author, example role' }
  const open = openLegalDocuments({ ...PRODUCTION, ...OPERATOR }).some(({ slug }) => slug === 'disclosures')
  assert.deepEqual(researchDisclosure({ ...PRODUCTION, ...author }), { author: null, href: null })
  assert.deepEqual(researchDisclosure({ ...PRODUCTION, ...OPERATOR, ...author }), open
    ? { author: 'Example Author, example role', href: '/legal/disclosures' }
    : { author: null, href: null })
  assert.deepEqual(researchDisclosure({ VERCEL_ENV: 'preview' }), { author: null, href: '/legal/disclosures' })
})

test('the operator\'s details are read in one server file', () => {
  const files = ['app', 'components', 'lib'].flatMap((root) => readdirSync(root, { recursive: true, encoding: 'utf8' }).map((path) => join(root, path)))
    .filter((path) => /\.tsx?$/.test(path))
  const readers = files.filter((path) => readFileSync(path, 'utf8').match(/LEGAL_(OPERATOR|RESEARCH|DISPUTE)_/))
  assert.deepEqual(readers, [join('lib', 'legal', 'entity.ts')])
  // A client file that imports the documents would ship them, tokens included, to every browser.
  const client = files.filter((path) => /^['"]use client['"]/.test(readFileSync(path, 'utf8')) && /^import (?!type )[^\n]*from ['"][^'"]*\/legal(\/(index|entity|research|documents\/[a-z-]+))?['"]/m.test(readFileSync(path, 'utf8')))
  assert.deepEqual(client, [])
})

test('the wording promises nothing the site cannot keep', () => {
  for (const { version, name } of versions) {
    const text = legalStrings(version).join('\n')
    // Using a site is not consent, and the EU's online dispute platform closed in 2025.
    assert.doesNotMatch(text, /by (using|browsing|visiting|continuing)[^.]{0,60}\b(agree|consent|accept)/i, name)
    assert.doesNotMatch(text, /ec\.europa\.eu\/(consumers\/)?odr/i, name)
    assert.doesNotMatch(text, /\b(we take your privacy seriously|100% secure|bank-level|completely anonymous|licensed data|real[- ]time)\b/i, name)
  }
})
