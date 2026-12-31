import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { OUTSIDE_HOSTS, companyAt } from '../e2e/fixtures/outside-hosts'
import { LEGAL_TOKENS, readLegalEntity } from '../lib/legal/entity'
import { researchDisclosure } from '../lib/legal/research'
import {
  LEGAL_DOCUMENTS, fillLegalText, legalIsSearchable, legalPath, legalStrings, openLegalDocuments, printsIdentity, searchableLegalPaths, type LegalBody,
} from '../lib/legal'
import { visibleStrings, walk } from './copy-scan'
import { numbersIn, passagesBySection, without } from './legal-numbers'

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

/** Words that hold a number in one language and rightly none in the other. Each one must still need its place here. */
const IN_ONE_LANGUAGE: readonly { document: string; section: string; words: string; en: readonly string[]; pt: readonly string[]; why: string }[] = [
  { document: 'cookies', section: 'what-we-do-not-use', words: 'Se um dia quisermos', en: [], pt: ['1 day'], why: 'it means “if we ever want to”' },
  { document: 'disclosures', section: 'dates-and-updates', words: 'a ordem de um dia anterior', en: [], pt: ['1 day'], why: 'it means “the order of an earlier day”' },
]

/** Both texts say the same numbers in the same order, so that two periods that changed places are seen as well. */
const sameNumbers = (en: string, pt: string, except: { en: readonly string[]; pt: readonly string[] } = { en: [], pt: [] }) =>
  JSON.stringify(without(numbersIn(en, 'en'), except.en)) === JSON.stringify(without(numbersIn(pt, 'pt'), except.pt))

test('each section says the same numbers in Portuguese and in English', () => {
  const problems: string[] = []
  const needed = new Set<(typeof IN_ONE_LANGUAGE)[number]>()
  for (const { document, version, name } of versions) {
    if (!version.pt) continue
    const portuguese = new Map(passagesBySection(version.pt).map(({ id, passages }) => [id, passages]))
    for (const { id, passages } of passagesBySection(version)) {
      for (const [index, passage] of passages.entries()) {
        const translation = portuguese.get(id)?.[index] ?? ''
        if (sameNumbers(passage, translation)) continue
        const exception = IN_ONE_LANGUAGE.find((entry) => entry.document === document.slug && entry.section === id
          && (passage.includes(entry.words) || translation.includes(entry.words)) && sameNumbers(passage, translation, entry))
        if (exception) needed.add(exception)
        else problems.push(`${name}, section "${id}": “${passage.slice(0, 80)}…”\n  English:    ${numbersIn(passage, 'en').join(', ') || 'none'}\n  Portuguese: ${numbersIn(translation, 'pt').join(', ') || 'none'}`)
      }
    }
  }
  assert.equal(problems.length, 0, `\n${problems.join('\n')}\nCorrect the wrong text in lib/legal/documents/. If both are right, list the place in IN_ONE_LANGUAGE with the reason.`)
  for (const entry of IN_ONE_LANGUAGE) assert.ok(needed.has(entry), `${entry.document}, section "${entry.section}" no longer needs its exception for “${entry.words}”`)
})

test('a number reads the same however each language writes it', () => {
  const same: readonly (readonly [en: string, pt: string, numbers: readonly string[]])[] = [
    ['within 15 working days, or 30 days', 'no prazo de 15 dias úteis, ou de 30 dias', ['15 working days', '30 days']],
    ['within one month; two more months', 'no prazo de um mês; mais dois meses', ['1 month', '2 months']],
    ['the two ways, all four and twenty-one others', 'as duas formas, as quatro e vinte e uma outras', ['2', '4', '21']],
    ['up to €5,000, €3.99 a month', 'até 5000 €, 3,99 € por mês', ['5000 euros', '3.99 euros']],
    ['5,000 euros and 1,250.50 euros', '5 000 € e 1.250,50 €', ['5000 euros', '1250.5 euros']],
    ['€5,000, at least 30\u00a0days', '5\u202f000\u00a0€, pelo menos 30\u00a0dias', ['5000 euros', '30 days']],
    ['23% or 6.5 per cent', '23 % ou 6,5 por cento', ['23%', '6.5%']],
    ['1 January 2027, June 30, 2028 and March 2029', '1 de janeiro de 2027, 30 de junho de 2028 e março de 2029', ['2027-01-01', '2028-06-30', '2029-03']],
    ['You must be 18 or over; aged 18 or over; under 18', '18 anos ou mais; 18 anos ou mais; menos de 18 anos', ['18 years', '18 years', '18 years']],
    ['article 75(2)(w), article 4 of Directive (EU) 2019/790', 'artigo 75.º, n.º 2, alínea w), artigo 4.º da Diretiva (UE) 2019/790', ['article 75(2)(w)', 'article 4', '2019/790']],
    ['Decree-Law 84/2021 and Directive 2011/83/EU', 'Decreto-Lei n.º 84/2021 e Diretiva 2011/83/UE', ['84/2021', '2011/83']],
    ['at least once a year, once a quarter, 8 times in 10', 'pelo menos uma vez por ano, uma vez por trimestre, 8 vezes em cada 10', ['1 time a year', '1 time a quarter', '8 times', '10']],
    ['at least one of them, half of the others', 'pelo menos uma delas, metade das outras', ['at least 1', 'half']],
    ['“Higher than 480 of 600”', '«Higher than 480 of 600» (mais alto do que 480 de 600)', ['480', '600']],
    // No numbers: an article, a pronoun, "once" for "as soon as", a rate, an address and a name in code.
    ['only once you accept; each one; an hour or a day; [link](/a#30) `v1`', 'só depois de aceitares; cada um; uma empresa; numa hora ou num dia; [ligação](/pt/a#30) `v1`', []],
  ]
  for (const [en, pt, numbers] of same) {
    assert.deepEqual(numbersIn(en, 'en'), numbers, en)
    assert.deepEqual(numbersIn(pt, 'pt'), numbers, pt)
  }
  // A translation that changes the number of the label it explains is still seen.
  assert.deepEqual(numbersIn('«Higher than 480 of 600» (mais alto do que 480 de 500)', 'pt'), ['480', '600', '480', '500'])
  assert.deepEqual(without(['30 days', '30 days', '7 days'], ['30 days']), ['30 days', '7 days'])
  // The same numbers in another order say something else.
  assert.ok(sameNumbers('24 months after the last message; 3 years for requests', '24 meses depois da última mensagem; 3 anos para pedidos'))
  assert.ok(!sameNumbers('24 months after the last message; 3 years for requests', '3 anos depois da última mensagem; 24 meses para pedidos'))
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

test('the browser test lets pages contact the companies that the Privacy text names, and no other', () => {
  const privacy = LEGAL_DOCUMENTS.find(({ slug }) => slug === 'privacy')
  for (const version of privacy?.versions ?? []) {
    for (const body of [version, version.pt]) {
      const table = body?.sections.find(({ id }) => id === 'who-receives-data')?.blocks.find((block) => block.kind === 'table')
      assert.ok(table?.kind === 'table', `privacy ${version.version} has no table of the companies that receive data`)
      assert.deepEqual(Object.keys(OUTSIDE_HOSTS).sort(), table.rows.map(([company]) => company).sort(), 'e2e/fixtures/outside-hosts.ts and the Privacy table name the same companies')
    }
  }
  // The table says that Vercel hosts the site and Google holds the mailbox: a page asks neither for anything at an address of theirs.
  for (const company of ['Vercel Inc.', 'Google Ireland Limited']) assert.deepEqual(OUTSIDE_HOSTS[company], [], `the Privacy text gives ${company} no part in what a page loads from outside the site`)
  assert.equal(companyAt('clerk.vesconte.com'), 'Clerk, Inc.')
  assert.equal(companyAt('example.clerk.accounts.dev'), 'Clerk, Inc.')
  assert.equal(companyAt('challenges.cloudflare.com'), 'Cloudflare, Inc.')
  for (const host of ['fonts.googleapis.com', 'us.i.posthog.com', 'vesconte.com', 'notclerk.vesconte.com', 'clerk.vesconte.com.example.com']) assert.equal(companyAt(host), null, host)
})

/** Outside hosts written in the code that no page contacts. Each one must still be there. */
const NOT_CONTACTED: Readonly<Record<string, string>> = {
  'components/arrival/mark.ts www.w3.org': 'the name of a format',
  'components/assistant/chat-bridge.ts openrouter.ai': 'a page the reader opens',
  'components/assistant/chat-bridge.ts www.sec.gov': 'a link the reader opens',
  'components/assistant/frame/document.ts openrouter.ai': 'the reader’s own account there, which they connect: the chat’s frame asks it, no page of the site does',
  'components/assistant/frame/dom.ts www.w3.org': 'the name of a format',
  'components/assistant/frame/openrouter.ts openrouter.ai': 'the reader’s own account there, which they connect: the chat’s frame asks it, no page of the site does',
  'components/marketing/home/Caption.tsx www.openstreetmap.org': 'a link the reader opens',
  'components/marketing/home/sources/drawings.tsx opendatacommons.org': 'a link the reader opens',
  'components/marketing/home/sources/drawings.tsx docs.overturemaps.org': 'a link the reader opens',
  'components/marketing/home/sources/drawings.tsx registry.opendata.aws': 'a link the reader opens',
  'components/marketing/home/sources/drawings.tsx www.usgs.gov': 'a link the reader opens',
  'components/marketing/home/sources/drawings.tsx www.mlit.go.jp': 'a link the reader opens',
  'components/marketing/home/sources/drawings.tsx data.seoul.go.kr': 'a link the reader opens',
  'components/marketing/home/sources/drawings.tsx doi.org': 'a link the reader opens',
  'components/marketing/home/sources/drawings.tsx portal.csdi.gov.hk': 'a link the reader opens',
  'components/marketing/home/sources/drawings.tsx data.gov.hk': 'a link the reader opens',
  'components/marketing/home/sources/drawings.tsx sites.research.google': 'a link the reader opens',
  'components/marketing/home/sources/drawings.tsx geoservices.ign.fr': 'a link the reader opens',
  'components/marketing/home/sources/drawings.tsx www.etalab.gouv.fr': 'a link the reader opens',
  'components/marketing/home/sources/drawings.tsx openn.library.upenn.edu': 'a link the reader opens',
  'components/marketing/home/sources/drawings.tsx creativecommons.org': 'a link the reader opens',
  'components/marketing/home/sources/links.tsx www.openstreetmap.org': 'a link the reader opens',
  'components/marketing/home/sources/links.tsx creativecommons.org': 'a link the reader opens',
  'components/marketing/home/sources/links.tsx s2.q4cdn.com': 'a link the reader opens',
  'lib/assistant/connection.ts openrouter.ai': 'a link the reader opens',
  'lib/assistant/tools-client.ts vesconte.com': 'the site itself',
  'lib/assistant/tools-client.ts www.vesconte.com': 'the site itself',
  'lib/faq-content.ts schema.org': 'the name of a vocabulary',
  'lib/finance.ts internal.invalid': 'completes a relative address; no such host exists',
  'lib/instruments/outlines.ts creativecommons.org': 'a link the reader opens',
  'lib/instruments/outlines.ts www.naturalearthdata.com': 'a link the reader opens',
  'lib/instruments/outlines.ts data.statistik.gv.at': 'a link the reader opens',
  'lib/instruments/outlines.ts statbel.fgov.be': 'a link the reader opens',
  'lib/instruments/outlines.ts www.bkg.bund.de': 'a link the reader opens',
  'lib/instruments/outlines.ts www.govdata.de': 'a link the reader opens',
  'lib/instruments/outlines.ts sgx.geodatenzentrum.de': 'a link the reader opens',
  'lib/instruments/outlines.ts stat.fi': 'a link the reader opens',
  'lib/instruments/outlines.ts data-osi.opendata.arcgis.com': 'a link the reader opens',
  'lib/instruments/outlines.ts www.ons.gov.uk': 'a link the reader opens',
  'lib/instruments/outlines.ts www.nationalarchives.gov.uk': 'a link the reader opens',
  'lib/instruments/outlines.ts www.istat.it': 'a link the reader opens',
  'lib/instruments/outlines.ts www.pdok.nl': 'a link the reader opens',
  'lib/instruments/outlines.ts www.kartverket.no': 'a link the reader opens',
  'lib/instruments/outlines.ts www.dgterritorio.gov.pt': 'a link the reader opens',
  'lib/legal/page-words.ts www.livroreclamacoes.pt': 'a link the reader opens',
  'lib/qa/account-sample.ts www.w3.org': 'the name of a format',
}

test('the code writes the address of no outside host that the Privacy text does not name', () => {
  // The browser test opens a few pages. This reads all the code that can reach the browser, for hosts written out in full.
  const files = [...['app', 'components', 'hooks', 'lib'].flatMap((root) => walk(root, /\.tsx?$/)), 'instrumentation-client.ts']
  const found = new Set(files.flatMap((file) => visibleStrings(file).flatMap(({ text }) =>
    // A link inside a legal text is opened by the reader.
    [...text.replace(/\]\([^)]*\)/g, ']').matchAll(/(?:\b(?:https?|wss?):|^)\/\/([\w-]+(?:\.[\w-]+)+)/gi)].map(([, host]) => `${file} ${host.toLowerCase()}`))))
  assert.deepEqual([...found].filter((place) => !NOT_CONTACTED[place] && companyAt(place.split(' ').at(-1)!) === null), [], 'the Privacy text names no company for these hosts')
  for (const place of Object.keys(NOT_CONTACTED)) assert.ok(found.has(place), `${place} is gone: take it out of NOT_CONTACTED`)
})
