import type { MetadataRoute } from 'next'
import { instrumentHref } from './instruments/href'
import { INSTRUMENT_KINDS } from './instruments/kinds'
import { searchableLegalPaths } from './legal'

/** Where companies and funds have their pages. */
const PLACES = [INSTRUMENT_KINDS.company.basePath, INSTRUMENT_KINDS.fund.basePath]
const PAGES = PLACES.map((place) => `${place}/`)
/** Only the overview of each; no subpages, filters or dated URL spaces. */
const UNDER_PAGES = PLACES.flatMap((place) => [`${place}/*/`, `${place}/*?`])

/**
 * Public, canonical pages with useful anonymous content. Redirects are excluded. The legal pages
 * are added by `searchableLegalPaths`: only the published ones without anyone's name or address.
 */
export const INDEXABLE_PAGES = [
  { path: '/', changeFrequency: 'daily', priority: 1 },
  { path: '/markets', changeFrequency: 'daily', priority: 0.8 },
  { path: '/picks/weekly', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/picks/long-term', changeFrequency: 'daily', priority: 0.7 },
  { path: '/picks/income', changeFrequency: 'daily', priority: 0.7 },
  { path: '/picks/short-term', changeFrequency: 'daily', priority: 0.7 },
  { path: '/product', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/pricing', changeFrequency: 'monthly', priority: 0.6 },
  { path: '/faq', changeFrequency: 'monthly', priority: 0.6 },
  { path: '/about', changeFrequency: 'monthly', priority: 0.5 },
] as const

// Phase 2 (Francisco, 2026-11-03): AI search that cites and does not train.
// Edge admission is configured separately in the Vercel Firewall (ENG-225).
export const AI_SEARCH_ROBOTS = [
  'OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot', 'DuckAssistBot',
  'MistralAI-Index', 'Amzn-SearchBot', 'meta-webindexer',
] as const
export const AI_SEARCH_INSTITUTIONAL_PATHS = ['/', '/product', '/pricing', '/faq', '/about'] as const

// Product tokens, not authenticated identities or a Firewall ruleset.
// Training collection and on-demand agents. Google-Extended and
// Applebot-Extended are usage-control tokens, so Applebot itself keeps the
// general search policy while its data stays out of Apple model training.
// Sources and unconfirmed tokens: docs/operations/crawl-policy.md.
export const BLOCKED_AI_ROBOTS = [
  'meta-externalagent', 'meta-externalfetcher', 'meta-externalads',
  'GPTBot', 'ChatGPT-User',
  'ClaudeBot', 'Claude-User',
  'anthropic-ai', // Legacy, unconfirmed current token; does not count as protection.
  'CCBot', 'Bytespider', 'Perplexity-User',
  'Amazonbot', 'Amzn-User',
  'MistralAI-Training', 'MistralAI-User',
  'Applebot-Extended', 'Google-Extended', 'Google-Agent', 'Google-GeminiNotebook',
  'cohere-ai', // Legacy, unconfirmed current token; does not count as protection.
  'Diffbot', 'Diffbot-User',
  // xAI publishes no crawler documentation; third-party candidates only. Does not count as protection.
  'xAI-Grok', 'GrokBot', 'Grok-DeepSearch',
] as const

export function crawlRules(): MetadataRoute.Robots['rules'] {
  return [
    {
      userAgent: '*',
      // An allowlist keeps APIs, account pages and future research routes closed.
      allow: [
        ...INDEXABLE_PAGES.map(({ path }) => `${path}$`),
        ...searchableLegalPaths().map((path) => `${path}$`),
        ...PAGES, '/_next/', '/marketing/', '/favicon.ico$',
        '/robots.txt$', '/sitemap.xml$', '/.well-known/security.txt$', '/.well-known/tdmrep.json$',
      ],
      disallow: ['/', ...UNDER_PAGES],
    },
    {
      userAgent: [...AI_SEARCH_ROBOTS],
      // Specific groups replace *, so repeat all relevant exclusions here.
      allow: [
        ...AI_SEARCH_INSTITUTIONAL_PATHS.map(path => `${path}$`),
        ...PAGES, '/_next/', '/marketing/', '/favicon.ico$',
        '/robots.txt$', '/sitemap.xml$', '/.well-known/security.txt$', '/.well-known/tdmrep.json$',
      ],
      disallow: ['/', ...UNDER_PAGES],
    },
    { userAgent: [...BLOCKED_AI_ROBOTS], disallow: '/' },
  ]
}

/** A listing, and what the search list says it is. One it does not say is at the companies' place. */
export type Listed = { ticker: string; fund: boolean }

export function publicSitemap(baseUrl: string, listings: readonly Listed[]): MetadataRoute.Sitemap {
  const kinds = new Map(listings.map(({ ticker, fund }) => [ticker.trim().toUpperCase(), fund] as const))
  const pages = [...kinds].filter(([ticker]) => /^(?=.*[A-Z0-9])[A-Z0-9.^=-]{1,32}$/.test(ticker)).sort(([one], [other]) => (one < other ? -1 : 1))
  return [
    ...INDEXABLE_PAGES.map(({ path, ...metadata }) => ({ url: `${baseUrl}${path === '/' ? '/' : path}`, ...metadata })),
    ...searchableLegalPaths().map((path) => ({ url: `${baseUrl}${path}`, changeFrequency: 'monthly' as const, priority: 0.3 })),
    ...pages.map(([ticker, fund]) => ({
      url: `${baseUrl}${instrumentHref(fund ? 'fund' : 'company', ticker)}`,
      changeFrequency: 'daily' as const,
      priority: 0.8,
    })),
  ]
}
