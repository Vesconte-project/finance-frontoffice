import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { companyHref, instrumentHref, movedAddresses, readInstrumentPath, tabAt } from '../lib/instruments/href'
import { companyTabs, INSTRUMENT_KINDS } from '../lib/instruments/kinds'
import { SIGNALS_PUBLISHED } from '../lib/signals-publication'

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8')
}

function walkRuntimeFiles(relativeDir: string): string[] {
  const directory = path.join(process.cwd(), relativeDir)
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const relativePath = path.join(relativeDir, entry.name)
    if (entry.isDirectory()) return walkRuntimeFiles(relativePath)
    return /\.(ts|tsx|js|jsx|mjs)$/.test(entry.name) ? [relativePath] : []
  })
}

test('ticker navigation exposes a stable horizontal Research hierarchy', () => {
  const navigationComponent = readRepoFile('components/instruments/ResearchTabBar.tsx')
  const navigationStyles = readRepoFile('components/instruments/ResearchTabBar.module.css')
  const overview = readRepoFile('components/stocks/StockOverviewClient.tsx')
  const identity = readRepoFile('components/stocks/StockTickerIdentity.tsx')
  const compactChrome = readRepoFile('components/instruments/CompanyBand.tsx')
  const frame = readRepoFile('components/instruments/InstrumentFrame.tsx')
  const route = readRepoFile('components/instruments/InstrumentRoute.tsx')
  const company = readRepoFile('components/instruments/pages/company.tsx')
  const tickerLayoutStyles = readRepoFile('components/instruments/InstrumentFrame.module.css')
  const tickerLoading = readRepoFile('app/(app)/stocks/[ticker]/loading.tsx')
  const researchLoading = readRepoFile('components/instruments/ResearchLoading.tsx')
  const researchLoadingStyles = readRepoFile('components/instruments/ResearchLoading.module.css')
  const loadingPulse = readRepoFile('components/ui/LoadingPulse.tsx')
  const loadingPulseStyles = readRepoFile('components/ui/LoadingPulse.module.css')
  const tickerUniverse = readRepoFile('components/stocks/TickerUniverse.tsx')

  assert.deepEqual(INSTRUMENT_KINDS.company.tabs.map(({ label }) => label), ['Overview', 'Fundamentals', 'Financials', 'Valuation', 'Signals', 'Rankings', 'Events', 'Relationships', 'Business', 'Ownership & Capital', 'AI Research', 'Methodology'])
  assert.doesNotMatch(navigationComponent, /button|menu|More|chevron|ArrowDown|Escape|useSearchParams/)
  assert.match(navigationComponent, /activeRail/)
  assert.match(navigationStyles, /\.root::after/)
  assert.match(navigationStyles, /\.activeRail/)
  assert.match(navigationStyles, /prefers-reduced-motion: reduce/)
  assert.match(overview, /id="fundamentals"/)
  const technicals = readRepoFile('components/stocks/TechnicalsChapter.tsx')
  assert.match(technicals, /id="signals"/)
  assert.match(overview, /id="relationships"/)
  assert.doesNotMatch(overview, /TickerUniverse|StockTickerIdentity|data-ticker-hero/)
  assert.match(identity, /data-selected-ticker-node/)
  assert.match(identity, /data-selected-ticker-anchor/)
  assert.doesNotMatch(compactChrome, /TickerRelationshipField/)
  assert.match(frame, /TickerUniverse/)
  assert.match(compactChrome, /StockTickerIdentity/)
  assert.match(compactChrome, /<InstrumentTabs kind="company"/)
  assert.match(compactChrome, /state="ready"/)
  // The layout asks what kind of page the ticker has, then, briefly, which tabs there are, and waits
  // for nothing of the company: its band streams.
  assert.match(company, /band: <Band ticker=\{ticker\} \/>/)
  assert.deepEqual(route.match(/export function instrumentLayout[\s\S]*?\n}/)?.[0].match(/await [\w.]+/g), ['await params', 'await livesAt', 'await findInstrument'])
  assert.deepEqual(company.match(/async find\([\s\S]*?\n    return \{/)?.[0].match(/await [\w.]+/g), ['await assistantReleased'])
  assert.doesNotMatch(frame, /\bawait\b|<Suspense/)
  assert.match(tickerLayoutStyles, /margin-top: calc\(var\(--ticker-header-offset\) \* -1\)/)
  assert.match(tickerLayoutStyles, /app-header__inner/)
  assert.match(tickerLoading, /InstrumentLoading/)
  assert.doesNotMatch(tickerLoading, /Skeleton|Card|animate-pulse/)
  // No tab has a heading of its own, so none shows one while it loads.
  assert.doesNotMatch(researchLoading, /ResearchViewShell|<h\d|<header/)
  assert.match(researchLoading, /LoadingPulse/)
  assert.doesNotMatch(researchLoading, /Resolving evidence|Gathering evidence|Building the next research view|<svg|<path/)
  assert.match(researchLoadingStyles, /120ms/)
  assert.match(researchLoadingStyles, /prefers-reduced-motion: reduce/)
  assert.match(loadingPulse, /data-loading-pulse/)
  assert.match(loadingPulse, /role="status"/)
  assert.match(loadingPulseStyles, /loading-point-phase/)
  assert.match(loadingPulseStyles, /prefers-reduced-motion: reduce/)
  assert.match(compactChrome, /loading/)
  assert.doesNotMatch(overview, /selectedConnector/)
  // The universe behind the band turns around the selected ticker's own node.
  assert.match(tickerUniverse, /data-ticker-universe/)
  assert.match(tickerUniverse, /data-selected-ticker-anchor/)
  assert.match(tickerUniverse, /reducedMotion/)
  assert.match(technicals, /label="Technicals"/)
  assert.match(overview, /label="Fundamentals"/)
  assert.match(overview, /label="Relationships"/)
  // The same block as on the page of a fund, from the prices of the page.
  assert.match(overview, /<ListingTechnicals\s[^>]*technicals=\{technicals\}/)
  assert.match(readRepoFile('components/instruments/fund/FundTechnicals.tsx'), /<ListingTechnicals\s/)
  assert.match(overview, /data-overview-grade/)
  assert.match(overview, /ScorecardDisc/)
  assert.match(overview, /<RsiLine readings=\{technicals\.readings\}/)
  // Relationships (Spec PRD-78): ticker, name, "Moves with it", strength as a bar, today's change; no confidence, no dashes.
  assert.match(overview, /Moves with it/)
  assert.match(overview, /data-strength-bar/)
  assert.doesNotMatch(overview, /Confidence|formatConfidence|data-relationship-topology/)
  assert.doesNotMatch(overview, /relationship-orbit-preview|GradeRing/)
  assert.doesNotMatch(overview, /navigationSlot|watchlistSlot/)
  assert.match(overview, /data-fundamental-cards/)
  assert.doesNotMatch(overview, /snapshotAxes|snapshotAxisLabels|Why this grade\?|Shared across perspectives|Canonical grade/)
  assert.doesNotMatch(overview, /Is now a good moment|Is the business attractive|What is moving with it|What shapes this asset/)
  assert.doesNotMatch(overview, /Continue researching|Go deeper|Lens score/)
  assert.doesNotMatch(overview, /strokeDasharray=.*clamped/)
  assert.doesNotMatch(overview, /View fundamental details|SignalFlowStream|SignalDistributionBubbleCluster|RegimeHistoryChart/)
  assert.doesNotMatch(overview, /AiAnalystPanel|Research Copilot/)
})

test('the retired perspective system is absent and its motion survives as a generic selector', () => {
  const overview = readRepoFile('components/stocks/StockOverviewClient.tsx')
  const selector = readRepoFile('components/ui/ExpandingSelector.tsx')
  const runtime = ['app', 'components', 'lib']
    .flatMap(walkRuntimeFiles)
    .map(readRepoFile)
    .join('\n')

  assert.match(selector, /role="radiogroup"/)
  assert.match(selector, /role="radio"/)
  assert.match(selector, /wrapIndex/)
  assert.match(selector, /Previous view:/)
  assert.match(selector, /Next view:/)
  assert.match(selector, /onPointerMove/)
  assert.match(selector, /ArrowRight/)
  assert.match(selector, /onValueChange/)
  assert.doesNotMatch(selector, /usePathname|useRouter|useSearchParams|window\.history|investment/i)
  assert.doesNotMatch(runtime, /investment-lens|PerspectiveDial|ResearchPerspectiveControl|data-perspective-dial/)
  assert.doesNotMatch(overview, /initialLens|data-lens|lensScore/)
})

test('Relationships reads the weekly atlas: the company\'s region and the companies it moves with', () => {
  const place = readRepoFile('components/atlas/CompanyAtlasPlace.tsx')
  const page = readRepoFile('components/instruments/pages/company-relationships.tsx')

  assert.match(page, /getAtlasCompany\(ticker\)/)
  assert.match(page, /CompanyAtlasPlace/)
  assert.match(page, /showHeader=\{false\}/)
  // Signed out the atlas sends no ties: the page invites the reader, it never shows a placeholder value.
  assert.match(page, /sign_in_required/)
  assert.match(page, /Create a free account/)
  // Global rules (Spec PRD-78): chapters, no internal language, no dashes for missing values.
  assert.match(place, /<ResearchChapter/)
  assert.match(place, /id="related-companies"/)
  // The ties are drawn as an orbit in the atlas's region colours; ties that need an account are shown locked,
  // never placed by region or strength, and opening them invites the reader to create an account.
  const orbit = readRepoFile('components/atlas/RelationshipOrbit.tsx')
  assert.match(page, /getAtlasOverview\(0\)/)
  assert.match(page, /zoneHues/)
  assert.match(place, /<RelationshipOrbit/)
  assert.match(place, /neighbourCount/)
  // The company's own region and the week are labelled facts; the reading of a tie sits beside the orbit.
  assert.match(place, /data-atlas-facts/)
  assert.match(place, /<OrbitReading variant="aside"/)
  assert.match(orbit, /<OrbitReading variant="overlay"/)
  assert.match(orbit, /orbitGeometry/)
  assert.match(orbit, /<Dialog/)
  assert.match(orbit, /Create account/)
  assert.doesNotMatch(page, /relationship endpoint|How to read relationships|Coverage:|methodology#relationships|getViewerUserId/)
  assert.doesNotMatch(place, /'—'/)
  assert.match(readRepoFile('components/stocks/StockMethodologyResearch.tsx'), /id="relationships"/)
})

test('legacy ticker detail routes resolve to stable research destinations', () => {
  const places = new Map(movedAddresses().map(({ source, destination, permanent }) => [source, { destination, permanent }]))
  for (const [old, now] of [['financials/:statement', 'financials'], ['holdings-dividends', 'fundamentals'], ['profile', 'business']])
    assert.deepEqual(places.get(`/stocks/:slug/${old}`), { destination: `/stocks/:slug/${now}`, permanent: true }, old)
  assert.match(readRepoFile('components/instruments/pages/company-business.tsx'), /StockBusinessResearch/)
  assert.match(readRepoFile('components/instruments/pages/company-fundamentals.tsx'), /StockFundamentalsResearch/)
  assert.match(readRepoFile('components/instruments/pages/company-financials.tsx'), /StockFinancialsResearch/)
})

test('Phase 2 research views preserve local state and do not simulate statement data', () => {
  const navigation = readRepoFile('components/instruments/ResearchTabBar.tsx')
  const tabs = readRepoFile('components/instruments/CompanyBand.tsx')
  const shell = readRepoFile('components/stocks/ResearchViewShell.tsx')
  const business = readRepoFile('components/stocks/StockBusinessResearch.tsx')
  const fundamentals = readRepoFile('components/stocks/StockFundamentalsResearch.tsx')
  const researchLoadingView = readRepoFile('components/instruments/ResearchLoading.tsx')
  const financials = readRepoFile('components/stocks/StockFinancialsResearch.tsx')
  const overviewLink = readRepoFile('components/stocks/ResearchOverviewLink.tsx')
  const contract = readRepoFile('docs/features/ticker-research-views.md')

  assert.deepEqual(INSTRUMENT_KINDS.company.row, { analytics: 'ticker_research_nav', label: 'Ticker research' })
  assert.match(navigation, /scrollTo/)
  assert.match(navigation, /activeRail/)
  assert.doesNotMatch(navigation, /ArrowDown|Escape|aria-haspopup|role="menu"/)
  assert.doesNotMatch(navigation, /Perspective|Company & fund|Market evidence/)
  assert.doesNotMatch(tabs, /useSearchParams|parseInvestmentLens/)
  assert.match(tabs, /<Suspense fallback=\{<CompanyBandSoon /)
  assert.doesNotMatch(shell, /Research breadcrumb|assetContext/)
  assert.match(business, /label="How the business works"/)
  assert.match(readRepoFile('components/stocks/WhatItDependsOn.tsx'), /label="What it depends on"/)
  // A fund has a page of its own: no tab of a company draws one.
  for (const file of walkRuntimeFiles('components/stocks')) assert.doesNotMatch(readRepoFile(file), /isFund|kind === 'fund'|FundChapters/, file)
  assert.doesNotMatch(fundamentals, /Math\.random|mock|fake/i)
  assert.doesNotMatch(fundamentals, /Data pending|trendPlaceholder/)
  // The tab and the ticker chrome already name this page; a heading repeating
  // the tab beside a coverage badge told the reader nothing.
  assert.match(fundamentals, /showHeader=\{false\}/)
  // A view with no page header must not grow one while it loads.
  assert.doesNotMatch(researchLoadingView, /ResearchViewShell|<h\d|<header/)
  assert.doesNotMatch(researchLoadingView, /=== 'overview'/)
  assert.match(financials, /showHeader=\{false\}/)
  assert.doesNotMatch(financials, /Math\.random|mock|fake/i)
  assert.match(overviewLink, /href=\{companyHref\(ticker\)\}/)
  assert.doesNotMatch(overviewLink, /searchParams|lens/)
  assert.match(contract, /canonical financial statement contract/i)
})

test('canonical research views use shared ticker-scoped backend contracts', () => {
  const helper = readRepoFile('lib/canonical-research.ts')
  const financialsPage = readRepoFile('components/instruments/pages/company-financials.tsx')
  const eventsPage = readRepoFile('components/instruments/pages/company-events.tsx')
  const valuationPage = readRepoFile('components/instruments/pages/company-valuation.tsx')
  const overview = readRepoFile('components/stocks/StockOverviewClient.tsx')
  const valuation = readRepoFile('components/stocks/StockValuationResearch.tsx')
  const temporalChart = readRepoFile('components/charts/TemporalLineChart.tsx')
  const temporalChartStyles = readRepoFile('components/charts/TemporalLineChart.module.css')

  assert.match(helper, /import 'server-only'/)
  assert.match(helper, /\/tickers\/\$\{encodeURIComponent\(ticker\)\}\/financial-statements/)
  assert.match(helper, /\/tickers\/\$\{encodeURIComponent\(ticker\)\}\/market-metrics/)
  assert.match(helper, /\/tickers\/\$\{encodeURIComponent\(ticker\)\}\/events/)
  assert.match(helper, /\/tickers\/\$\{encodeURIComponent\(ticker\)\}\/disclosures/)
  assert.doesNotMatch(helper, /\/analyst\//)
  assert.match(financialsPage, /getTickerFinancialStatements/)
  assert.match(eventsPage, /getTickerEvents/)
  assert.match(eventsPage, /getTickerDisclosures/)
  // The timeline's prices wait for the identity alone, not for every other read (one backend round fewer).
  assert.match(eventsPage, /identity\.then\(\(data\) => data\s*\? getClosesIn\(/)
  assert.match(valuationPage, /getTickerMarketMetrics/)
  assert.match(overview, /<PriceChart/)
  assert.match(readRepoFile('components/charts/price/PriceChart.tsx'), /TemporalLineChart/)
  assert.match(valuation, /MultiplesChapter/)
  assert.doesNotMatch(valuation, /observationRow/)
  assert.match(temporalChart, /data-temporal-line-chart/)
  assert.match(temporalChart, /showRangeChange/)
  assert.match(temporalChartStyles, /animation: draw-line/)
  assert.match(temporalChartStyles, /prefers-reduced-motion: reduce/)
})

test('frontoffice runtime contains no direct Yahoo or Supabase client path', () => {
  const source = ['app', 'components', 'lib']
    .flatMap(walkRuntimeFiles)
    .map(readRepoFile)
    .join('\n')

  assert.doesNotMatch(source, /@supabase\/supabase-js|createClient\s*\([^)]*SUPABASE/s)
  assert.doesNotMatch(source, /NEXT_PUBLIC_SUPABASE|SUPABASE_ANON_KEY|SUPABASE_SERVICE_ROLE/)
  assert.doesNotMatch(source, /query[12]\.finance\.yahoo\.com|searchYahoo|YahooSearch/)
})

test('the Overview follows the accepted ticker Spec (PRD-78): order, Being built blocks and the Events layer', () => {
  const overview = readRepoFile('components/stocks/StockOverviewClient.tsx')
  const page = readRepoFile('components/instruments/pages/company-overview.tsx')
  const dialog = readRepoFile('components/stocks/ExpandedChartDialog.tsx')
  const disc = readRepoFile('components/stocks/ScorecardDisc.tsx')

  // Under the chart: market cap and next earnings only.
  assert.doesNotMatch(overview, /30D volatility|volatility30d/)
  // Chapter order below the hero.
  const order = ['{sinceSection}', '{timingSection}', '{questionsSection}', '{fundamentalsSection}', '{relationshipsSection}'].map((token) => overview.indexOf(token))
  assert.ok(order.every((index) => index > 0), 'every chapter is rendered')
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'chapters follow the Spec order')
  assert.match(overview, /label="Since your last visit"/)
  assert.match(overview, /label="Questions worth asking"/)
  // Signals do not mix with Technicals.
  assert.doesNotMatch(overview, /Signal & events|Catalysts/)
  // The key readings say the periods they count in the chosen timeframe.
  assert.match(readRepoFile('components/stocks/TechnicalsChapter.tsx'), /title="Key readings" meta=\{`14 \$\{unit\}s`\}/)
  // The disc's slices are its buttons (keyboard and pointer), with the axis names
  // written around it as page text; no chips duplicate them (Spec: "não duplicar
  // com chips"). Meaning waits for ENG-155 / ENG-157.
  assert.match(overview, /onSelectAxis=/)
  assert.match(overview, /textLabels/)
  assert.doesNotMatch(overview, /slicesFocusable=\{false\}|data-axis-list|axisChip/)
  assert.match(disc, /slicesFocusable = true/)
  assert.match(disc, /onKeyDown/)
  assert.doesNotMatch(disc, />\s*–\s*</, 'no dash in a slice without a score')
  // Only what the Spec places beside the chart: the score and one technical reading.
  assert.doesNotMatch(overview, /readingVerdicts|How the score works|regime'/)
  // The hero lays out by its own width: a 300px detail column (340px when wide).
  const overviewStyles = readRepoFile('components/stocks/StockOverviewClient.module.css')
  assert.match(overviewStyles, /@container overview-lead \(min-width: 56rem\)[\s\S]*18\.75rem/)
  assert.match(overviewStyles, /@container overview-lead \(min-width: 72rem\)[\s\S]*21\.25rem/)
  assert.match(readRepoFile('components/charts/price/PriceChart.module.css'), /@container hero-chart \(max-width: 519px\)/)
  assert.doesNotMatch(overviewStyles, /wrap-reverse/)
  // Fundamentals cards: reported revenue bars from the same series as the tab; display-face numbers.
  assert.match(page, /annualSeries\(income\.rows, 'revenue'\)/)
  assert.match(overview, /MiniBars/)
  assert.match(overviewStyles, /\.fundamentalValue strong \{[^}]*font-display/)
  assert.doesNotMatch(overview, /Financial statements →|Valuation history →|Ownership & capital →/)
  // Events are fetched without blocking the page and drawn only in the expanded chart.
  assert.doesNotMatch(page, /chartEventsPromise|getTickerEvents|getTickerDisclosures/)
  assert.match(dialog, /\/chart-events/)
  assert.match(dialog, /data-events-toggle/)
  assert.match(dialog, /useState\(false\)[\s\S]*setShowEvents|const \[showEvents, setShowEvents\] = useState\(false\)/)
  // Values are never derived here: net cash only when the summary supplies it.
  assert.doesNotMatch(overview, /cash\s*-\s*debt|totalCash\s*-/i)
})

test('Fundamentals and Financials follow the accepted ticker Spec (PRD-78, phase 3): reported values only', () => {
  const fundamentals = readRepoFile('components/stocks/StockFundamentalsResearch.tsx')
  const revenue = readRepoFile('components/stocks/fundamentals/RevenueChapter.tsx')
  const flow = readRepoFile('components/stocks/financials/SalesFlowChapter.tsx')
  const flowStyles = readRepoFile('components/stocks/financials/Financials.module.css')
  const reading = readRepoFile('lib/statement-reading.ts')
  const fundamentalsPage = readRepoFile('components/instruments/pages/company-fundamentals.tsx')
  const financialsPage = readRepoFile('components/instruments/pages/company-financials.tsx')

  // Fundamentals chapters in the Spec's order.
  const order = ['<RevenueChapter', '<OperatingMarginChapter', '<CashAndDebtChapter', '<DividendsChapter'].map((token) => fundamentals.indexOf(token))
  assert.ok(order.every((index) => index > 0), 'every Fundamentals chapter is rendered')
  assert.deepEqual([...order].sort((a, b) => a - b), order)
  assert.match(revenue, /id="revenue"/)
  assert.match(fundamentals, /id="operating-margin"/)
  assert.match(fundamentals, /id="cash-and-debt"/)
  assert.match(fundamentals, /id="dividends"/)
  // Growth is the backend's (ENG-170): its own block under the chart, no $ / % growth switch.
  assert.doesNotMatch(revenue, /'% growth'|SegmentedControl/)
  assert.match(revenue, /below\?: ReactNode/)
  assert.doesNotMatch(revenue, /Math\.pow|\*\* \(1 \//)
  // Operating margin: no "since <first year>" horizon (founder, 2026-12-07); the net margin is the chapter's footer.
  assert.match(fundamentals, /<BeingBuilt label="Margin changes">/)
  assert.doesNotMatch(fundamentals, /Since \$\{|sinceYear|first year shown/)
  assert.match(fundamentals, /data-net-margin/)
  // Headline figures are built: empty means "not available now" with its reason, never Being built.
  assert.match(fundamentals, /<MissingLead label=\{`Operating profit per \$\{perUnit\} of sales`\} subject="Operating margin"/)
  assert.match(fundamentals, /<MissingLead label="Net cash" subject="Net cash"/)
  // The Overview cards draw the same state for the same empty figures.
  const overviewCards = readRepoFile('components/stocks/StockOverviewClient.tsx')
  assert.match(overviewCards, /<MissingValue variant="label" subject=\{label\} reason=\{MISSING_REASON\.notAvailableNow\} \/>/)
  assert.equal((overviewCards.match(/missing=\{\{ reason: (operatingMarginReason|netCashReason) \}\}/g) ?? []).length, 2)
  assert.doesNotMatch(overviewCards, /The operating margin and its available history are being added|Net cash and the cash and debt history are being added/)
  // An empty figure carries no "as of" date.
  assert.match(fundamentals, /const operatingDate = operating !== null \? summaryDate/)
  assert.match(fundamentals, /const netCashDate = netCash !== null \? summaryDate/)
  assert.match(fundamentals, /data-net-margin="" data-summary-unavailable=""[\s\S]{0,200}MISSING_REASON\.notAvailableNow/)
  assert.doesNotMatch(fundamentals, /Operating profit for each .* is being added|Net profit for each .* is being added|Net cash, the cash left after all debt, is being added/)
  // Only what is not built stays Being built: the sector comparison, the dividend streak, revenue by business.
  assert.match(fundamentals, /<BeingBuiltBadge \/> The sector comparison is being added\./)
  assert.match(fundamentals, /<BeingBuiltBadge \/> How many years in a row it has risen is being added\./)
  assert.match(revenue, /<BeingBuilt label="By business">/)
  assert.doesNotMatch(fundamentals, /What moved the margin|title="Net margin"/)
  assert.match(fundamentals, /Ownership & Capital →/)
  // Dividends are reported payments from corporate actions.
  assert.match(fundamentalsPage, /getTickerCorporateActions/)
  assert.match(fundamentalsPage, /dividendHistory/)

  // Financials: one horizontal flow, with the detail under it.
  assert.match(flow, /label="Where each dollar of sales goes"/)
  assert.match(flow, /data-flow-variant="wide"/)
  assert.match(flow, /data-flow-variant="narrow"/)
  assert.match(flowStyles, /@container sales-flow \(width >= 56\.25rem\)/)
  assert.doesNotMatch(flowStyles, /flex-direction: column[^}]*data-flow-variant|writing-mode/)
  assert.match(flow, /label="Biggest changes"/)
  // The narrow flow's sales bar is named.
  assert.match(flow, /narrowBarLabel/)
  assert.match(financialsPage, /incomeSeries/)
  // The statement tables and the history by plan were removed (founder, 2026-10-04).
  // The page reads only `?currency=` (founder, 2026-11-05); the old `?period=` / `?statement=` stay ignored.
  assert.doesNotMatch(financialsPage, /cutStatementHistory|tierFor|\.period\b|\.statement\b/)

  // Nothing is derived from two reported values: no subtraction between line
  // items, no ratio and no growth in the reading layer.
  assert.doesNotMatch(reading, /\.value\s*[-/]\s*[\w.]+\.value|growth\s*=/i)
})

test('Valuation preserves chapter order and shows no rating or price target', () => {
  const valuation = readRepoFile('components/stocks/StockValuationResearch.tsx')
  const multiples = readRepoFile('components/stocks/valuation/MultiplesChapter.tsx')
  const assumes = readRepoFile('components/stocks/valuation/PriceAssumesChapter.tsx')
  const reading = readRepoFile('lib/valuation-reading.ts')
  const page = readRepoFile('components/instruments/pages/company-valuation.tsx')

  // Chapters in the Spec's order.
  const order = ['<MultiplesChapter', 'id="peers"', '<PriceAssumesChapter'].map((token) => valuation.indexOf(token))
  assert.ok(order.every((index) => index > 0), 'every Valuation chapter is rendered')
  assert.deepEqual([...order].sort((a, b) => a - b), order)
  assert.match(multiples, /label="Multiples over time"/)
  assert.match(multiples, /title="All four"/)
  assert.match(assumes, /label="What the price assumes"/)
  assert.match(valuation, /label="Against its peers"/)
  assert.doesNotMatch(valuation, /AnalystsChapter|analystConsensus/)
  // The four multiples of "All four", from market metrics.
  for (const metric of ['trailing_pe', 'price_to_sales', 'price_to_free_cash_flow', 'enterprise_value_to_ebitda']) assert.match(reading, new RegExp(metric))
  assert.doesNotMatch(reading, /price_to_book/)
  assert.match(page, /getTickerMarketMetrics/)
  // No statistic or model value is computed here: no median, percentile or
  // discounting; the stepper answers with an explicit message.
  assert.doesNotMatch(reading, /function \w*(median|percentile|quantile|band|discount)/i)
  assert.doesNotMatch(assumes, /Math\.pow|\w \*\* \w/)
  assert.match(assumes, /role="status"/)
})

test('Business and Ownership & Capital follow the accepted ticker Spec (PRD-78, phase 5)', () => {
  const business = readRepoFile('components/stocks/StockBusinessResearch.tsx')
  const ownership = readRepoFile('components/stocks/StockOwnershipResearch.tsx')
  const ownershipPage = readRepoFile('components/instruments/pages/company-ownership.tsx')

  // The tab order of the Spec, with Business where Profile was.
  const order = ['Overview', 'Fundamentals', 'Financials', 'Valuation', 'Signals', 'Events', 'Relationships', 'Business', 'Ownership & Capital', 'AI Research', 'Methodology']
    .map((label) => INSTRUMENT_KINDS.company.tabs.findIndex((tab) => tab.label === label))
  assert.ok(order.every((index) => index >= 0))
  assert.deepEqual([...order].sort((a, b) => a - b), order)
  assert.ok(!INSTRUMENT_KINDS.company.tabs.some(({ label }) => label === 'Profile'))

  // Business: how the business works, then what it depends on.
  assert.ok(business.indexOf('label="How the business works"') > 0 && business.indexOf('label="How the business works"') < business.indexOf('<WhatItDependsOn'))

  // Ownership chapters in the Spec's order, with the buybacks the cash-flow statements report.
  const chapters = ['id="who-owns"', '<InsidersChapter', '<BuybacksChapter', '<PricePaysForChapter', '<PriceHistoryChapter'].map((token) => ownership.indexOf(token))
  assert.ok(chapters.every((index) => index > 0))
  assert.deepEqual([...chapters].sort((a, b) => a - b), chapters)
  assert.match(ownership, /label="Buybacks"/)
  // The events pilot's equity capital events are gone (ENG-121): no read, no fallback chart.
  assert.doesNotMatch(ownershipPage, /EquityCapitalEvents|buyback(Executions|Summary)/)
  // Founder, 2026-10-05: no snapshot strip (it repeated the market cap), no
  // list of each buyback, one legend; the share balance shows what is reported.
  assert.doesNotMatch(ownership, /CurrentSnapshot|snapshotStrip|Each buyback|Not available/)
  assert.match(ownership, /Bought back/)
  assert.match(ownership, /Shares today/)
  // What the price pays for is a horizontal flow; How the price got here is its
  // own chapter with Years | Quarters and no Play.
  const story = readRepoFile('components/stocks/ownership/PriceStoryChapters.tsx')
  const storyStyles = readRepoFile('components/stocks/ownership/Ownership.module.css')
  assert.match(story, /id="price-pays-for"/)
  assert.match(story, /id="price-got-here"/)
  assert.match(story, /\['Years', 'Quarters'\]/)
  assert.doesNotMatch(story, /Play|setInterval/)
  assert.match(storyStyles, /\.paysFlow \{[^}]*grid-template-columns: repeat\(3, minmax\(0, 1fr\) 1\.25rem\) minmax\(0, 1fr\)/)
  assert.doesNotMatch(storyStyles, /writing-mode|flex-direction: column[^}]*paysFlow/)
  assert.doesNotMatch(story, /bridgeFormula|Enterprise value/)
  // The reported debt and cash are the Fundamentals tab's latest fiscal-year
  // pair, each with its own date and currency; the whole company and the
  // business are not added up in the browser and stay being built.
  assert.match(ownership, /<PricePaysForChapter [^>]*cashDebt=\{annual\?\.cashDebt\.at\(-1\) \?\? null\}/)
  assert.match(story, /node === 'debt' \? cashDebt\?\.debt \?\? null : node === 'cash' \? cashDebt\?\.cash \?\? null : null/)
  assert.match(story, /at the end of fiscal \{cashDebt\.year\}/)
  assert.doesNotMatch(story, /marketCap \+|\+ cashDebt|- cashDebt/)
  // Revenue: the note no longer announces growth as coming when growth is served, and a plan's
  // history window is not "earlier years being added".
  const revenue = readRepoFile('components/stocks/fundamentals/RevenueChapter.tsx')
  assert.match(revenue, /growth\.length > 0\s*\? \(fewYears \? 'Earlier years and the split by business are being added\.' : 'The split by business is being added\.'\)/)
  assert.match(revenue, /const fewYears = points\.length < 10 && !historyLimited/)
})

test('conformance with the accepted ticker Spec (PRD-78): the items the review found', () => {
  const overview = readRepoFile('components/stocks/StockOverviewClient.tsx')
  const dialog = readRepoFile('components/stocks/ExpandedChartDialog.tsx')
  const layout = readRepoFile('components/instruments/InstrumentFrame.module.css')
  const chrome = readRepoFile('components/instruments/BandShell.module.css')
  const flow = readRepoFile('components/stocks/financials/SalesFlowChapter.tsx')
  const loading = readRepoFile('components/instruments/ResearchLoading.tsx')
  const methodology = readRepoFile('components/stocks/StockMethodologyResearch.tsx')
  const ask = readRepoFile('components/stocks/ai/AskQuestion.tsx')

  // Questions worth asking: the take buttons are visible and answer explicitly; nothing is saved.
  for (const take of ['Overdone', 'Fair', 'Not sure yet']) assert.match(overview, new RegExp(`'${take}'`))
  assert.match(overview, /Opinions can’t be saved yet\. Saving your take and following how the evidence changes is coming in a later version\./)
  assert.match(overview, />OK</)
  assert.doesNotMatch(overview, /fetch\([^)]*take/i)
  // The hero chart opens on 1Y.
  assert.match(readRepoFile('components/charts/price/usePriceHistory.ts'), /useState<ChartTimeframe>\('1Y'\)/)
  // Events layer: insiders being built; no guidance (ENG-121).
  assert.match(dialog, /Insider trades are being added/)
  assert.doesNotMatch(readRepoFile('lib/chart-events.ts'), /guidance|getTickerDisclosures/)
  // Screens: 1400px maximum, 20px phone margins (14px below 340px).
  for (const css of [layout, chrome]) {
    assert.match(css, /max-width: 1400px/)
    assert.match(css, /max-width: 339\.98px/)
  }
  // Financials: the chosen element's card sits beside the flow on wide screens.
  assert.match(flow, /aside=\{\(\s*<>\s*<NodeCard/)
  // Every tab without a page header has a loading view without one.
  for (const key of ['signals', 'ownership', 'ai-research', 'methodology', 'relationships', 'business']) {
    assert.ok(INSTRUMENT_KINDS.company.tabs.some((tab) => tab.key === key), key)
  }
  assert.doesNotMatch(loading, /<h\d|<header/)
  // No section numbering, no dashes in place of values, no silent disabled controls.
  assert.doesNotMatch(methodology, />0[0-9]</)
  assert.doesNotMatch(ask, /<(input|button)[^>]*\bdisabled\b/)
})

test('every ticker tab renders without a page header, on the research chapters', () => {
  for (const file of [
    'components/stocks/StockFundamentalsResearch.tsx',
    'components/stocks/StockFinancialsResearch.tsx',
    'components/stocks/StockValuationResearch.tsx',
    'components/stocks/StockEventsResearch.tsx',
    'components/stocks/StockBusinessResearch.tsx',
    'components/stocks/StockOwnershipResearch.tsx',
    'components/stocks/StockAiResearch.tsx',
    'components/stocks/StockMethodologyResearch.tsx',
    'components/instruments/pages/company-relationships.tsx',
  ]) assert.match(readRepoFile(file), /showHeader=\{false\}/, `${file} shows a page header`)
})

test('Signals, Events, Relationships, AI Research and Methodology are research chapters in a fixed order (PRD-78, global rules)', () => {
  const inOrder = (source: string, tokens: string[], name: string) => {
    const positions = tokens.map((token) => source.indexOf(token))
    assert.ok(positions.every((index) => index >= 0), `${name}: every chapter is rendered (${tokens.join(', ')})`)
    assert.deepEqual([...positions].sort((a, b) => a - b), positions, `${name}: chapters follow the set order`)
  }
  // No page while Signals are unpublished: their addresses lead to the overview (see the Signals test below).
  assert.equal(fs.existsSync('app/(app)/stocks/[ticker]/signals'), SIGNALS_PUBLISHED)

  const events = readRepoFile('components/stocks/StockEventsResearch.tsx')
  inOrder(events, ['id="next-event"', 'id="timeline"', 'id="reported-against-estimate"', 'chapter="falls"', 'chapter="returns"', 'id="documents"'], 'Events')
  // Events sit on the price, results against estimate are drawn, filings have plain names.
  assert.match(events, /<EventTimeline/)
  assert.match(events, /<EarningsAgainstEstimate/)
  assert.match(events, /describeFiling/)
  assert.doesNotMatch(events, /<EventCalendar\b|components\/calendar\/EventCalendar/)
  assert.doesNotMatch(events, /title="Scheduled"|title="Past"|reported twice/)

  const relationships = readRepoFile('components/atlas/CompanyAtlasPlace.tsx')
  inOrder(relationships, ['id="atlas-region"', 'id="related-companies"'], 'Relationships')

  const ai = readRepoFile('components/stocks/StockAiResearch.tsx')
  inOrder(ai, ['id="ask"', 'id="brief"'], 'AI Research')
  // A visitor without a session is not shown a plan.
  assert.match(ai, /access\.isSignedIn \?/)
  // Nor is every paid plan called Pro: the name comes from the one helper, and a plan that stopped says so.
  assert.match(ai, /meta=\{access\.lapsed \? `\$\{planName\(access\.plan\)\}, not active` : planName\(access\.plan\)\}/)

  const methodology = readRepoFile('components/stocks/StockMethodologyResearch.tsx')
  inOrder(methodology, ['id="evidence"', 'id="relationships"', 'id="data"', 'id="coverage"', 'id="limits"', 'id="assets"', 'id="disclosures"'], 'Methodology')
  assert.doesNotMatch(methodology, /How to read Vesconte|The final geometry is reserved|sectionLabel|On this page/)
  // A fund is not scored, so its methodology does not define the score.
  assert.match(methodology, /<div><strong>Score<\/strong>/)
})

test('the assistant takes the AI Research tab’s place, and its address, once every reader has it', () => {
  const keys = (assistant: boolean) => companyTabs(assistant).map(({ key }) => key)
  assert.ok(keys(false).includes('ai-research'))
  assert.deepEqual(keys(true), keys(false).filter((key) => key !== 'ai-research'))
  // The tab bar waits a moment for the answer rather than change under the reader; the page asks the same.
  assert.match(readRepoFile('lib/assistant/released.ts'), /const WAIT_MS = 300\n/)
  assert.match(readRepoFile('components/instruments/pages/company.tsx'), /await assistantReleased\(\)/)
  assert.match(readRepoFile('components/instruments/pages/company-ai-research.tsx'), /if \(await assistantReleased\(\)\) \{[\s\S]*query\.set\('assistant', 'open'\)[\s\S]*redirect\(/)
})

test('the assistant is mounted once, beside the page, and its code comes only when the reader has it', () => {
  const layout = readRepoFile('app/(app)/layout.tsx')
  assert.match(layout, /<\/main>\s*<\/div>[\s\S]*<AssistantHost \/>/)
  // This layout is around pages written with the build: it never asks who reads.
  assert.doesNotMatch(layout, /surface-access|lib\/auth|async/)
  // Only the panel's own import brings the panel, and only once there is an answer.
  const host = readRepoFile('components/assistant/AssistantHost.tsx')
  assert.match(host, /dynamic\(\(\) => import\('\.\/AssistantPanel'\), \{ ssr: false \}\)/)
  assert.match(host, /return open \? <AssistantPanel /)
  // Who has it is asked in a boundary of its own, so the company page waits for nothing.
  assert.match(readRepoFile('components/assistant/AssistantForReader.tsx'), /<Suspense fallback=\{null\}><Answer>/)
  assert.match(readRepoFile('components/instruments/pages/company.tsx'), /<AssistantForReader \/>/)
  assert.match(readRepoFile('components/instruments/pages/fund.tsx'), /<AssistantForReader><ForAssistant /)
})

test('the company Signals tab follows the one Signals publication switch', () => {
  // /screener and every company's Signals tab answer from the same switch: while it is
  // off no company page links to the tab, and turning it on brings the tab back.
  const publication = readRepoFile('lib/signals-publication.ts')
  const overview = readRepoFile('components/stocks/StockOverviewClient.tsx')
  assert.match(publication, /export const SIGNALS_PUBLISHED = false/)
  for (const assistant of [true, false]) assert.equal(companyTabs(assistant).some(({ key }) => key === 'signals'), SIGNALS_PUBLISHED)
  assert.equal(INSTRUMENT_KINDS.company.tabs.find(({ key }) => key === 'signals')?.hidden, SIGNALS_PUBLISHED ? undefined : true)
  assert.match(overview, /\{SIGNALS_PUBLISHED \? \(\s*<Link[^>]*companyHref\(ticker, 'signals'\)/)
  assert.match(readRepoFile('app/(app)/screener/page.tsx'), /SIGNALS_PUBLISHED/)
  // Every Signals URL, old and current, answers 307 to the overview before anything of the page is sent.
  const moved = movedAddresses(), signals = SIGNALS_PUBLISHED ? { destination: '/stocks/:slug/signals', permanent: true } : { destination: '/stocks/:slug', permanent: false }
  for (const old of ['signal-history', 'performance', 'indicators']) assert.deepEqual(moved.find(({ source }) => source === `/stocks/:slug/${old}`), { source: `/stocks/:slug/${old}`, ...signals })
  assert.deepEqual(moved.find(({ source }) => source === '/stocks/:slug/signals'), SIGNALS_PUBLISHED ? undefined : { source: '/stocks/:slug/signals', ...signals })
})

test('every old address of an instrument is answered before a page is asked for, and leads to a tab that is there', () => {
  assert.match(readRepoFile('next.config.ts'), /async redirects\(\) \{\s*return \[[^\]]*\.\.\.movedAddresses\(\)\]/)
  // None leads to another old one, nor to a tab that is not there.
  for (const { moved: names = {}, tabs } of Object.values(INSTRUMENT_KINDS)) for (const [old, now] of Object.entries(names)) {
    assert.ok(tabs.some(({ key }) => key === now), now)
    assert.ok(!tabs.some(({ key }) => key === old), old)
  }
})

test('the old move of the price beside an event does not come back', () => {
  // The site does not know the hour of an event nor the hours of its exchange, so it cannot tell which session is the reaction (ENG-1747).
  // Only the old names are looked for here: the browser tests read the whole box of an event, so they see a move under any name.
  for (const file of ['lib', 'components', 'app', 'hooks'].flatMap(walkRuntimeFiles)) {
    assert.doesNotMatch(readRepoFile(file), /nextSessionChange|Next session|[Nn]ext-session|Next day|Close that day/, file)
  }
})

test('one place writes an address of a company or a fund, and reads it', () => {
  assert.equal(companyHref('qas'), '/stocks/QAS')
  assert.equal(companyHref('BRK.B', 'ownership'), '/stocks/BRK.B/ownership')
  assert.equal(companyHref('^QA', 'overview'), '/stocks/%5EQA')
  assert.equal(companyHref('QAS', 'holdings'), '/stocks/QAS', 'a tab that only funds have')
  const at = (pathname: string) => { const path = readInstrumentPath(pathname); return path && [path.slug, tabAt('company', path).key] }
  assert.deepEqual(at('/stocks/qas'), ['QAS', 'overview'])
  assert.deepEqual(at('/stocks/%5EQA/events'), ['^QA', 'events'])
  for (const { key } of INSTRUMENT_KINDS.company.tabs) assert.deepEqual(at(companyHref('QAS', key)), ['QAS', key])
  // An old end of an address is on the tab that took its place, and any other on the first.
  for (const [old, now] of [['profile', 'business'], ['signal-history', 'signals'], ['performance', 'signals'], ['indicators', 'signals'], ['holdings-dividends', 'fundamentals'], ['holdings', 'overview'], ['constructor', 'overview']]) assert.deepEqual(at(`/stocks/QAS/${old}`), ['QAS', now], old)
  assert.deepEqual(readInstrumentPath(instrumentHref('fund', 'qaf', 'holdings')), { kind: 'fund', slug: 'QAF', tab: 'holdings' })
  assert.deepEqual(readInstrumentPath('/currencies/euro/rates'), { kind: 'currency', slug: 'euro', tab: 'rates' })
  for (const other of ['/', '/stocks', '/calendar/earnings', '/qa/instruments/country/north', '/stocks/']) assert.equal(readInstrumentPath(other), null, other)
  assert.equal(readInstrumentPath('/stocks/%E0%A4%A')?.slug, '%E0%A4%A', 'an address that cannot be decoded stays as it is')
})
