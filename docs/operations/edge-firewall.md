# Edge firewall (Vercel) — configuration and the per-IP limit

Part of ENG-307. Related: ENG-225 (layered limits, AI bots), ENG-139 (Active CPU),
ENG-268 (backend market budget).

This file and `ops/vercel-firewall/` are the reviewed record of the Vercel
Firewall of `finance-frontoffice`. Until now the configuration lived only in the
dashboard. Changing it is a **level-2 operation** (Operações de produção V2, §7):
Francisco publishes; agents prepare, verify and record.

## Current configuration

`ops/vercel-firewall/active.json` holds version 5, captured on 2026-12-02 and
unchanged since 2026-11-07:

- Bot Protection: Challenge.
- AI Bots: AI Crawlers denied, AI Assistants allowed.
- Rule 1: denies on-demand AI agents.
- Rule 2: bypasses Applebot and meta-webindexer on their own networks.

The Hobby plan allows **3 custom rules**, of which **1 may be a rate limit**. Two
are in use.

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

## The rule

The rule is in `ops/vercel-firewall/eng-307-rate-limit.json`:

- **Key:** IP. Not JA4: a real Chrome's JA4 is shared by most Chrome users.
- **Window and limit:** a fixed window of 600 s (the Hobby maximum) and **400 requests**.
- **What counts:** every path except `/_next/`, `/api/webhooks/` (Stripe),
  `/api/analytics/event`, `/api/model-lab/runs/` (the run page polls every 2 s),
  `/.well-known/`, the icons, `robots.txt` and `sitemap.xml`.
- **When exceeded:** `log` first. Never `deny`.

Measured on 2026-12-01/02 (24 h, 1-minute resolution):

| Client | Per minute (peak) | Per 10 minutes (peak) |
| --- | --- | --- |
| Founder and QA agents (home IP) | 80 | 213 |
| Phone on a mobile network | 102 | 320, including assets and analytics |
| Scraper of 2026-11-30 | 60–67 | 600–670, sustained for over 2 hours |

A one-minute window cannot separate the scraper from people: human bursts are
higher. Duration separates them, so the window is the longest the plan allows.
Without the excluded paths, the human maximum is about 250 in 10 minutes. That
leaves about 1.6× headroom.

Verified bots are **not** exempt from custom rules. Googlebot spreads across many
IPs and was seen 8 times in a day.

## Plan

1. **Apply in Log.** This is Francisco's step. From a scratch directory, with
   `VERCEL_ORG_ID=team_xmbARdR76ypZPIvdw2S30kv7` and
   `VERCEL_PROJECT_ID=prj_iomBtqcAVyvxbizw4ZiqoQcLqgXo`:

   ```bash
   vercel firewall diff        # must show: No pending changes
   vercel firewall rules add --json "$(cat ops/vercel-firewall/eng-307-rate-limit.json)" --yes
   vercel firewall diff        # must show exactly one added rule
   vercel firewall publish
   ```

   On 2026-12-02 this exact JSON was staged, accepted and then discarded to check
   that Vercel accepts it. It was never published.
2. **Verify** within an hour:
   - `vercel firewall status` shows 3 rules.
   - `/` opens in a browser.
   - `GET /api/webhooks/stripe` answers 405.
3. **Review after 7 days.** In `vercel firewall overview` and
   `vercel firewall traffic list`, look at the hits logged by the rule. Hobby keeps
   24 hours, so read it daily or on the days that matter. List every IP that would
   have been limited, with its network.
4. **Switch to Challenge** only if no residential, mobile, founder or verified-bot
   IP crossed the limit. Set `rateLimit.action` to `challenge` in the JSON here
   (by PR), then run
   `vercel firewall rules edit "Edge volume per IP (ENG-307)" --rate-limit-action challenge --yes`,
   check `vercel firewall diff`, and publish. A person who trips it solves one
   browser check and gets a 1-hour session. If a legitimate client crossed the limit, raise the limit or add an
   exclusion, update the JSON here, and log for another 7 days.

**Rollback:** `vercel firewall rules remove "Edge volume per IP (ENG-307)"`, then
`vercel firewall publish`. In Log mode the rule changes nothing, so rollback is
only needed after the switch to Challenge.

## Known limits

- Counters are per Vercel region, not global.
- Many people can share one IP behind carrier NAT: Starlink, mobile networks and
  offices. With today's traffic (a few people a day) this is unlikely to trip the
  limit, but it is the main risk as traffic grows. The 7-day review must look at
  it again.
- Long Playwright or agent runs against production from one IP count. Run QA
  against local or Preview servers.
- The edge limit protects Vercel's resources. The backend budget still protects
  the data: neither replaces the other, and anonymous budgets are not raised
  (ENG-225, 27/10).

Keep `active.json` and the rule JSON in step with every publish.
`tests/edge-firewall-policy.test.ts` guards the exclusions and the Hobby limits.
