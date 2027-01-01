# Public crawling policy

The sitemap and robots policy share `lib/crawl-policy.ts`. Index the canonical
institutional pages (`/`, `/product`, `/pricing`, `/faq`, `/about`), `/markets`,
the four public Picks landing pages (including their anonymous previews), and
only `/stocks/{ticker}` and `/funds/{ticker}`. A `/legal/*` document joins the list when it is in force,
except the ones that print the operator's identity: those carry `noindex` and stay out
of the sitemap (`searchableLegalPaths()` in `lib/legal/index.ts`). Redirect aliases, models/research, calendars and
personal/authenticated pages are absent.
All ticker subpages, including events, ownership, relationships, signals and
financials, and query variants are disallowed: the overview is the search entry
point; detail views multiply backend work and add little discovery value.
Rendering assets remain crawlable. This is a crawl allowlist, not access control.

## Crawler groups

Googlebot, Bingbot and Applebot get the full ordinary public allowlist above. The
AI search agents that cite sources and, per their operators, do not train
(`AI_SEARCH_ROBOTS`: OAI-SearchBot, Claude-SearchBot, PerplexityBot, DuckAssistBot,
MistralAI-Index, Amzn-SearchBot and meta-webindexer) may crawl only `/`, `/product`,
`/pricing`, `/faq`, `/about` and `/stocks/{ticker}` and `/funds/{ticker}`; static assets and
robots/sitemap stay accessible. Their group repeats every exclusion because it
replaces the wildcard group. Markets and Picks are in the general sitemap but
excluded for these agents. The one sitemap advertises the general public indexable
set; it is not an access grant to every crawler. APIs, accounts, query variants and
all ticker subpages are excluded for every permitted search crawler.

Training and usage-control tokens and on-demand agents (`BLOCKED_AI_ROBOTS`) get
deny-all groups, including ChatGPT-User, Claude-User, Perplexity-User,
MistralAI-User, Amzn-User, Meta-ExternalFetcher and Google-Agent. Applebot-Extended
is denied, so Applebot's data stays out of Apple model training while Apple search
can still index. Search permission does not imply permission for the matching
user-triggered fetcher; some answers may still fail to fetch a live page. Do not
promise complete chatbot reachability.

## Edge enforcement

robots.txt does not override the edge rules in the Vercel Firewall
(`docs/operations/edge-firewall.md`). Any edge exception for a crawler is narrow and
verified: matched by name and by the operator's own network, never a broad bypass
that silently removes traffic controls. Permitted search traffic can share or rotate
operator IPs and hit backend budgets; measure it before changing edge rules rather
than raising anonymous quotas.

## Operator token audit

Each row was checked against the official page linked in it. These are operator
statements, not observed compliance tests. No UA string establishes identity.

| Tokens in policy | Purpose and robots behavior | Official source |
| --- | --- | --- |
| `Googlebot` | Ordinary search; respects REP. General public allowlist. | [Google common crawlers](https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers) |
| `Bingbot` (HTTP UA `bingbot`) | Ordinary search; respects robots. General public allowlist. | [Bing crawlers](https://www.bing.com/webmasters/help/which-crawlers-does-bing-use-8c184ec0) |
| `OAI-SearchBot`, `GPTBot` | Separate search/training controls; allow only the first on the restricted set. | [OpenAI bots](https://developers.openai.com/api/docs/bots) |
| `ChatGPT-User` | Certain user-initiated fetches; robots rules **may not apply**. Deny is a preference, requiring edge enforcement. | [OpenAI bots](https://developers.openai.com/api/docs/bots) |
| `Claude-SearchBot`, `ClaudeBot`, `Claude-User` | Search, training, on-demand respectively. Anthropic declares robots compliance for all three, including User. Only SearchBot is allowed selectively. | [Anthropic Privacy Center](https://privacy.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler) |
| `PerplexityBot`, `Perplexity-User` | Search respects robots; User generally **ignores robots**. Only Bot is allowed selectively. Neither is described as a foundation-model training crawler. | [Perplexity crawlers](https://docs.perplexity.ai/docs/resources/perplexity-crawlers) |
| `Google-Extended` | Robots usage-control token, no separate HTTP UA. Controls Gemini training and certain grounding uses, not Google Search inclusion/ranking. Denied. | [Google common crawlers](https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers) |
| `Google-Agent`, `Google-GeminiNotebook` | User-triggered fetchers generally **ignore robots**; denied preference only. Current Notebook token replaces Google-NotebookLM, supported only until August 2026. | [Google user-triggered fetchers](https://developers.google.com/crawling/docs/crawlers-fetchers/google-user-triggered-fetchers) |
| `Applebot-Extended` | Robots training-use token; does not crawl itself. Blocking it does not block Apple search. Denied. | [Applebot](https://support.apple.com/en-us/119829) |
| `CCBot` | Common Crawl corpus collection; operator documents robots opt-out. Denied. | [Common Crawl](https://commoncrawl.org/ccbot) |
| `meta-externalagent`, `meta-externalads` | Model/product collection and advertising; official robots controls. Denied. | [Meta crawlers](https://developers.facebook.com/docs/sharing/webmasters/web-crawlers/) |
| `meta-webindexer` | Meta AI search indexing ("helps us cite and link to your content"); respects robots. Restricted AI-search group. | [Meta crawlers](https://developers.facebook.com/docs/sharing/webmasters/web-crawlers/) |
| `meta-externalfetcher` | On-demand/agentic fetches; **may bypass robots**. Denied preference only. | [Meta crawlers](https://developers.facebook.com/docs/sharing/webmasters/web-crawlers/) |
| `Amazonbot`, `Amzn-User` | Product improvement and "may be used to train Amazon AI models"; on-demand Alexa fetches that **may not follow all directives**. Denied. | [Amazon bots](https://developer.amazon.com/en/amazonbot) |
| `Amzn-SearchBot` | Alexa search; "does not crawl content for generative AI model training". Restricted AI-search group. | [Amazon bots](https://developer.amazon.com/en/amazonbot) |
| `MistralAI-Index` | Mistral search; content "not used for generative AI training of any kind". Restricted AI-search group. | [Mistral crawlers](https://docs.mistral.ai/robots) |
| `MistralAI-Training`, `MistralAI-User` | Training dataset collection; on-demand fetches for Vibe users. Denied. | [Mistral crawlers](https://docs.mistral.ai/robots) |
| `DuckAssistBot` | Real-time fetches for DuckDuckGo AI-assisted answers with citations; "not used in any way to train AI models"; opt-out by robots. Restricted AI-search group. | [DuckAssistBot](https://duckduckgo.com/duckduckgo-help-pages/results/duckassistbot) |
| `Applebot` | Search for Spotlight, Siri and Safari; its data "may also be used to help train Apple foundation models" unless Applebot-Extended is disallowed, which it is. General search allowlist. | [Applebot](https://support.apple.com/en-us/119829) |
| `xAI-Grok`, `GrokBot`, `Grok-DeepSearch` | **No official xAI documentation or IP ranges found.** Third-party directories disagree on the token, and some Grok traffic reportedly uses generic browser user agents from data centres. Precautionary deny; does **not** count as protection. | none (third-party only) |
| `Diffbot`, `Diffbot-User` | Search/knowledge graph and on-demand; not foundation-model training per operator. Robots respected by default, but hosted crawls can override it. Both denied. | [Diffbot robots FAQ](https://www.diffbot.com/docs/crawl/faq/robots-txt) |
| `Bytespider` | Token confirmed in official Toutiao documentation. That page describes search, not an explicit AI-training purpose, and does not establish robots compliance. Denied; compliance **unconfirmed**, not asserted to ignore REP. | [Toutiao: About Bytespider](https://zhanzhang.toutiao.com/docs/intro/26899) |
| `anthropic-ai`, `cohere-ai` | Existing precautionary deny tokens. Current operator documentation confirming these exact tokens/robots behavior was **not found**. Do not represent them as verified current training identities. | [Anthropic current token list](https://privacy.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler); no matching Cohere primary page found |

The two precautionary legacy tokens remain an
explicit evidence gap, not a claim of official confirmation. Unknown or future
AI operators cannot be exhaustively denied by a finite robots token list.
The inline legacy-token comments explicitly state that these two tokens do not
count as protection. Bytespider is also blocked at the edge by the Vercel AI Bots rule, independently
of robots compliance.

No Crawl-delay promise: Google ignores it. Actual protection is Vercel Firewall,
backend admission/rate budgets, and cache behind admission. robots.txt is voluntary
and never establishes confidentiality. A disallowed URL can still appear in
search; removing already indexed URLs needs a separate noindex/removal plan.

Sitemap generation makes at most one backend instrument-index request. No guessed lastModified timestamps are
published; the index does not supply a content modification date. Failed
index reads preserve the useful static entries. No authenticated response is
cached, and the backend helper keeps its no-store policy.

Tests (`npm run verify`) cover longest-match precedence, general-search access to
every generated URL, restricted AI-search access, blocked-token denial, private and
heavy paths, query variants, ticker normalisation and truthful modification metadata.
