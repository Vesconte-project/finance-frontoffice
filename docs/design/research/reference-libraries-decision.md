# Paid reference libraries: not bought (2026-11-30)

**Decision.** We do not pay for Mobbin, Refero or a similar screen library for now. A free, self-made [reference board](../reference-board.md) of public finance and data product pages replaces them. The founder agreed on 2026-11-30 ([FV-12](../founder-verdicts.md), [FV-13](../founder-verdicts.md)).

## The question

Research report [02](02-references.md) recommended Mobbin or Refero through their official MCP servers, so agents could search real shipped screens by state. The founder asked whether that was worth paying for:

> "em relação a mobbin ou refero... não sei se estou disposto a pagar algo que nem sei o que é. investiga melhor isso. vale mesmo a pena pagar por isso? sassframe ou outros que seja gratis poderão ser melhores? ou aliás pensa no que esses websites fazem extamente e se precisamos mesmo do que eles fazem e não de outras coisas que eles fazem"

## What these products are

Searchable archives of screenshots from real, shipped products. An agent searches "empty watchlist" and gets images and descriptions of how other apps solved it. The MCP connection only lets an agent search them by itself.

| | Price (as read on 2026-11-30) | Agent access | Problem for us |
| --- | --- | --- | --- |
| **Mobbin** | Pro at $15/month billed quarterly ($45), or $10/month billed yearly. No monthly plan, no refunds. | Included in Pro | Finance apps are an add-on at $399/month, Team plan only. No confirmation that Koyfin, Simply Wall St, Robinhood or TradingView are in the catalogue. |
| **Refero** | Not published in its docs; no trial | Paid plans only (8,000 calls/month) | Mostly marketing pages and iOS. No finance product confirmed. |
| **Lazyweb** | Agent connection free; full reports about $19/month (unconfirmed) | Yes | New; no web-app flows yet; 20 Koyfin screens, onboarding only. |
| **SaaSFrame and similar** | Free or trial | No | A gallery for people only. |

## Why not now

1. **Our failure was not a lack of inspiration.** It was long copy and agents ignoring a component we already had. The approved rules and the automated copy lint fix that; no image library does.
2. **AI judges visuals poorly.** Asked which of two screens is better, a model was right about 52% of the time, close to chance ([research 04](04-product-process.md), §2.3). More images do not guarantee better design, and they add the risk of copying generic patterns.
3. **What we lack is narrow:** about ten products in our own category (Koyfin, Simply Wall St, Morningstar, Stripe and the like). That is exactly where these libraries are weakest or most expensive.
4. **The most valuable reference is already ours:** the screens the founder accepted (Financials, Fundamentals, the homepage) and the ones he rejected. They go to the critic as calibration ([founder-verdicts.md](../founder-verdicts.md), "Calibration set").

## What we do instead

- **Our own reference board, free.** Screenshots of the public pages of about ten finance and data products, each with a three-line note on what to use and what to avoid. Built on 2026-11-30 (PR #155); index in [`reference-board.md`](../reference-board.md), images on the station only.
- **Public design systems** (Atlassian, Carbon, Primer, Polaris, Stripe Apps), already studied, for state and copy rules.

## When to reassess

After a review round, if critics repeatedly report "no reference for X", the cheapest test is Mobbin Pro for three months ($45). Before paying, check on Mobbin's free pages that the apps we care about are actually in its catalogue. Spending stays the founder's decision, and any account must be a dedicated pipeline account, not a personal one.

## Sources

- [Mobbin pricing](https://mobbin.com/pricing.md), [Mobbin MCP](https://mobbin.com/mcp.md), [Mobbin alternatives](https://mobbin.com/blog/best-mobbin-alternatives)
- [Refero MCP tools](https://doc.refero.design/mcp/tools.md), [Refero plans](https://doc.refero.design/help/plans.md), [Refero getting started](https://doc.refero.design/mcp/getting-started.md)
- [Lazyweb](https://www.lazyweb.com/index.md), [Lazyweb on Koyfin](https://lazyweb.com/company/koyfin), [Lazyweb vs Mobbin vs Refero](https://www.lazyweb.com/compare/lazyweb-vs-mobbin-vs-refero.md)
- [ScreensDesign: TradingView](https://screensdesign.com/apps/tradingview-track-all-markets/)
