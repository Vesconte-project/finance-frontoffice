import type { MetadataRoute } from 'next'
import { companyHref } from './instruments/href'
import { INSTRUMENT_KINDS } from './instruments/kinds'
import { searchableLegalPaths } from './legal'

/** Where companies and funds have their pages. */
const TICKERS = INSTRUMENT_KINDS.company.basePath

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
        `${TICKERS}/`, '/_next/', '/marketing/', '/favicon.ico$',
        '/robots.txt$', '/sitemap.xml$', '/.well-known/security.txt$', '/.well-known/tdmrep.json$',
      ],
      // Only the ticker overview; no subpages, filters or dated URL spaces.
      disallow: ['/', `${TICKERS}/*/`, `${TICKERS}/*?`],
    },
    {
      userAgent: [...AI_SEARCH_ROBOTS],
      // Specific groups replace *, so repeat all relevant exclusions here.
      allow: [
        ...AI_SEARCH_INSTITUTIONAL_PATHS.map(path => `${path}$`),
        `${TICKERS}/`, '/_next/', '/marketing/', '/favicon.ico$',
        '/robots.txt$', '/sitemap.xml$', '/.well-known/security.txt$', '/.well-known/tdmrep.json$',
      ],
      disallow: ['/', `${TICKERS}/*/`, `${TICKERS}/*?`],
    },
    { userAgent: [...BLOCKED_AI_ROBOTS], disallow: '/' },
  ]
}

export function publicSitemap(baseUrl: string, tickers: string[]): MetadataRoute.Sitemap {
  const symbols = [...new Set(tickers.map(ticker => ticker.trim().toUpperCase()))]
    .filter(ticker => /^(?=.*[A-Z0-9])[A-Z0-9.^=-]{1,32}$/.test(ticker))
    .sort()
  return [
    ...INDEXABLE_PAGES.map(({ path, ...metadata }) => ({ url: `${baseUrl}${path === '/' ? '/' : path}`, ...metadata })),
    ...searchableLegalPaths().map((path) => ({ url: `${baseUrl}${path}`, changeFrequency: 'monthly' as const, priority: 0.3 })),
    ...symbols.map(ticker => ({
      url: `${baseUrl}${companyHref(ticker)}`,
      changeFrequency: 'daily' as const,
      priority: 0.8,
    })),
  ]
}
