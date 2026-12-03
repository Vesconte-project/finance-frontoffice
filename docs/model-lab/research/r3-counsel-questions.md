# Questions for counsel: showing backtest and model results to users

**Draft for the founder, 2026-12-02. Not legal advice and no legal conclusion.** Everything under "What we need to know" is a question. Facts come from the code and docs named; anything marked *(fill in)* is something only the founder knows.

## 1. The facts to give counsel (one paragraph each)

- **What users do.** In the Model Lab a user writes a thesis ("rise", "outperform a benchmark", etc.), chooses US stocks from today's registry, and runs a walk-forward model and a backtest on past data. The platform shows the result: net return after costs, equity curve against a benchmark (SPY, QQQ, VTI or IWM), excess return, Sharpe, drawdown, and soon a "claim" judged with a hold-out. The user owns the thesis and the experiment is private to the account (`finance-frontoffice/docs/product/decision-register.md`, Model Lab entry, 2026-10-21).
- **What the platform says about itself.** The Models page says: "This shows what happened in past data. It is not a forecast and it is not investment advice" (`app/(app)/models/page.tsx:45`). The FAQ says rankings, signals and AI analysis are "general research, the same for every reader" and not personal advice (`lib/faq-content.ts:200`). The decision register says the platform "shows numbers against thresholds and never writes a verdict about a thesis".
- **Plans.** Free, Pro (EUR 3.99/month) and Premium (EUR 9.99/month), differing by credits, storage and live model slots (1, 3, 5) (`decision-register.md:10`; plan gating in `lib/account-plan.ts`: AI research, Model Lab tests, picks in rank order, spreadsheet export). Billing runs through Stripe monthly periods. Model Lab results are planned to stay on an `internal` plan until counsel answers (Model Lab plan, decision 5).
- **What the results really are.** Past-data simulations on a universe of *today's* listings (survivorship bias, ENG-82), with no delisted companies; price return, not total return, for the portfolio and the benchmark (R1 note); a short default history of 3 years; many variants can be tried and only some kept (multiple testing, hence a planned trial ledger and hold-out). Costs are assumed, not observed.
- **What may come next.** A kept model can become a "live" model that makes daily predictions, be put forward for review, and later feed signals to other users. Today Signals is closed by the founder's six gates (`decision-register.md:11-18`).
- **Who and where.** Company, seat, regulatory status, and countries where users sign up: *(fill in)*. Other relevant products on the site that look like recommendations: weekly picks and ranked picks lists.

## 2. Questions to ask

### A. Does the regime apply to us at all?
1. Given what we do and charge, are we providing investment advice, portfolio management, investment research, or an information/education tool? What facts would move us between those?
2. Which regimes apply to us today, given where the company is seated and where users live: Portugal and the EU (MiFID II and national rules, CMVM), the UK (FCA), the US (SEC), others? Do we need to be registered or authorised anywhere, or exempt, to run this?
3. Does a user who runs a backtest on their own idea, with their own choices, change the answer compared with us publishing results of our own models?
4. Does charging EUR 3.99-9.99/month for access to the tool matter, compared with giving it away?

### B. Hypothetical and simulated performance
5. In the US: is a backtest the user runs themselves "hypothetical performance" in an advertisement under the SEC Marketing Rule (Rule 206(4)-1)? Does it matter whether the user or we generated it, and whether we are an adviser at all? (In September 2023 the SEC charged nine advisers over hypothetical performance shown to the general public on websites, USD 850,000 in combined penalties: [SEC press release 2023-173](https://sec.gov/news/press-release/2023-173).)
6. In the EU: do the rules on simulated past performance in the MiFID II marketing rules (Delegated Regulation 2017/565, Article 44) apply to simulated results of strategies on listed shares shown to retail users? What must the warning say and where? Does the rule need the simulation to rest on actual past performance of the same instruments, and does a model with a tuned strategy meet that?
7. In the UK: does COBS 4.5A or 4.6 apply (past, simulated past and future performance), and does the FCA's view that the rules "would not normally apply" to purely informative or educational material help us? What makes material educational?
8. Which content counts as the promotion: the result page, the thumbnail on the home list, an exported spreadsheet, a shared link, a screenshot a user posts, an email alert?
9. What disclosures would you require next to every simulated figure? (We can show: assumptions, costs, period, benchmark type, number of variants tried, survivorship note, "not a forecast".) Are they enough, and does placement or size matter?
10. If we show a hold-out result next to the tuning result, or show the best of many variants, does that need extra wording?

### C. What we show, and when
11. May we show results to Free users, to paying users only, or to nobody outside the team until we have an answer? Is it safer to show the figure with the assumptions than to hide the figure?
12. May the platform judge a user's claim ("this beat the benchmark after costs, on data it had not seen") without that being a recommendation or a performance claim by us?
13. If users can share a result (to admins today, possibly publicly later): who is the advertiser, and does a public share link change the analysis?
14. Is a "model card" for a kept model a performance advertisement? What if the model later runs live and its live results are shown beside the backtest?

### D. From simulation to signals
15. At what point does a live model's output to other users stop being research and become a personal recommendation or portfolio service? What controls (identical output for all readers, no personal data used, no execution) keep us on the research side?
16. Do the weekly picks and "picks in rank order" need any change if backtests support them?
17. If a user acts on a result and loses money, what is our exposure, and what must the terms of service and the interface say? Do the existing wording ("not investment advice") and the terms need your review?

### E. Data and records
18. Our price data comes from a consumer source (Yahoo through `yfinance`) and, for delisting data, we are considering a vendor whose public licence is personal-use only (R2 note). Can we show derived results to paying users under those terms? What licence language should we ask vendors for?
19. What records must we keep for anything shown (versions of the model, the data, the assumptions, the text shown), and for how long? Our current plan keeps scalars and hashes until the account is deleted and purges bundles after 30 days.
20. Are there data-protection points in storing users' theses and results (GDPR, controller and processor roles) and in sharing them with our admins?

### F. Practical
21. What is the smallest change that lets us open results to users in the next month: wording, gating by plan, a geographic block, or something else?
22. What do you need from us to give a written answer, how long will it take, and what will it cost? Which of these questions can wait?

## 3. What to bring
- The two Model Lab result pages (a screenshot of a run page, once the redesign shows one) and the FAQ text.
- The plan page text and prices; the terms of service and privacy policy drafts.
- A one-page description of the roadmap steps in section 1 ("what may come next").
- The list of countries where you expect users in the next 12 months.

## 4. Sources used for the framing (check them; I did not rely on them for any conclusion)
- [SEC press release 2023-173, 2023-09-11](https://sec.gov/news/press-release/2023-173): nine advisers, hypothetical performance, USD 850,000 total.
- [Delegated Regulation (EU) 2017/565, Article 44 (legislation.gov.uk copy)](https://legislation.gov.uk/id/eur/2017/565/article/44) and the [FCA Handbook COBS 4.6](https://handbook.fca.org.uk/handbook/COBS/4/6.html): simulated past performance. The search results flagged that the UK copy of Article 44 may differ from the EU original and that COBS 4.6 was updated on 2026-04-06. Counsel should read the live texts.
