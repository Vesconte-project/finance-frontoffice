import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { BUTTONS } from '../components/assistant/frame/copy'
import { stateGalleryEnabled } from '../lib/qa/state-gallery'
import { STATE_COPY, stateCopy, type StateCopy, type StateId } from '../lib/state-copy'
import { isProse, phrases, readRepoFile, scanCopy, sentences, walk, words, type FileCopy } from './copy-scan'

/*
 * Site-wide copy lint: the founder's copy budgets of 2026-11-30, the banned
 * phrases, and the rule that every invite, locked, error and empty state is a
 * PromptPanel whose words come from lib/state-copy.ts.
 * The rules are written out in docs/design/design-system.md, "Copy" and "States".
 *
 * Offences that were already on main when the lint arrived are counted per file
 * in tests/fixtures/copy-lint-baseline.json. A file may never have more than its
 * baseline; when a page is fixed, lower its count (or remove it) in the same
 * change. Set COPY_LINT_REPORT=<path> to write every finding as JSON.
 */

// Internal and self-justifying language (decision 1): never on screen.
const INTERNAL = /\b(scorecard readings?|platform|cron|fixtures?|rebuilt|rebuilding|bolted( onto)?|rather than|stand behind|we do not|we don['’]t|canonical|payload|endpoints?|dataset|pipeline|backend|finance-backend|ENG-\d+|REQ-\d+)\b/i
// Apology and filler: never anywhere.
const APOLOGY = /\b(sorry|oops|uh-oh|unfortunately|please)\b/i
// Words that mean a state is being drawn: they belong in the catalog only.
const STATE_SIGNS = /\b(did(n['’]t| not) (load|arrive|finish)|could(n['’]t| not) (load|be loaded|update|reach|read|finish)|(temporarily |currently )?unavailable|not available|failed to load|went wrong|unexpected error|no (results|data|matches) (yet|found)|nothing (yet|here|saved)|not (published|ready|open) yet)\b/i
// A component that draws a state of its own instead of PromptPanel.
const STATE_COMPONENT = /(Empty|Unavailable|Unpublished|Locked|Problem|Upsell|Callout|Error(State|Fallback|Page|Panel))/
// `LockedBody` is a block's own shape without its values, not a state panel: the founder asked for a
// locked block drawn at full size, as the boards draw it (FV-37); it shows no state words of its own.
const ALLOWED_STATE_COMPONENTS = new Set(['PromptPanel', 'BeingBuilt', 'BeingBuiltBadge', 'BeingBuiltCell', 'BeingBuiltHead', 'LockedBody'])
// The legacy state components; importing one builds a state without PromptPanel.
// The Model Lab's `Problem` left this list when it became a PromptPanel caller with
// catalog words (2026-12-01); the test 'the Model Lab error prompt...' below holds it.
const STATE_IMPORTS = /\/(EmptyState|RouteErrorFallback|ResearchUnavailable|PremiumPreviewCallout|AtlasUpsell|PickLockedRows|LifecycleUnavailable)$/

const SENTENCE_WORDS = 20
const PROSE_WORDS = 40
const TITLE_WORDS = 4
const BUTTON_WORDS = 3

const BASELINE_PATH = 'tests/fixtures/copy-lint-baseline.json'

// Files that are not seen by readers, or are already covered elsewhere.
const NOT_SCANNED = [
  /^app\/api\//,
  /^app\/.*\/(route|sitemap|robots|manifest|opengraph-image|icon)\.tsx?$/,
  /\.test\.tsx?$/,
]

/** Words kept apart from the components that draw them. */
const WORD_FILES = ['lib/assistant-copy.ts', 'lib/assistant/openrouter.ts', 'components/assistant/frame/copy.ts']

export const SCANNED = [...walk('app', /\.tsx$/), ...walk('components', /\.tsx$/), ...WORD_FILES]
  .filter((file) => !NOT_SCANNED.some((pattern) => pattern.test(file)))
  .sort()

type Finding = { rule: string; file: string; line: number; text: string }

function lintFile(copy: FileCopy): Finding[] {
  const findings: Finding[] = []
  const add = (rule: string, line: number, text: string) => findings.push({ rule, file: copy.file, line, text: text.slice(0, 120) })
  const prose = copy.strings.filter(isProse)

  for (const entry of prose) {
    if (INTERNAL.test(entry.text)) add('internal-language', entry.line, entry.text)
    if (APOLOGY.test(entry.text)) add('apology', entry.line, entry.text)
    // A one-word marker in a value cell ("Unavailable") is a missing value, not a state.
    if (STATE_SIGNS.test(entry.text) && words(entry.text).length > 1) add('state-outside-catalog', entry.line, entry.text)
    const long = sentences(entry.text).find((sentence) => words(sentence).length > SENTENCE_WORDS)
    if (long) add('sentence-over-20-words', entry.line, long)
    if (words(entry.text).length > PROSE_WORDS && sentences(entry.text).length > 1) add('prose-over-40-words', entry.line, entry.text)
  }
  for (const title of copy.pageTitles) {
    if (words(title.text).length > TITLE_WORDS) add('page-title-over-4-words', title.line, title.text)
  }
  for (const lede of copy.ledes) add('page-lede', lede.line, lede.text)
  for (const button of copy.buttons) {
    if (words(button.text).length > BUTTON_WORDS) add('button-over-3-words', button.line, button.text)
  }
  for (const specifier of copy.imports) {
    if (STATE_IMPORTS.test(specifier)) add('state-without-prompt-panel', 0, `imports ${specifier}`)
  }
  for (const component of copy.components) {
    if (STATE_COMPONENT.test(component.name) && !ALLOWED_STATE_COMPONENTS.has(component.name)) add('state-without-prompt-panel', component.line, `declares ${component.name}`)
  }
  if (copy.promptPanels.length > 0 && !copy.imports.includes('@/lib/state-copy')) {
    for (const line of copy.promptPanels) add('prompt-panel-copy-outside-catalog', line, 'PromptPanel copy is written in place')
  }
  return findings
}

export function lintSite(files: readonly string[] = SCANNED): Finding[] {
  return files.flatMap((file) => lintFile(scanCopy(file)))
}

type Baseline = Record<string, Record<string, number>>

function countByRuleAndFile(findings: readonly Finding[]): Baseline {
  const counts: Baseline = {}
  for (const finding of findings) {
    counts[finding.rule] ??= {}
    counts[finding.rule][finding.file] = (counts[finding.rule][finding.file] ?? 0) + 1
  }
  return counts
}

const findings = lintSite()

if (process.env.COPY_LINT_REPORT) {
  fs.mkdirSync(path.dirname(process.env.COPY_LINT_REPORT), { recursive: true })
  fs.writeFileSync(process.env.COPY_LINT_REPORT, JSON.stringify({ counts: countByRuleAndFile(findings), findings }, null, 2))
}

test('no page adds copy that breaks the budgets, the banned phrases or the state rule', () => {
  const baseline = JSON.parse(readRepoFile(BASELINE_PATH)) as Baseline
  const counts = countByRuleAndFile(findings)
  const over: string[] = []
  const under: string[] = []
  for (const rule of new Set([...Object.keys(counts), ...Object.keys(baseline)])) {
    for (const file of new Set([...Object.keys(counts[rule] ?? {}), ...Object.keys(baseline[rule] ?? {})])) {
      const now = counts[rule]?.[file] ?? 0
      const allowed = baseline[rule]?.[file] ?? 0
      if (now > allowed) {
        const examples = findings.filter((finding) => finding.rule === rule && finding.file === file).map((finding) => `  ${file}:${finding.line} ${finding.text}`)
        over.push(`${rule}: ${file} has ${now}, baseline ${allowed}\n${examples.join('\n')}`)
      }
      if (now < allowed) under.push(`${rule}: ${file} has ${now}, baseline ${allowed}`)
    }
  }
  assert.deepEqual(over, [], 'new copy offences (fix the copy; see docs/design/design-system.md, "Copy")')
  assert.deepEqual(under, [], `fixed offences: lower ${BASELINE_PATH} to match`)
})

test('the buttons of the chat frame keep to three words, but for the approved ones', () => {
  // Approved with four words: three would not say where the test opens.
  const approved: string[] = [BUTTONS.openTest]
  assert.deepEqual(Object.values(BUTTONS).filter((text) => words(text).length > BUTTON_WORDS), approved)
  // The frame has no words of its own besides that file.
  for (const file of ['main.ts', 'test-card.ts', 'dom.ts', 'facts.ts', 'answer.ts']) {
    const written = scanCopy(`components/assistant/frame/${file}`).strings.filter(({ text }) => /^[A-Z][a-z]+( [A-Za-z]|$)/.test(text)).map(({ text }) => text)
    assert.deepEqual(written, [], file)
  }
})

test('the lint sees the offences it is meant to catch', () => {
  assert.ok(INTERNAL.test('Rebuilt on the scorecard readings rather than bolted onto the old screener'))
  assert.ok(INTERNAL.test('numbers we do not stand behind') && INTERNAL.test('the cron job'))
  assert.ok(APOLOGY.test('Sorry, please try again') && APOLOGY.test('Oops'))
  assert.ok(STATE_SIGNS.test('Watchlist is temporarily unavailable') && STATE_SIGNS.test('AAPL did not load'))
  assert.ok(STATE_SIGNS.test('Signals are not published yet'))
  assert.ok(!STATE_SIGNS.test('Being built') && !INTERNAL.test('Revenue grew 12% in 2025'))
  assert.equal(words('Save {ticker} to your watchlist').length, 5)
  assert.deepEqual(sentences('One short one. Two words.'), ['One short one.', 'Two words.'])
  assert.ok(STATE_COMPONENT.test('EmptyState') && STATE_COMPONENT.test('UnpublishedPage') && STATE_COMPONENT.test('ResearchUnavailable'))
  assert.ok(!STATE_COMPONENT.test('PromptPanel'))
  // Every rule fires on a file built to break it.
  const rules = new Set(lintSite(['tests/fixtures/copy-lint-offender.tsx']).map((finding) => finding.rule))
  for (const rule of [
    'internal-language', 'apology', 'state-outside-catalog', 'sentence-over-20-words', 'prose-over-40-words',
    'page-title-over-4-words', 'page-lede', 'button-over-3-words', 'state-without-prompt-panel', 'prompt-panel-copy-outside-catalog',
  ]) assert.ok(rules.has(rule), `${rule} does not fire on the offender fixture`)
})

test('the lint covers every page and component, and the catalog stays clean', () => {
  for (const file of ['app/(app)/dashboard/watchlist/page.tsx', 'app/(marketing)/pricing/page.tsx', 'components/ui/PromptPanel.tsx', 'components/WatchlistButton.tsx', 'app/(app)/qa/states/page.tsx']) {
    assert.ok(SCANNED.includes(file), `${file} is not scanned`)
  }
  assert.equal(SCANNED.some((file) => file.startsWith('app/api/')), false)
  // The gallery and the component render only catalog words.
  assert.deepEqual(findings.filter((finding) => finding.file.includes('/qa/states/') || finding.file === 'components/ui/PromptPanel.tsx'), [])
})

test('the words of the plans page keep the same rules as a page', () => {
  // The status is a fact in the comparison, beside its rows. It takes no content's place, so it is no state of the catalog.
  assert.deepEqual(
    lintSite(['components/plans/words.ts']).map(({ rule, text }) => `${rule}: ${text}`),
    ['state-outside-catalog: Not open yet'],
  )
})

/*
 * No part of a paid plan is called free, in either language: copy says what a year costs, or how much
 * less that is. The Free plan and a free account keep the word.
 */
const COUNT = '(?:\\d+|X|\\{\\w+\\}|an?|one|two|three|four|five|six|uma?|dois|duas|três|quatro|cinco|seis)'
const PERIOD = { en: '(?:months?|weeks?|years?)', pt: '(?:m[êe]s(?:es)?|semanas?|anos?)' }
const FREE = { en: '(?:free|gratis|complimentary)', pt: '(?:gr[áa]tis|gratuit[oa]s?|gratuitamente|oferecid[oa]s?|de oferta|de graça|de borla|à borla)' }
/** A number of months or weeks. Not a deadline ("within one month") and not a rate ("a month", "por mês"). */
const MONTHS = {
  en: '(?<!\\b(?:within|in|after|every)\\s)(?<![\\p{L}\\d.,-])(?:\\d+|X|\\{\\w+\\}|one|two|three|four|five|six|twelve)[\\s-]+(?:(?:extra|more|additional|bonus|full|whole)\\s+)?(?:months?|weeks?)(?!\\p{L})',
  pt: '(?<!\\b(?:prazo de|dentro de|em|após|até)\\s)(?<![\\p{L}\\d.,-])(?:\\d+|X|\\{\\w+\\}|uma?|dois|duas|três|quatro|cinco|seis|doze)\\s+(?:primeir[oa]s\\s+)?(?:m[êe]s(?:es)?|semanas?)(?!\\p{L})',
}
/** Free, or a price of nothing. Not the Free plan, a free account or free cash flow. */
const NOTHING = {
  en: '(?<![\\p{L}-])(?:(?<!\\bin\\s)free(?!:|[\\s-]+(?:accounts?|plans?|service|cash|opens?|has|shows?|includes?)\\b)|gratis|complimentary|costs? (?:you )?nothing|for nothing|€0(?![.,]?\\d))(?!\\p{L})',
  pt: '(?<![\\p{L}\\d.,])(?:(?<!\\b(?:contas?|planos?|cópias?)\\s)gratuit[oa]s?|gr[áa]tis|gratuitamente|oferecid[oa]s?|de oferta|de graça|de borla|à borla|por nossa conta|custo zero|sem custos?|0 ?€)(?!\\p{L})',
}
const GAP = '[\\s,:(]+(?:[\\p{L}\\p{N}’-]+[\\s,:()]+){0,4}'
const MONTHS_CALLED_FREE = [
  // A few words between the two, in either order: "2 months (free)", "a free trial of one month", "2 meses por nossa conta".
  ...(['en', 'pt'] as const).flatMap((language) => [`${MONTHS[language]}${GAP}${NOTHING[language]}`, `${NOTHING[language]}${GAP}${MONTHS[language]}`]),
  // "2 months free", "two months are free", "a two-month free period". Not "5 years of free cash flow" or "free this week".
  `(?<!\\b(?:this|each|every)\\s)\\b${PERIOD.en}[’']?[\\s-]*(?:(?:are|is|come|for|extra|included|totally|completely|entirely|absolutely|of (?:Pro|Premium))[\\s-]+)*${FREE.en}\\b(?![\\s-]+(?:account|plan|service|cash))`,
  // "two free months", "free for 2 months", "free for the first month", "your free extra month".
  `(?<![\\w-])${FREE.en}(?:[\\s-]+(?:for|during|in|the|your|first|last|extra|additional|bonus|full|whole|${COUNT}))*[\\s-]+${PERIOD.en}\\b`,
  // "2 months at no extra cost", "2 months on us", "a gift of 2 months".
  '\\bmonths?[\\s-]+(?:at no (?:extra |additional )?(?:cost|charge)|without charge|for nothing|as a gift|on us|on the house)\\b',
  `\\bgift of (?:${COUNT} )?months?\\b`,
  // "2 meses grátis", "dois meses são gratuitos", "um mês de oferta".
  `(?<![\\p{L}])(?<!\\b(?:est[ea]|cada)\\s)${PERIOD.pt}[\\s-]*(?:(?:são|é|ficam?|extra|adicionais|a mais|incluídos|totalmente|completamente|inteiramente|d[oe] (?:Pro|Premium))\\s+)*${FREE.pt}(?![\\p{L}])`,
  // "grátis durante 2 meses", "gratuita no primeiro ano". Not "uma cópia gratuita por ano".
  `(?<![\\p{L}])${FREE.pt}(?!\\s+por\\s+${PERIOD.pt})(?:\\s+(?:por|durante|em|nos?|nas?|os?|as?|primeir[oa]s?|últim[oa]s?|mais|${COUNT}))*\\s+${PERIOD.pt}(?![\\p{L}])`,
  // "oferta de 2 meses", "oferecemos-te dois meses", "2 meses sem custos".
  `(?<![\\p{L}])(?:ofertas? de|ofere(?:c|ç)\\p{L}*(?:-\\p{L}+)?)\\s+(?:(?:os|mais)\\s+)?(?:${COUNT}\\s+)?m[êe]s(?:es)?(?![\\p{L}])`,
  '(?<![\\p{L}])m[êe]s(?:es)?\\s+sem (?:qualquer )?(?:custos?|pagar(?:es)?)(?![\\p{L}])',
].map((pattern) => new RegExp(pattern, 'iu'))

const monthsCalledFree = (text: string) => MONTHS_CALLED_FREE.map((pattern) => text.match(pattern)?.[0]).find(Boolean)

const callsMonthsFree = (files: readonly string[]) => files.flatMap((file) => {
  // The words inside a sentence come after it, so each finding keeps the line closest to its words.
  const found = new Map(phrases(file).flatMap(({ text, line }) => {
    const words = monthsCalledFree(text)
    return words ? [[words.toLowerCase(), line] as const] : []
  }))
  return [...found].map(([words, line]) => `${file}:${line} "${words}"`)
})

test('no page, component or legal text calls part of a paid plan free', () => {
  const files = ['app', 'components', 'hooks', 'lib'].flatMap((root) => walk(root, /\.tsx?$/))
  for (const file of ['app/(marketing)/pricing/page.tsx', 'components/plans/words.ts', 'components/plans/PlanPanel.tsx', 'lib/faq-content.ts', 'lib/state-copy.ts', 'lib/legal/documents/terms.ts']) {
    assert.ok(files.includes(file), `${file} is not read`)
  }
  assert.deepEqual(callsMonthsFree(files), [], 'months of a paid plan are not free: say what the year costs, or how much less that is')
})

test('the rule on free months sees its variants in both languages, and leaves the Free plan alone', () => {
  for (const text of [
    '2 months free', 'Pay for a year and get two free months', 'Months free with yearly billing', 'Two months are free', '2 Months Free', '12 months, 2 months for free', 'a two-month free period',
    'Free for 2 months', 'free for the first month', '{count} months free', 'X months free', '2 months of Pro free', '2 months at no extra cost', '2 months on us', 'A gift of 2 months', '2 months free of charge',
    '12 months, 2 months (free)', 'Two extra months, free of charge', '2 months Pro free', 'Pay for a year and get free Pro for 2 months.', 'A free trial of one month', 'Get free access for two months', 'The last two months cost nothing', '2 months for €0',
    '2 meses grátis', 'Dois meses gratuitos', 'meses gratuitos', 'Oferta de 2 meses', 'Oferecemos-te dois meses', 'um mês de oferta', '2 meses são oferecidos', 'grátis durante 2 meses', 'gratuito nos primeiros 2 meses', '2 meses sem custos',
    'dois meses de subscrição gratuita', '2 meses Pro grátis', 'grátis: 2 meses', '2 meses por nossa conta', '2 meses a custo zero', 'os primeiros dois meses ficam a 0 €',
  ]) assert.ok(monthsCalledFree(text), text)
  for (const text of [
    'The Free plan opens 5 years of statements', 'Visitor: 2 years. Free: 5 years.', 'Free account: 5 years', 'Free accounts see 5 years.', 'Create a free account', 'Vesconte is free today.', 'The copy is free of charge.', 'Free this week', 'This week · Free',
    'With a free account: a watchlist, more years of financial statements', '12 months of free cash flow', 'Free cash flow, last 12 months', 'Close it within 14 days, free of charge', '€39.90 a year, or €3.99 a month', '12 months for the price of 10',
    '€3.99 a month Everything in Free, plus:', 'Free opens 12 months of prices', 'We answer within one month, free of charge.', '2 months for €0.50',
    'Hoje, o serviço é gratuito', 'Com uma conta gratuita: mais anos de demonstrações financeiras', 'O plano Free abre 5 anos', 'uma cópia gratuita por ano', 'uma cópia gratuita por mês', 'Respondemos no prazo de um mês, sem custos', 'dois meses por 10 €', 'Podes fechar a conta sem custos', 'um ano pelo preço de dez meses',
  ]) assert.equal(monthsCalledFree(text), undefined, text)
  // Words cut by a tag, a template, a plus sign, a condition, or the fields of a plan's line: one finding for each line of the file.
  const cut = readRepoFile('tests/fixtures/copy-lint-offender.tsx').split('\n').flatMap((line, index) => /months?\b/.test(line) && !line.startsWith('//') ? [index + 1] : [])
  assert.deepEqual([...new Set(callsMonthsFree(['tests/fixtures/copy-lint-offender.tsx']).map((found) => Number(found.match(/:(\d+) /)![1])))].sort((a, b) => a - b), cut)
})

test('the Model Lab error prompt draws a PromptPanel from the catalog, one entry per error code and surface', () => {
  // Problem.tsx is imported by every Model Lab page; it may stay off the legacy list only while it does this.
  const source = readRepoFile('components/model-lab/Problem.tsx')
  assert.match(source, /from '@\/components\/ui\/PromptPanel'/)
  assert.match(source, /stateCopy\(labErrorId\(error\.code, surface\)/)
  assert.deepEqual(lintSite(['components/model-lab/Problem.tsx']), [])
  const codes = ['unauthenticated', 'forbidden', 'not-found', 'conflict', 'invalid', 'quota', 'rate-limited', 'unavailable', 'failed-verification', 'upstream']
  for (const code of codes) {
    for (const [suffix, surface] of [['', 'page'], ['.inline', 'inline']] as const) {
      const entry = (STATE_COPY as Record<string, StateCopy>)[`lab.error.${code}${suffix}`]
      assert.ok(entry, `lab.error.${code}${suffix} is missing`)
      assert.equal(entry.surface, surface, `lab.error.${code}${suffix}`)
    }
  }
})

/* The catalog: every state's words, held to the PromptPanel budgets exactly. */

const entries = Object.entries(STATE_COPY) as Array<[StateId, StateCopy]>
const shown = (entry: StateCopy) => [entry.statusLabel, entry.title, entry.description, entry.primary, entry.secondary, entry.fallback, entry.note].filter((text): text is string => Boolean(text))

/** Asked before something leaves the account: nothing brings it back as it was. */
const ACCOUNT_CONFIRM: ReadonlySet<string> = new Set([
  'account.email.remove-confirm', 'account.email.remove-unverified-confirm', 'account.devices.others-confirm',
  'account.google.unlink-confirm', 'account.google.unlink-unfinished-confirm', 'account.key.disconnect-confirm',
])
/** Asked before an act that can be undone, because it changes at once what an app outside this site can read. */
const APP_CONFIRM: ReadonlySet<string> = new Set(['account.connection.block-confirm', 'account.connection.allow-confirm'])
/** Asked before something of the Lab is deleted: it can come back for 30 days, but not what its tries cost. */
const DELETE_CONFIRM = 'lab.delete-confirm'
const REVERSIBLE_CONFIRM: ReadonlySet<string> = new Set([...APP_CONFIRM, DELETE_CONFIRM])

test('every state fits the PromptPanel budgets', () => {
  const problems: string[] = []
  const check = (id: string, ok: boolean, message: string) => { if (!ok) problems.push(`${id}: ${message}`) }
  for (const [id, entry] of entries) {
    const label = words(entry.statusLabel).length
    check(id, label >= 1 && label <= 2, `status label "${entry.statusLabel}" is ${label} words (1–2)`)
    const title = words(entry.title).length
    check(id, title >= 2 && title <= 6, `title "${entry.title}" is ${title} words (2–6)`)
    check(id, !/[.!?:;]$/.test(entry.title), `title "${entry.title}" ends with punctuation`)
    if (entry.description !== undefined) {
      check(id, sentences(entry.description).length === 1, `description "${entry.description}" is more than one sentence`)
      check(id, words(entry.description).length <= 14, `description "${entry.description}" is over 14 words`)
      check(id, words(entry.description).join(' ').toLowerCase() !== words(entry.title).join(' ').toLowerCase(), 'description repeats the title')
    }
    // Every state says what to press next. The one exception starts in the reader's own AI app.
    check(id, entry.primary !== undefined || id === 'account.connections.empty', 'no primary action')
    for (const action of [entry.primary, entry.secondary, entry.fallback].filter((text): text is string => Boolean(text))) {
      const count = words(action).length
      check(id, count >= 1 && count <= 3, `action "${action}" is ${count} words (1–3)`)
      check(id, !/[.!?]$/.test(action), `action "${action}" ends with punctuation`)
      check(id, !/^(ok|yes|no|submit|go|click here|learn more)$/i.test(action), `action "${action}" does not say what happens`)
    }
    if (entry.note !== undefined) {
      check(id, words(entry.note).length <= 5, `note "${entry.note}" is over 5 words`)
      check(id, entry.status === 'invite' || entry.status === 'locked', 'only invite and locked states carry a note')
    }
    for (const text of shown(entry)) {
      check(id, !INTERNAL.test(text), `"${text}" uses internal language`)
      check(id, !APOLOGY.test(text), `"${text}" apologises`)
      check(id, !text.includes('!'), `"${text}" has an exclamation mark`)
      check(id, !/\bwe\b/i.test(text), `"${text}" talks about us`)
      check(id, !/\b(soon|coming|because|so that|in case|this page shows|below|above)\b/i.test(text), `"${text}" explains or promises`)
    }
    if (entry.status === 'error') check(id, !entry.note, 'an error carries no note')
    if (entry.surface === 'dialog') check(id, entry.secondary !== 'Close', 'a dialog closes with its ✕; no second Close button')
    check(id, !words(entry.title).join(' ').toLowerCase().includes(words(entry.statusLabel).join(' ').toLowerCase()), `title "${entry.title}" repeats the status label`)
    if (entry.description !== undefined) check(id, !entry.description.toLowerCase().includes(entry.statusLabel.toLowerCase()), `description repeats the status label "${entry.statusLabel}"`)
  }
  assert.deepEqual(problems, [])
})

test('the catalog has one entry for every status on every surface, and no route is locked whole', () => {
  for (const surface of ['dialog', 'page', 'inline'] as const) {
    for (const status of ['invite', 'locked', 'error', 'empty'] as const) {
      const used = entries.some(([, entry]) => entry.surface === surface && entry.status === status)
      // A locked ranking keeps its header, tabs and method; its state is in the list's place (design-system.md, "States").
      if (surface === 'page' && status === 'locked') assert.equal(used, false, 'page/locked is not a surface any state uses')
      else assert.ok(used, `${surface}/${status} has no entry`)
    }
  }
  // A warning sits in a block that rendered: inline only, and it has entries. A dialog asks
  // before an act that cannot be taken back: opening the hold-out (2026-12-04), running and paying for one (2026-12-28), and proposing a model to
  // Vesconte with consent or withdrawing it, which is final (F5.1, 2026-12-04).
  // So is stopping the forecasts of a model, whose way back is a new version (D-2027-01-02-LAB-VIDA-DE-UM-MODELO).
  // So is what leaves the account: an address, a way in, the other sessions, the connection of the reader's AI (2026-12-22).
  // `REVERSIBLE_CONFIRM` names the only questions before an act that can be undone, and says why they are asked.
  const ONCE = new Set(['lab.run.holdout-confirm', 'lab.run.holdout-ask', 'lab.model.propose-confirm', 'lab.model.withdraw-confirm', 'lab.composer.run-confirm', 'lab.life.stop-confirm', ...ACCOUNT_CONFIRM])
  const warnings = entries.filter(([, entry]) => entry.status === 'warning')
  assert.ok(warnings.length > 0, 'inline/warning has no entry')
  for (const [id, entry] of warnings) assert.equal(entry.surface, ONCE.has(id) || REVERSIBLE_CONFIRM.has(id) ? 'dialog' : 'inline', `${id}: a warning is inline only`)
  // Blocking and allowing are the way back from each other, and say what changes for the app.
  assert.deepEqual([...REVERSIBLE_CONFIRM].filter((id) => ONCE.has(id)), [])
  for (const id of APP_CONFIRM) assert.match(STATE_COPY[id as StateId].title, /^(Block|Allow) this app/, id)
  // Deleting says for how long it can come back, and never that it is final.
  const deletes = shown(STATE_COPY[DELETE_CONFIRM]).join(' ')
  assert.match(deletes, /for 30 days/)
  assert.doesNotMatch(deletes, /\bfinal|for good|cannot be undone/i)
  // An overlay pictures a block that exists but is gated: invite or locked, never an error or an empty block.
  const overlays = entries.filter(([, entry]) => entry.surface === 'overlay')
  assert.ok(overlays.some(([, entry]) => entry.status === 'locked'), 'overlay/locked has no entry')
  for (const [id, entry] of overlays) assert.ok(entry.status === 'invite' || entry.status === 'locked', `${id}: an overlay is only for a gated block`)
  // Every locked ranking state draws the overlay (founder decision, 2026-12-01).
  for (const id of ['picks.pro-only', 'picks.pro-only.signed-out'] as const) {
    assert.equal(STATE_COPY[id].surface, 'overlay', id)
  }
})

test('status labels: Being built for a whole unpublished route or tab, Empty for empty data', () => {
  // docs/design/design-system.md, "States": one rule for the two empty labels; "No data" is not a label.
  for (const [id, entry] of entries) {
    assert.notEqual(entry.statusLabel, 'No data', id)
    if (entry.statusLabel === 'Being built') assert.ok(entry.status === 'empty' && id.endsWith('.unpublished'), `${id}: Being built is only for an unpublished route or tab`)
    // The Lab's own availability word (N-decisions §9) names a Lab place not built yet, and nothing else.
    if (entry.statusLabel === 'Not yet') assert.ok(entry.status === 'empty' && id.startsWith('lab.') && id.endsWith('.unpublished'), `${id}: Not yet is only for an unpublished Lab place`)
    // A suspended listing is not empty: its current figures are paused (design-system.md, "States").
    if (entry.statusLabel === 'Paused') assert.ok(entry.status === 'empty' && id.startsWith('company.paused'), `${id}: Paused is only for a suspended listing`)
    // Nor is a listing that is not tracked any more: its history stays readable.
    else if (entry.statusLabel === 'Not tracked') assert.ok(entry.status === 'empty' && id === 'company.ended', `${id}: Not tracked is only for a listing no longer updated`)
    else if (entry.status === 'empty' && !id.endsWith('.unpublished')) assert.equal(entry.statusLabel, 'Empty', id)
  }
})

test('placeholders are filled, and a missing value throws instead of printing a brace', () => {
  assert.equal(stateCopy('watchlist.save.signed-out', { ticker: 'AAPL' }).title, 'Save AAPL to your watchlist')
  assert.equal(stateCopy('picks.pro-only', { list: 'Income', sector: 'Energy', count: 7 }).offer?.title, 'Top 7 in Energy')
  // The free row needs a sector to name; a week with none leaves the row out, never "Top 10 in ".
  assert.equal(stateCopy('picks.pro-only', { list: 'Income' }).offer, undefined)
  assert.throws(() => stateCopy('research.failed'), /\{ticker\}/)
  for (const [id] of entries) {
    const copy = stateCopy(id, { ticker: 'AAPL', count: 3, list: 'Income', sector: 'Energy', name: 'RSI', wait: 'in about 3 hours', day: 'Jan 1, 2020' })
    for (const text of [copy.title, copy.description ?? '', copy.offer?.title ?? '']) assert.doesNotMatch(text, /[{}]/, id)
  }
})

test('PromptPanel keeps one anatomy on four surfaces, with its motion and reduced motion', () => {
  const panel = readRepoFile('components/ui/PromptPanel.tsx')
  const css = readRepoFile('components/ui/PromptPanel.module.css')
  assert.match(panel, /surface\?: PromptSurface/)
  // No state is a plain card: every surface draws the constellation, inline as a compact band.
  assert.doesNotMatch(panel, /surface === 'inline' \? null/, 'inline keeps its constellation')
  assert.match(panel, /<Constellation status=\{status\} field=\{band \? BAND : HEADER\} \/>/)
  assert.match(panel, /page: 'h1'/, 'a page state is the page heading')
  for (const surface of ['page', 'inline', 'overlay']) assert.match(css, new RegExp(`data-surface='${surface}'`))
  // The overlay's picture is hidden from assistive technology and unreachable; the blur is scoped to it.
  assert.match(panel, /aria-hidden="true" inert data-locked-preview=""/)
  assert.deepEqual(css.match(/filter: blur\(/g)?.length, 1, 'blur only on the locked-content placeholder')
  assert.match(css, /\.previewPicture \{\n  filter: blur\(/)
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/)
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b/i, 'literal colours belong in app/globals.css')
  assert.doesNotMatch(css, /Source Serif|[^-]serif;/, 'the title uses the display face, Plex Sans')
})

test('the state gallery is closed without its flag, and always on Vercel Production', () => {
  assert.equal(stateGalleryEnabled({}), false)
  assert.equal(stateGalleryEnabled({ STATE_GALLERY: 'true', VERCEL_ENV: 'production' }), false)
  assert.equal(stateGalleryEnabled({ STATE_GALLERY: 'true', VERCEL_ENV: 'preview' }), true)
  assert.match(readRepoFile('app/(app)/qa/states/page.tsx'), /if \(!stateGalleryEnabled\(\)\) notFound\(\)/)
  assert.match(readRepoFile('app/(app)/qa/states/page.tsx'), /robots: \{ index: false, follow: false \}/)
  // The made-up ranking board and the forced route error behind the same flag.
  assert.match(readRepoFile('app/(app)/qa/rankings/page.tsx'), /if \(!stateGalleryEnabled\(\)\) notFound\(\)/)
  assert.match(readRepoFile('app/(app)/qa/rankings/page.tsx'), /robots: \{ index: false, follow: false \}/)
  assert.match(readRepoFile('app/(app)/qa/route-error/page.tsx'), /if \(!stateGalleryEnabled\(\)\) notFound\(\)/)
  assert.match(readRepoFile('app/(app)/qa/route-error/page.tsx'), /robots: \{ index: false, follow: false \}/)
})
