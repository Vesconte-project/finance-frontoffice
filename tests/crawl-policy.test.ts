import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { crawlRules, publicSitemap, AI_SEARCH_ROBOTS, BLOCKED_AI_ROBOTS } from '../lib/crawl-policy'
import { LEGAL_DOCUMENTS, type LegalLanguage } from '../lib/legal'
import { passagesBySection } from './legal-numbers'

// Evaluate REP longest-match precedence independently of the policy's route list.
function allowed(path: string, agent = '*'): boolean {
  const rules = crawlRules()
  assert.ok(Array.isArray(rules))
  const matching = rules.filter(rule => [rule.userAgent].flat().some(token => token.toLowerCase() === agent.toLowerCase()))
  const groups = matching.length ? matching : rules.filter(rule => rule.userAgent === '*')
  const candidates = groups.flatMap(rule => (['allow', 'disallow'] as const).flatMap(kind =>
    [rule[kind] ?? []].flat().filter(Boolean).flatMap(pattern => {
      const expression = pattern.split('*').map(part => part.replace(/[.+?^{}()|[\]\\]/g, '\\$&')).join('.*')
      return new RegExp(`^${expression}`).test(path) ? [{ length: pattern.replace(/[*$]/g, '').length, allow: kind === 'allow' }] : []
    })))
  candidates.sort((a, b) => b.length - a.length || Number(b.allow) - Number(a.allow))
  return candidates[0]?.allow ?? true
}

const companies = (...tickers: string[]) => tickers.map((ticker) => ({ ticker, fund: false }))

test('search engines can crawl every sitemap URL, and rendering assets', () => {
  for (const entry of publicSitemap('https://www.vesconte.com', [...companies('AAPL', 'BRK.B', '^GSPC'), { ticker: 'SPY', fund: true }])) {
    for (const agent of ['Googlebot', 'bingbot']) assert.equal(allowed(new URL(entry.url).pathname, agent), true, entry.url)
  }
  for (const path of ['/_next/static/chunks/app.js', '/marketing/hero-background-dark.png']) assert.equal(allowed(path), true)
})

test('APIs, personal routes, placeholders, all ticker subpages and filters are excluded', () => {
  for (const path of ['/api', '/api/tickers/search', '/dashboard', '/dashboard/watchlist', '/sign-in', '/sign-up',
    '/models/new', '/lab', '/lab/new', '/lab/new/money', '/alerts', '/calendar?month=2026-10', '/stocks/AAPL?month=2026-10',
    ...['events', 'ownership', 'relationships', 'signals', 'financials', 'profile', 'financials/income-statement'].map(tab => `/stocks/AAPL/${tab}`),
    '/funds/SPY/holdings', '/funds/SPY?currency=EUR']) {
    assert.equal(allowed(path, 'Googlebot'), false, path)
  }
})

test('training, on-demand and unapproved AI tokens refuse every page', () => {
  assert.ok(BLOCKED_AI_ROBOTS.includes('Google-Extended'))
  for (const agent of BLOCKED_AI_ROBOTS) for (const path of ['/', '/product', '/stocks/AAPL', '/api/tickers/search']) {
    assert.equal(allowed(path, agent), false, `${agent}: ${path}`)
  }
  for (const rule of [crawlRules()].flat()) assert.equal('crawlDelay' in rule, false)
})

test('approved AI search reaches institutional pages and ticker overviews only', () => {
  for (const agent of AI_SEARCH_ROBOTS) {
    for (const path of ['/', '/product', '/pricing', '/faq', '/about', '/stocks/AAPL', '/stocks/BRK.B', '/stocks/%5EGSPC', '/_next/static/app.js']) {
      assert.equal(allowed(path, agent), true, `${agent}: ${path}`)
    }
    for (const path of ['/markets', '/picks/weekly', '/picks/long-term', '/picks/income', '/picks/short-term',
      '/product?export=1', '/product/private', '/api', '/api/tickers/search', '/dashboard', '/sign-in', '/sign-up',
      '/stocks/AAPL?month=2026-10', '/stocks/AAPL/',
      ...['events', 'ownership', 'relationships', 'signals', 'financials'].map(tab => `/stocks/AAPL/${tab}`)]) {
      assert.equal(allowed(path, agent), false, `${agent}: ${path}`)
    }
  }
})

test('search tokens that cite and do not train are in the restricted AI-search group', () => {
  for (const agent of ['DuckAssistBot', 'MistralAI-Index', 'Amzn-SearchBot', 'meta-webindexer']) {
    assert.ok((AI_SEARCH_ROBOTS as readonly string[]).includes(agent), agent)
    assert.equal(allowed('/stocks/AAPL', agent), true, agent)
    assert.equal(allowed('/stocks/AAPL/events', agent), false, agent)
  }
  for (const agent of ['MistralAI-Training', 'MistralAI-User', 'Amzn-User', 'xAI-Grok']) {
    assert.equal(allowed('/', agent), false, agent)
  }
})

test('Applebot keeps the general search policy while Applebot-Extended keeps its data out of training', () => {
  assert.equal(allowed('/markets', 'Applebot'), true)
  assert.equal(allowed('/stocks/AAPL', 'Applebot'), true)
  assert.equal(allowed('/stocks/AAPL/events', 'Applebot'), false)
  assert.equal(allowed('/', 'Applebot-Extended'), false)
})

test('AI search and blocked groups never overlap or inherit the broader wildcard policy', () => {
  assert.equal(new Set([...AI_SEARCH_ROBOTS, ...BLOCKED_AI_ROBOTS]).size, AI_SEARCH_ROBOTS.length + BLOCKED_AI_ROBOTS.length)
  assert.equal(allowed('/markets', 'Googlebot'), true)
  assert.equal(allowed('/markets', 'bingbot'), true)
  assert.equal(allowed('/markets', 'oai-searchbot'), false)
  assert.equal(allowed('/stocks/AAPL', 'chatgpt-user'), false)
})

test('sitemap deduplicates tickers, rejects paths, and invents no modification dates', () => {
  const entries = publicSitemap('https://www.vesconte.com', [...companies('aapl', ' AAPL ', '../events', '.', '..', 'BAD/NAME', '', 'BRK.B', '^GSPC'), { ticker: 'spy', fund: true }])
  assert.equal(entries.filter(entry => entry.url.endsWith('/stocks/AAPL')).length, 1)
  assert.equal(entries.filter(entry => entry.url.includes('/stocks/')).length, 3)
  assert.ok(entries.some(entry => entry.url.endsWith('/stocks/%5EGSPC')))
  // A fund is announced at its own place.
  assert.deepEqual(entries.filter(entry => entry.url.includes('/funds/')).map(entry => entry.url), ['https://www.vesconte.com/funds/SPY'])
  for (const entry of entries) {
    assert.equal(entry.lastModified, undefined)
    assert.equal(allowed(new URL(entry.url).pathname), true)
  }
})

/** Robots whose operators say that they collect for training, or that control it: docs/operations/crawl-policy.md. */
const TRAINING_ROBOTS = [
  'GPTBot', 'ClaudeBot', 'CCBot', 'Google-Extended', 'Applebot-Extended', 'meta-externalagent', 'Amazonbot', 'MistralAI-Training',
] as const

/** The search services that robots.txt names with pages of their own to open. */
const searchServices = () => [crawlRules()].flat().filter(({ allow, userAgent }) => allow && userAgent !== '*').flatMap(({ userAgent }) => userAgent ?? [])

function opensPagesToSearch() {
  assert.ok(searchServices().length > 0, 'robots.txt names no search service that it admits')
  for (const agent of ['Googlebot', 'bingbot', ...searchServices()]) assert.ok(allowed('/', agent) && allowed('/stocks/AAPL', agent), `${agent} may open no page`)
}

function refusesTraining() {
  const pages = publicSitemap('https://www.vesconte.com', companies('AAPL')).map(({ url }) => new URL(url).pathname)
  for (const agent of TRAINING_ROBOTS) {
    for (const path of [...pages, '/legal/terms', '/api/tickers/search', '/_next/static/app.js', '/.well-known/tdmrep.json']) assert.equal(allowed(path, agent), false, `${agent} may open ${path}`)
  }
}

function reservesMining() {
  const entries = JSON.parse(readFileSync('public/.well-known/tdmrep.json', 'utf8')) as { location: string; 'tdm-reservation': number }[]
  assert.ok(entries.some(({ location }) => location === '/'), 'tdmrep.json leaves out the whole site')
  for (const entry of entries) assert.equal(entry['tdm-reservation'], 1, `tdmrep.json does not reserve ${entry.location}`)
}

/** What the terms say about robots.txt and about text and data mining, and what makes each sentence true. */
const ROBOT_SENTENCES: readonly { section: string; en: string; pt: string; holds: () => void }[] = [
  {
    section: 'what-is-not-allowed',
    en: 'collect data from the site with automated tools, unless the law allows it or you run a search service that our `robots.txt` file admits;',
    pt: 'recolher dados do site com ferramentas automáticas, a não ser que a lei o permita ou que tenhas um serviço de pesquisa admitido no nosso ficheiro `robots.txt`;',
    holds: opensPagesToSearch,
  },
  {
    section: 'what-is-not-allowed',
    en: 'The `robots.txt` file tells automated tools which pages they may open.',
    pt: 'O ficheiro `robots.txt` diz às ferramentas automáticas que páginas podem abrir.',
    holds: () => {
      assert.match(readFileSync('app/robots.ts', 'utf8'), /rules: crawlRules\(\)/, 'robots.txt is not made from the crawl policy')
      // A robot without a line of its own is told as well.
      assert.ok(allowed('/', 'SomeOtherBot') && !allowed('/dashboard', 'SomeOtherBot'), 'robots.txt does not say which pages any other robot may open')
    },
  },
  {
    section: 'our-content',
    en: 'We do not allow text and data mining: copying our pages so that software can analyse them, including to train artificial intelligence.',
    pt: 'Não permitimos a prospeção de textos e dados, ou seja, copiar as nossas páginas para que um programa as analise, incluindo para treinar inteligência artificial.',
    holds: refusesTraining,
  },
  {
    section: 'our-content',
    en: 'We reserve this right under article 4 of Directive (EU) 2019/790 and article 75(2)(w) of the Portuguese Copyright Code.',
    pt: 'Reservamos este direito ao abrigo do artigo 4.º da Diretiva (UE) 2019/790 e do artigo 75.º, n.º 2, alínea w), do Código do Direito de Autor e dos Direitos Conexos.',
    holds: reservesMining,
  },
  {
    section: 'our-content',
    en: 'Search services may index the pages that our `robots.txt` file opens to them.',
    pt: 'Os serviços de pesquisa podem indexar as páginas que o nosso ficheiro `robots.txt` lhes abre.',
    holds: opensPagesToSearch,
  },
]

test('what the terms say about robots and data mining is what robots.txt and tdmrep.json do', () => {
  for (const { en, holds } of ROBOT_SENTENCES) {
    try {
      holds()
    } catch (error) {
      assert.fail(`The terms say “${en}”, and it is not true: ${error instanceof Error ? error.message : error}`)
    }
  }
})

test('the terms say it in both languages, and no legal text says more about robots than is checked here', () => {
  for (const { slug, versions } of LEGAL_DOCUMENTS) {
    // The version readers have: the one in force or, before there is one, the newest draft.
    const version = versions.find(({ status }) => status === 'published') ?? versions[0]
    for (const language of ['en', 'pt'] as const satisfies readonly LegalLanguage[]) {
      const body = language === 'en' ? version : version.pt
      const sections = body ? passagesBySection(body) : []
      if (slug === 'terms') {
        for (const { section } of ROBOT_SENTENCES) assert.ok(sections.some(({ id }) => id === section), `terms ${version.version} (${language}) has no section "${section}", where ROBOT_SENTENCES expects what they say about robots and data mining`)
      }
      for (const { id, passages } of sections) {
        const text = passages.join('\n')
        const place = `${slug} ${version.version} (${language}), section "${id}"`
        const claims = slug === 'terms' ? ROBOT_SENTENCES.filter(({ section }) => section === id).map((sentence) => sentence[language]) : []
        for (const claim of claims) assert.ok(text.includes(claim), `${place} no longer says “${claim}” Check it against lib/crawl-policy.ts and tdmrep.json, then change it in ROBOT_SENTENCES too.`)
        const rest = claims.reduce((left, claim) => left.replace(claim, ''), text)
        assert.doesNotMatch(rest, /robots\.txt|tdmrep|data mining|prospeção|\btrain(ing)? (an? )?(AI|artificial|models?)\b|\btreinar\b/i, `${place} says something about robots or data mining that ROBOT_SENTENCES does not check`)
      }
    }
  }
})

test('public/ holds no loose page: it would skip the headers, the menu and the companies the Privacy text names', () => {
  const pages = readdirSync('public', { recursive: true }).map(String).filter((file) => /\.html?$/i.test(file))
  assert.deepEqual(pages, [])
})
