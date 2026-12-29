# Edge firewall (Vercel) — configuration and the per-IP limit

Part of ENG-307. Related: ENG-225 (layered limits, AI bots), ENG-139 (Active CPU),
ENG-268 (backend market budget).

This file and `ops/vercel-firewall/` are the reviewed record of the Vercel
Firewall of `finance-frontoffice`. Until now the configuration lived only in the
dashboard. Changing it is a **level-2 operation** (Operações de produção V2, §7):
Francisco publishes; agents prepare, verify and record.

## Current configuration

`ops/vercel-firewall/active.json` holds version 6, published on 2026-12-02 at
20:14 UTC:

- Bot Protection: Challenge.
- AI Bots: AI Crawlers denied, AI Assistants allowed.
- Rule 1: denies on-demand AI agents.
- Rule 2: bypasses Applebot and meta-webindexer on their own networks.
- Rule 3: the per-IP limit below, in **Log** mode. It changes no response.

The custom rules come from `vercel firewall rules list --json`. The managed
section comes from the Vercel API (`get_firewall_config`), because the CLI list
summarises AI Bots as one action.

The Hobby plan allows **3 custom rules**, of which **1 may be a rate limit**. All
three are in use.

## Why an edge limit

On 2026-11-30 one Starlink IP made about 10,100 allowed requests in two hours,
at about 60–67 per minute. It used a real Chrome TLS fingerprint and user agent.
None of the existing layers stops that:

| Layer | Stops | Misses |
| --- | --- | --- |
| AI Bots, rules 1–2 | bots that name themselves | a normal browser user agent |
| Bot Protection | datacenter and non-browser clients | a real browser on a residential network |
| DDoS mitigation | floods (the scanners at about 19 per second) | about 1 per second |
| Backend market budget | data reads per visitor IP | the page render: Vercel has already run the function, and the page answers 200 |

## What the limit does, and what it does not

It is a **ceiling per IP**, not a cure:

- **It caps one IP at 400 counted requests per 10 minutes**, about 2,400 per hour.
  - The 30/11 scraper made 3,600–4,000 per hour. Under the limit it would lose about a third of them.
  - A faster scraper loses more. The Alibaba one in ENG-139 made about 1,100 per hour.
- **The fixed window starts again every 10 minutes.** Hobby has no persistent actions (Pro only), so a client that keeps going still gets 400 per window.
- **A scraper that runs a real browser may solve challenges.** Bot Protection did not stop this one.

What actually reduces the cost of slow scrapers:

- Fewer functions per page: static/ISR public pages (ENG-139).
- The backend budget, which still protects the data.

Anonymous budgets are not raised (ENG-225, 27/10).

## The rule

The rule is in `ops/vercel-firewall/eng-307-rate-limit.json`:

- **Key:** IP. Not JA4: a real Chrome's JA4 is shared by most Chrome users.
- **Window and limit:** a fixed window of 600 s (the Hobby maximum) and **400 requests**.
- **When exceeded:** `log` first. Never `deny`.

Some paths are not counted:

| Not counted | Why |
| --- | --- |
| `/_next/` | static assets, images |
| `/api/webhooks/` | Stripe deliveries |
| `/api/analytics/event` | the usage beacon, now off: only pages opened before the change still send it |
| `/api/model-lab/runs/` | the run page polls every 2 s while its tab is in view, and more slowly after failed reads (`lib/model-lab/run-poll.ts`). It requires sign-in, and the backend limits it per account |
| `/.well-known/`, icons, `robots.txt`, `sitemap.xml` | small and fetched by crawlers |

Everything else is counted, including `/marketing/*` images and `/_vercel/*`. Those
were already in the measured peaks.

**Rule order:** the rule is added after rule 2. Clients that rule 2 bypasses are
therefore never counted (they cannot solve a challenge), and they do not appear
in the Log review.

Measured on 2026-12-01/02 (24 h, 1-minute resolution):

| Client | Per minute (peak) | Per 10 minutes (peak) |
| --- | --- | --- |
| Founder and QA agents (home IP) | 80 | 213 |
| Phone on a mobile network | 102 | 320, including assets and analytics |
| Scraper of 2026-11-30 | 60–67 | 600–670, sustained for over 2 hours |

A one-minute window cannot separate the scraper from people: human bursts are
higher. Duration separates them, so the window is the longest the plan allows.
Without the excluded paths, the human maximum is about 250 in 10 minutes. That
is about 1.6× headroom, and the test requires at least 1.5×.

## Plan

Run every command from a scratch directory, with
`VERCEL_ORG_ID=team_xmbARdR76ypZPIvdw2S30kv7` and
`VERCEL_PROJECT_ID=prj_iomBtqcAVyvxbizw4ZiqoQcLqgXo`.

1. **Apply in Log.** Done on 2026-12-02 at 20:14 UTC (version 6), by an agent on
   Francisco's explicit approval in the session. The commands were:

   ```bash
   vercel firewall diff        # must show: No pending changes
   vercel firewall rules add --json "$(cat ops/vercel-firewall/eng-307-rate-limit.json)" --yes
   vercel firewall diff        # must show exactly one added rule
   vercel firewall publish --yes
   ```

   The diff before publishing showed exactly one added rule, and the published
   rule equals `eng-307-rate-limit.json`. `eng-307-search-bypass.json` is still
   unpublished.
2. **Verify** within an hour:
   - `vercel firewall status` shows 3 rules.
   - `/` opens in a browser.
   - `GET /api/webhooks/stripe` answers 405.

   Result on 2026-12-02: status shows 3 active rules. `curl` to `/` and to the
   webhook got 429 with `x-vercel-mitigated: challenge` from
   `managed_bot_protection`, the existing Bot Protection challenging a
   non-browser client, not this rule. So check `/` in a browser and the 405 with a
   browser user agent; Stripe delivery is visible in the Stripe dashboard.
3. **Review after 7 days.** Hobby keeps 24 hours, so read it daily, including the
   day after a sitemap change:
   - `vercel firewall overview` and `vercel firewall traffic list`;
   - `vercel firewall traffic list --action log --dimension ip --dimension user-agent`.

   List every IP the rule logged, with its network.
4. **Before Challenge**, three conditions:
   - **No legitimate client crossed the limit:** no residential, mobile or founder
     IP, and no verified bot.
   - **Search crawlers are bypassed.** A crawler can fetch 600 sitemap pages from
     one IP in 10 minutes, and it cannot solve a challenge. Replace rule 2 with
     `ops/vercel-firewall/eng-307-search-bypass.json`: the same Applebot and
     meta-webindexer groups, plus Googlebot on AS15169 and bingbot on AS8075.
     Each one is matched by name and by its own network, as crawl-policy.md
     requires; rule 1 still denies Google-Agent first.
     On 2026-12-02 Bot Protection challenged 5 `Googlebot` requests from Google
     LLC AS36040 (136.22.x.x), all to `/robots.txt`. The replacement only covers
     AS15169, so decide whether AS36040 belongs in it before publishing.
   - **A challenged `fetch()` is handled.**
     - Navigations recover: a failed RSC request falls back to a full page load,
       where the person sees the check.
     - In-page reads do not: `browserRead`, `labFetch`, search and charts receive
       challenge HTML and show an error. Before Challenge, either make the shared
       clients reload the page on a non-JSON 403/429 from the firewall, or record
       that this degradation is accepted.
5. **Switch to Challenge.**
   - Set `rateLimit.action` to `challenge` in `eng-307-rate-limit.json` by PR.
   - Then:

     ```bash
     vercel firewall rules edit "Search crawlers in AI category (phase 2)" --json "$(cat ops/vercel-firewall/eng-307-search-bypass.json)" --yes
     vercel firewall rules edit "Edge volume per IP (ENG-307)" --json "$(cat ops/vercel-firewall/eng-307-rate-limit.json)" --yes
     vercel firewall diff
     vercel firewall publish --yes
     ```

   - A person who solves the check gets a 1-hour session in that browser
     ([firewall concepts](https://vercel.com/docs/vercel-firewall/firewall-concepts)).
   - In `vercel firewall traffic list --action challenge`, compare challenges
     served with the clients that kept going. A scraper that solves them is not
     stopped by this rule.

**Rollback:**

```bash
vercel firewall rules remove "Edge volume per IP (ENG-307)" --yes
vercel firewall publish --yes
```

In Log mode the rule changes nothing.

## Known limits

- Counters are per Vercel region, not global.
- Many people can share one IP behind carrier NAT: Starlink, mobile networks and
  offices. With today's traffic (a few people a day) this is unlikely to trip the
  limit, but it is the main risk as traffic grows. Every review must look at it
  again.
- Long Playwright or agent runs against production from one IP count. Run QA
  against local or Preview servers.
- The edge limit protects Vercel's resources. The backend budget still protects
  the data: neither replaces the other.

Keep `active.json` and the rule JSON in step with every publish.
`tests/edge-firewall-policy.test.ts` guards the exclusions, the rule order and the
Hobby limits.
