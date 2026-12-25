import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { COMPARE, NOT_ON_SALE, PAGE_TITLE, PLAN_BOXES } from '../components/plans/words'
import { FAQ_GROUPS, FAQ_ITEMS, faqAnswerText, faqGroups, faqPageJsonLd } from '../lib/faq-content'
import { stateCopy } from '../lib/state-copy'

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8')
}

const ANSWERS = FAQ_ITEMS.map((item) => faqAnswerText(item))

function answerOf(slug: string): string {
  const item = FAQ_ITEMS.find((candidate) => candidate.slug === slug)
  assert.ok(item, `the ${slug} answer is expected to exist`)
  return faqAnswerText(item)
}

const ROWS = COMPARE.flatMap((group) => group.rows)

/** What a CSV file holds, in the plans page's own words. */
const CSV_ROW = ROWS.find((row) => row.label === 'CSV files')
const CSV_HOLDS = CSV_ROW?.note?.toLowerCase() ?? ''

/**
 * The guard that would have caught A1. The FAQ told readers to "use the screener
 * to filter and sort companies" while the screener route renders "Signals is in
 * development.", sets `robots.index === false`, and is excluded from the sitemap.
 * This asserts the two surfaces cannot disagree again without a test failing.
 */
test('no answer offers the screener while the screener route is noindex', () => {
  const screener = readRepoFile('app/(app)/screener/page.tsx')
  const isNoindex = /robots:\s*\{[^}]*index:\s*false/s.test(screener)
  assert.equal(isNoindex, true, 'screener route is expected to still be noindex; re-read this guard if it opened')

  for (const answer of ANSWERS) {
    const mentionsScreener = /screener/i.test(answer)
    if (!mentionsScreener) continue
    // One mention is allowed, and only as the retired thing being replaced.
    assert.match(
      answer,
      /rather than extended from the earlier screener/,
      `an answer mentions the screener as something other than the retired surface: ${answer}`
    )
  }
})

test('no answer routes a reader to the locked market-wide surface', () => {
  // The route, not the backend path it reads from and not the comment explaining
  // the omission: only a `${baseUrl}/screener` entry would publish it.
  const sitemap = readRepoFile('app/sitemap.ts')
  assert.equal(
    /\$\{baseUrl\}\/screener/.test(sitemap),
    false,
    'the screener is expected to stay out of the sitemap'
  )

  for (const answer of ANSWERS) {
    assert.equal(
      /use the screener|open the screener|in the screener/i.test(answer),
      false,
      `an answer sends a reader to the screener: ${answer}`
    )
  }
})

/**
 * The guard that keeps Q-1's open gap from being quietly re-closed by future copy.
 * The real signal-history cadence is backend semantics and is not verifiable from
 * this repository, so the page asserts no frequency at all. An answer that says
 * "daily", "hourly", "every morning" and so on would be restating an unverified
 * figure as product truth.
 */
test('no answer asserts a data update cadence', () => {
  const cadenceClaims = [
    /\bdaily\b/,
    /\bhourly\b/,
    /\bweekly\b/,
    /\bmonthly\b/,
    /\bintraday\b(?!\s+execution)/,
    /\bevery (?:day|morning|hour|week|night)\b/,
    /\bonce a (?:day|week|month)\b/,
    /\breal[- ]time\b/,
    /\bupdated (?:every|each)\b/,
    /\btimes per (?:day|week)\b/,
  ]

  assert.ok(CSV_HOLDS, 'the plans page is expected to say what a CSV file holds')
  for (const answer of ANSWERS) {
    // What a downloaded file holds is no cadence: that one phrase of the plans page, and nothing around it.
    const claimed = answer === answerOf('export-data') ? answer.toLowerCase().replace(CSV_HOLDS, '') : answer.toLowerCase()
    for (const claim of cadenceClaims) {
      assert.equal(
        claim.test(claimed),
        false,
        `an answer asserts an update cadence (${claim}): ${answer}`
      )
    }
  }
})

/**
 * The FAQ contradicted itself two answers apart: it offered a Pro CSV export as a
 * current entitlement while also saying paid access was being prepared. The plans
 * page holds the words (`components/plans/words.ts`), and the answers are read
 * against them: when a plan goes on sale, or opens something else, this fails.
 */
test('no answer presents a paid plan as something that can be bought today', () => {
  const notOnSale = NOT_ON_SALE.toLowerCase()
  assert.match(notOnSale, /^not on sale/, 'the plans page is expected to still sell no paid plan')

  const paidNames = PLAN_BOXES.filter((box) => box.id !== 'free').map((box) => box.name)
  assert.deepEqual(paidNames, ['Pro', 'Premium'])
  const namesPaidPlan = new RegExp(`\\b(?:${paidNames.join('|')})\\b`)
  const offers = /\b(?:subscribe|upgrade|checkout|check out|purchase|free trial|available to buy|on sale (?:now|today)|buy (?:a|the|your|pro|premium)\b)/i

  const named = FAQ_ITEMS.filter((item) => namesPaidPlan.test(faqAnswerText(item))).map((item) => item.slug)
  assert.deepEqual(named, ['top-picks', 'paid-plan', 'export-data'], 'an answer that names a paid plan is read here')
  for (const slug of named) assert.ok(answerOf(slug).includes(notOnSale), `${slug} must say that the plan is not on sale`)
  for (const answer of ANSWERS) assert.doesNotMatch(answer, offers)
})

test('the paid plan answer says what the plans page says', () => {
  const answer = answerOf('paid-plan')
  const pro = PLAN_BOXES.find((box) => box.id === 'pro')
  const premium = PLAN_BOXES.find((box) => box.id === 'premium')
  assert.ok(pro && premium)

  assert.ok(answer.startsWith(`${pro.name} and ${premium.name} are ${NOT_ON_SALE.toLowerCase()}.`))
  for (const line of pro.lines) assert.ok(answer.toLowerCase().includes(line.lead.toLowerCase()), `the answer leaves out "${line.lead}"`)
  // Premium's own line waits for the Model Lab, and the page says what it opens until then.
  const until = `Until it opens, ${premium.name} opens the same as ${pro.name}.`
  assert.ok(premium.note?.endsWith(until))
  assert.ok(answer.includes(until))

  const link = FAQ_ITEMS.find((item) => item.slug === 'paid-plan')?.link
  assert.deepEqual([link?.href, link?.label], ['/pricing', PAGE_TITLE])
})

test('the rankings answer says how much of each ranking a paid plan opens', () => {
  const rankings = ROWS.find((row) => row.label === 'Long term, Income and Short term')
  assert.ok(typeof rankings?.pro === 'string')
  assert.deepEqual([rankings.visitor, rankings.free], [null, null])
  assert.ok(answerOf('top-picks').endsWith(` The ${rankings.pro.toLowerCase()} of each ranking is part of Pro, which is ${NOT_ON_SALE.toLowerCase()}.`))
})

test('the export answer says which plan has the files and what one holds', () => {
  const answer = answerOf('export-data')
  assert.ok(CSV_ROW)
  assert.deepEqual([CSV_ROW.visitor, CSV_ROW.free, CSV_ROW.pro, CSV_ROW.premium], [null, null, true, true])
  assert.ok(answer.startsWith(`${CSV_ROW.label} are part of Pro, which is ${NOT_ON_SALE.toLowerCase()}.`))
  assert.ok(answer.includes(CSV_HOLDS))
})

test('no answer names the retired Signal History route', () => {
  const redirect = readRepoFile('app/(app)/stocks/[ticker]/signal-history/page.tsx')
  assert.match(redirect, /permanentRedirect/, 'signal-history is expected to still be a redirect')

  for (const answer of ANSWERS) {
    assert.equal(
      /signal history page/i.test(answer),
      false,
      `an answer names the retired Signal History page: ${answer}`
    )
  }
})

/**
 * This is what stops the visible answers and the structured data drifting. Both
 * come from FAQ_GROUPS, so the assertion is that the serialiser really does walk
 * the same constant rather than a copy someone updated once.
 */
test('the FAQPage structured data carries exactly the rendered question set', () => {
  const parsed = JSON.parse(faqPageJsonLd(FAQ_GROUPS)) as {
    '@type': string
    mainEntity: { '@type': string; name: string; acceptedAnswer: { '@type': string; text: string } }[]
  }

  assert.equal(parsed['@type'], 'FAQPage')
  assert.deepEqual(
    parsed.mainEntity.map((entry) => entry.name),
    FAQ_ITEMS.map((item) => item.question)
  )
  assert.deepEqual(
    parsed.mainEntity.map((entry) => entry.acceptedAnswer.text),
    ANSWERS
  )

  for (const entry of parsed.mainEntity) {
    assert.equal(entry['@type'], 'Question')
    assert.equal(entry.acceptedAnswer['@type'], 'Answer')
    assert.ok(entry.acceptedAnswer.text.length > 0, `empty answer for ${entry.name}`)
  }
})

/**
 * The Snapshot's copy is ASCII apostrophes throughout — fourteen of them, no
 * typographic ones. Invariant 7 asks for verbatim transcription, and an earlier
 * revision of this change substituted typographic apostrophes for typographic
 * consistency with the surrounding page. That reasoning compared against the
 * live page rather than the accepted subject. company-os#84 records the rule
 * permanently; this asserts it so it is not re-decided each cycle.
 */
test('the copy uses ASCII apostrophes, exactly as the Snapshot does', () => {
  for (const item of FAQ_ITEMS) {
    const text = `${item.question} ${faqAnswerText(item)}`
    assert.equal(
      text.includes('’'),
      false,
      `typographic apostrophe in ${item.slug}; the Snapshot uses ASCII`
    )
  }
})

test('every question has a unique, URL-safe anchor', () => {
  const slugs = FAQ_ITEMS.map((item) => item.slug)
  assert.equal(new Set(slugs).size, slugs.length, 'question anchors must be unique')
  for (const slug of slugs) {
    assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, `anchor is not URL-safe: ${slug}`)
  }
})

test('the answer text folds the inline link back into the sentence', () => {
  const account = FAQ_ITEMS.find((item) => item.slug === 'need-an-account')
  assert.ok(account)
  // The rendering defect this replaces emitted "create an account ." with a space
  // before the full stop, so the joined text must not reintroduce one.
  assert.equal(faqAnswerText(account).includes(' .'), false)
  assert.match(faqAnswerText(account), /create an account\.$/)
})

test('the groups and their descriptions are the four the page ships', () => {
  assert.deepEqual(
    FAQ_GROUPS.map((group) => group.label),
    ['Product', 'Market data', 'Features', 'Account & plans']
  )
  for (const group of FAQ_GROUPS) {
    assert.ok(group.description.length > 0, `${group.label} is missing its description`)
    assert.ok(group.items.length > 0, `${group.label} has no questions`)
  }
  assert.equal(FAQ_ITEMS.length, 20, 'the accepted Snapshot specifies twenty answers')
})

/**
 * The reduced-motion override is coupled to the accordion markup by selector.
 * Dropping `role="region"` from the panels would have silently broken it, so the
 * selector and the class it targets are asserted together.
 */
test('the reduced-motion override still matches the accordion markup', () => {
  const css = readRepoFile('app/globals.css')
  const accordion = readRepoFile('components/marketing/FaqAccordion.tsx')

  assert.match(css, /\.marketing-faq \.faq-accordion :is\([^)]*\.faq-accordion__panel[^)]*\)/)
  assert.match(accordion, /faq-accordion__panel/)
  assert.equal(
    /role="region"/.test(accordion),
    false,
    'twenty region landmarks is what the APG advises against past six panels'
  )
})

test('the route emits view_faq and structured data from the shared constant', () => {
  const route = readRepoFile('app/(marketing)/faq/page.tsx')
  assert.match(route, /eventName="view_faq"/)
  assert.match(route, /application\/ld\+json/)
  assert.match(route, /faqPageJsonLd\(groups\)/)
  assert.match(route, /alternates:\s*\{\s*canonical:\s*'\/faq'\s*\}/)
  assert.match(route, /openGraph:/)

  const events = readRepoFile('lib/analytics-events.ts')
  assert.match(events, /'view_faq'/, 'a name must be registered in the event vocabulary to be emitted')
})

test('the page renders one h1 and no skipped heading level', () => {
  const page = readRepoFile('components/marketing/FaqPage.tsx')
  const accordion = readRepoFile('components/marketing/FaqAccordion.tsx')

  assert.equal((page.match(/<h1\b/g) ?? []).length, 1, 'the route must render exactly one h1')
  assert.equal((page.match(/<h2\b/g) ?? []).length, 0, 'group headings belong to the accordion')
  assert.match(accordion, /<h2\b/, 'groups are h2')
  assert.match(accordion, /<h3 className="m-0">/, 'each question trigger is wrapped in an h3')
})

/** The three answers that name AI, as they read until the assistant's chat is released to everyone. */
const UNTIL_RELEASED = {
  'company-page': ['What can I find on a company page?', 'Depending on coverage, a company page includes price and market stats, signals, performance, financials, fundamentals, valuation, indicators, ownership, holdings and dividends, relationships, events, profile, methodology, and AI research.'],
  'ai-analysis': ['What is the AI analysis?', "AI Analyst uses a ticker's signal context and available news to produce a research response. Treat it as generated context to check against the underlying data."],
  'financial-advice': ['Is this financial advice?', 'No. Rankings, signals and AI analysis are general research, the same for every reader. They do not take your circumstances, objectives or holdings into account, and they are not personal advice or instructions to buy or sell.'],
} as const

test('until the chat is released the public words stay as they were', () => {
  const items = faqGroups(false).flatMap((group) => group.items)
  assert.deepEqual(faqGroups(false), FAQ_GROUPS)
  assert.deepEqual(Object.fromEntries(items.filter(({ answer }) => /\bAI\b/.test(answer)).map((item) => [item.slug, [item.question, item.answer]])), UNTIL_RELEASED)
  for (const [file, words] of [
    ['app/layout.tsx', 'Explore market signals, company data, scorecards, relationships, watchlists, and AI research in Vesconte.'],
    ['app/(marketing)/product/page.tsx', 'Explore Vesconte signals, ticker research, scorecards, comparisons, watchlists, and AI analysis.'],
    ['components/marketing/ProductPage.tsx', 'Vesconte connects ticker search, market signals, company data, comparisons, saved names, and AI research in one practical flow.'],
    ['components/marketing/site-config.ts', 'Market signals, company research, watchlists, and AI context in one workspace.'],
  ]) assert.ok(readRepoFile(file).includes(words), file)
  assert.equal(stateCopy('research.saved.empty').description, 'Ask a question on any company’s AI Research tab.')
})

test('the AI question is answered as the chat is released, on the page and in the structured data', () => {
  const released = faqGroups(true).flatMap((group) => group.items)
  const { question, answer } = released.find(({ slug }) => slug === 'ai-analysis')!
  assert.equal(question, 'Can I ask AI about a company?')
  assert.match(answer, /^Yes\. Sign in, .* your own AI/)
  // The AI Research tab leaves with it, and so does its name; the other answers do not depend on it.
  assert.match(faqAnswerText(released.find(({ slug }) => slug === 'ai-analysis')!), /open Ask, in the corner of a company page/)
  for (const item of released) if (item.slug !== 'ai-analysis') assert.doesNotMatch(faqAnswerText(item), /\bAI\b/, item.slug)
  assert.deepEqual(released.map(({ slug }) => slug), FAQ_ITEMS.map(({ slug }) => slug))
  const same = (items: typeof released) => items.filter(({ slug }) => !(slug in UNTIL_RELEASED))
  assert.deepEqual(same(released), same([...FAQ_ITEMS]))
  assert.ok(faqPageJsonLd(faqGroups(true)).includes(answer))
  // One answer for both, read on each request: a page written at build time would keep the build's.
  const route = readRepoFile('app/(marketing)/faq/page.tsx')
  assert.match(route, /faqPageJsonLd\(groups\)[\s\S]*<FaqPage groups=\{groups\} \/>/)
  assert.match(route, /export const dynamic = 'force-dynamic'/)
})
