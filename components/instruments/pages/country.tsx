import { Suspense } from 'react'
import { BeingBuiltTab, findBeingBuilt, type RealBlocks } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { ConnectedBlock } from '@/components/instruments/pages/connected'
import { StockMarketChapter } from '@/components/instruments/pages/country-market'
import { AllCompaniesBlock, CompanyReadings, ConcentrationBlock, MarketMapChapter, MarketTilesBlock } from '@/components/instruments/pages/country-companies'
import { sectorOf, type ListIn } from '@/lib/instruments/country-companies'
import { DaysBlock, DecisionsBlock, SectorsBlock, StudyChapter } from '@/components/instruments/pages/country-tabs'
import { RegionsChapter } from '@/components/instruments/pages/country-regions'
import { BuyingChapter, LettingChapter } from '@/components/instruments/homes/HomeChapters'
import { HomeChoices } from '@/components/instruments/homes/HomeChoices'
import { AveragePriceBlock, HomePricesChapter, HomesAndIncomesBlock, LoanRatesBlock, LoansAgreedBlock, LoanTypesBlock, CommercialPricesBlock } from '@/components/instruments/pages/country-property'
import { CountryLineBlock, CountryLineRoom, OtherCountriesChapter } from '@/components/instruments/pages/country-figures'
import { AllEvents, RecentEvents } from '@/components/instruments/pages/events'
import { ForeignCompaniesBlock } from '@/components/instruments/pages/companies'
import { OwnersBlock } from '@/components/instruments/pages/owners'
import { PropertyCompaniesBlock } from '@/components/instruments/pages/property-companies'
import { RelatedChapter } from '@/components/instruments/pages/market-related'
import { ReturnPartsBlock } from '@/components/instruments/pages/return-parts'
import { FallsBlock, ReturnsBlock } from '@/components/instruments/times/TimesBlocks'
import { BeingBuiltBadge } from '@/components/ui/BeingBuilt'
import { BEING_BUILT, COST_OF_LIVING_ELSEWHERE, isChapter, withoutChapters, type BuiltTab } from '@/lib/instruments/being-built'
import { decisionMoves, figureChoice, isFigure, marketDays, WITHOUT_MARKET, type MarketDaysAnswer } from '@/lib/instruments/countries'
import { FALLS_TITLE, RETURNS_TITLE } from '@/lib/instruments/times'
import { timesOf } from '@/lib/instruments/times-source'
import { coinMoney } from '@/lib/instruments/market-source'
import { companiesInBrief, countryCompanies, countryCompaniesIn, countryLatest, countryLinks, countryMarket, countryRelated, countrySectors, countryStudy, findCountry } from '@/lib/instruments/country-source'
import { COST_MEASURES, hasAny, PROPERTY_MEASURES } from '@/lib/instruments/country-figures'
import { comparedCountries, countryLine, electricityOf } from '@/lib/instruments/country-figures-source'
import { companiesOf } from '@/lib/instruments/dependence-source'
import { isUndated } from '@/lib/instruments/events'
import { inHand, instrumentEvents } from '@/lib/instruments/events-source'
import { instrumentHref } from '@/lib/instruments/href'
import { INSTRUMENT_KINDS } from '@/lib/instruments/kinds'
import { countryRegions } from '@/lib/instruments/regions-source'
import { homeCosts } from '@/lib/instruments/home-costs-source'
import { averagePrice, commercialPrices, homePrices, homesAndIncomes, loanRates, loansAgreed, loanTypes } from '@/lib/instruments/property-source'
import { PROPERTY_SECTOR, propertyOf } from '@/lib/instruments/property-companies'
import { isPartless, partsOfCountry } from '@/lib/instruments/return-parts'
import { hasNothing, mapAnswer, type Answer } from '@/lib/instruments/answer'
import { ownersOf } from '@/lib/instruments/study-lines-source'
import type { BandFigures } from '@/lib/instruments/view'
import type { InstrumentContent, InstrumentSource, TabView } from '@/lib/instruments/page'
import { carryViewParams, viewDefault, viewValue, withViewParam, type TabChoices, type ViewParam } from '@/lib/view-params'

const { overview: OVERVIEW } = BEING_BUILT.country
/** What the readings that are no chart's say while they are still to come. */
const OVERVIEW_READINGS = OVERVIEW.chapters.flat().find(({ id }) => id === 'stock-market')!.aside!.says
const COSTS = BEING_BUILT.country['cost-of-living']
/** The first block of its tab, as it waits and as it is drawn. */
const LEVEL = { figure: 'price_level', height: 'clamp(16rem, 12rem + 14vw, 24rem)' } as const
/** Where nobody has a figure of an economy, what is drawn from one is not on its way. */
const OF_ECONOMY = ['sectors', 'market-economy']
/** The page of a country that only its market has figures of opens on it, and its economy says after it that nobody has any. */
function marketFirst({ lead, chapters, ...tab }: BuiltTab): BuiltTab {
  const market = chapters.flat().find(({ id }) => id === 'stock-market')
  return market && isChapter(lead) ? { ...tab, lead: market, chapters: [lead, ...chapters.filter((entry) => entry !== market)] } : { ...tab, lead, chapters }
}

/**
 * Every figure is the backend's. The tabs are the ones `being-built.ts` describes, in the order of `kinds.ts`: a tab with
 * figures of its own gets its line in `real`, by its key.
 */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findCountry(slug)
  if (!found) return findBeingBuilt('country', slug)
  const { id, name, study, late } = found, choice = figureChoice(study?.lines), without = study !== null && !study.lines.length, bare = without && !study.opens
  /** The market in its own money, which says what that is. The money is a choice only where there is one. */
  const own = countryMarket(id, null), [market, codes] = await Promise.all([inHand(own), inHand(coinMoney())])
  /** Asked by the tabs that list them. */
  const eventsOf = async (view: TabView) => { const events = instrumentEvents(id, view.known ?? null); return { events, here: await inHand(events) } }
  const moneyOf = (first: string, codes: readonly string[] | null) => ({ param: 'currency' as const, own: first, note: 'Stock market', ...(codes ? { codes } : {}) })
  const counted = study?.opens?.money ? moneyOf(study.opens.money, await coinMoney()) : null
  const choicesOf = (came: Awaited<typeof own>, offered: readonly string[] | null): TabChoices => ({ overview: [choice, ...(came.state === 'ready' && came.data?.money ? [moneyOf(came.data.money, offered)] : [])] })
  /** What the band of a page that opens on the market says in the money of the address. */
  const marketIn = async (asked: string): Promise<Answer<BandFigures>> => {
    const came = await (asked === counted?.own ? own : countryMarket(id, asked))
    if (came.state !== 'ready') return came
    // Without a figure it says why, on the day of the one in its own money.
    const missing = came.data?.missing, none = missing && study!.value ? { ...study!.value, value: null, missing: WITHOUT_MARKET[missing] } : null
    return { state: 'ready', data: { value: came.data?.value ?? none, change: came.data?.change ? { ...came.data.change, basis: came.data.context ?? undefined } : null, line: study!.line } }
  }
  /** The money of the address, the same on every tab. */
  const moneyIn = (view: TabView) => (/^[A-Z]{3}$/.test(view.currency ?? '') ? view.currency! : null)
  /** The figure of the address, the same on every tab. */
  const from = (view: TabView) => {
    const asked = viewValue(choice, view.figure), figure = isFigure(asked) ? asked : 'output', other = asked === viewDefault(choice) ? null : figure
    return { asked, figure, other, answer: countryStudy(id, other) }
  }
  const overview = async (view: TabView) => {
    const { figure, other, answer } = from(view), money = moneyIn(view)
    const page = withViewParam(withViewParam(instrumentHref('country', slug), 'figure', other), 'currency', money), market = money ? countryMarket(id, money) : own, related = countryRelated(id, money), latest = countryLatest(id), sectors = countrySectors(id), links = countryLinks(id), asked = eventsOf(view), firms = companiesInBrief(id, view.known ?? null, money), times = timesOf('country', id), at = { name, page, first: answer }
    // One that is here is in the page from the start: sent as a promise, a slow browser draws its waiting room first, and the page moves.
    const [{ events, here }, firmsHere, marketHere, studyHere, latestHere, sectorsHere, relatedHere, timesHere] = await Promise.all([asked, inHand(firms), inHand(market), inHand(answer), inHand(latest), inHand(sectors), inHand(related), inHand(times)])
    // Nothing of it is dated, and nothing will be: there is no place for it.
    const undated = isUndated(here), ofFirms = { ...at, companies: firms, here: firmsHere }
    const readings = (card?: React.ReactNode) => <CompanyReadings {...ofFirms} latest={latest} says={OVERVIEW_READINGS} card={card} />
    const partsHere = marketHere && partsOfCountry(marketHere), partless = isPartless(partsHere)
    return {
      tab: shown(OVERVIEW, [...(undated ? ['changed'] : []), ...(partless ? ['sources'] : [])]),
      real: {
        study: { whole: () => <StudyChapter name={name} page={page} study={studyHere ?? answer} first={answer} lines={study?.lines ?? null} asked={figure} latest={latestHere ?? latest} /> },
        falls: { blocks: { [FALLS_TITLE]: (waiting: React.ReactNode) => <FallsBlock usual="country" {...at} times={times} here={timesHere} waiting={waiting} /> } },
        returns: { blocks: { [RETURNS_TITLE]: (waiting: React.ReactNode) => <ReturnsBlock usual="country" {...at} times={times} here={timesHere} waiting={waiting} /> } },
        ...(without ? {} : { sectors: { blocks: { 'Output by sector': (waiting: React.ReactNode) => <SectorsBlock {...at} answer={sectors} here={sectorsHere} waiting={waiting} /> } } }),
        connected: { blocks: { 'Connected to': (waiting: React.ReactNode) => <ConnectedBlock {...at} links={links} waiting={waiting} /> } },
        'stock-market': { whole: (card: React.ReactNode, waiting: React.ReactNode) => <StockMarketChapter {...at} market={market} here={marketHere} readings={readings(card)} more={readings()} waiting={waiting} /> },
        'market-map': { whole: (_: React.ReactNode, waiting: React.ReactNode) => <MarketMapChapter {...ofFirms} waiting={waiting} /> },
        ...(partless ? {} : { sources: { blocks: { 'Return by source': (waiting: React.ReactNode) => <ReturnPartsBlock {...at} title="Return by source" answer={market.then(partsOfCountry)} here={partsHere} rate waiting={waiting} /> } } }),
        ...(undated ? {} : { changed: { blocks: { 'Recent changes': (waiting: React.ReactNode) => <RecentEvents {...at} events={events} here={here} waiting={waiting} /> } } }),
        related: { whole: (_: React.ReactNode, waiting: React.ReactNode) => <RelatedChapter {...at} label="Related countries" related={relatedHere ?? related} waiting={waiting} /> },
      },
      foot: <SourceLines answers={[answer, times, latest, sectors, market, firms, ...(undated ? [] : [events]), related]}>Changes are worked out from the published figures.</SourceLines>,
    }
  }
  const calendar = async (view: TabView) => {
    const { events, here } = await eventsOf(view), page = instrumentHref('country', slug, 'calendar')
    // The market is asked for on every tab: its days cost no request more. What came out on them can fail, and they stay.
    const days = own.then((came): MarketDaysAnswer | Promise<MarketDaysAnswer> => (came.state !== 'ready' ? came : events.then((out) => marketDays(came.data, out.state === 'ready' ? out.data : null))))
    const moves = own.then((came) => (came.state === 'ready' ? decisionMoves(came.data) : came)), movesHere = await inHand(moves)
    return {
      real: { lead: { blocks: { Events: (waiting: React.ReactNode) => <AllEvents name={name} page={page} events={events} here={here} waiting={waiting} /> } }, moves: { blocks: { 'Moves on rate decisions': (waiting: React.ReactNode) => <DecisionsBlock name={name} page={page} first={events} answer={moves} here={movesHere} waiting={waiting} /> } }, days: { blocks: { 'Largest daily moves': (waiting: React.ReactNode) => <DaysBlock name={name} page={page} first={events} days={days} waiting={waiting} /> } } },
      foot: <SourceLines answers={[events, moves, days]} />,
    }
  }
  const companies = async (view: TabView) => {
    const known = view.known ?? null, answer = companiesOf(id, known), firms = countryCompanies(id, known, moneyIn(view)), owners = ownersOf(id, known), sector = sectorOf(view.sector), set = view.set === 'listed' ? 'listed' : 'based'
    // The list opens on what the address names, and on every company, saying so, where that is empty or did not come.
    const listed: Promise<Answer<ListIn | null>> = sector === null && set === 'based' ? firms : countryCompaniesIn(id, known, moneyIn(view), sector, set).then((came): Answer<ListIn | null> | Promise<Answer<ListIn | null>> => (came.state === 'ready' && came.data?.list.count ? came : firms.then((all) => mapAnswer(all, (whole) => whole && { list: whole.list, missed: true }))))
    const [here, firmsHere, ownersHere, listedHere] = await Promise.all([inHand(answer), inHand(firms), inHand(owners), inHand(listed)])
    const page = instrumentHref('country', slug, 'companies'), at = { name, page, companies: firms, here: firmsHere }, after = { ...at, first: firms }
    return {
      real: {
        lead: { blocks: { 'Market by company': (waiting: React.ReactNode) => <MarketTilesBlock {...at} waiting={waiting} /> } },
        ...(hasNothing(ownersHere) ? {} : { owners: { blocks: { Ownership: (waiting: React.ReactNode) => <OwnersBlock name={name} owners={ownersHere ?? owners} waiting={waiting} /> } } }),
        concentration: { blocks: { Concentration: (waiting: React.ReactNode) => <ConcentrationBlock {...after} waiting={waiting} /> } },
        list: { blocks: { 'All companies': (waiting: React.ReactNode) => <AllCompaniesBlock {...after} companies={listed} here={listedHere} id={id} waiting={waiting} /> } },
        outside: { blocks: { 'Foreign companies': (waiting: React.ReactNode) => <ForeignCompaniesBlock name={name} page={page} first={firms} answer={answer} here={here} waiting={waiting} /> } },
      },
      foot: <SourceLines answers={[firms, owners]} />,
    }
  }
  /** Property: each block names its own source, so the tab has no line of them at its foot. */
  const property = async (view: TabView): Promise<{ real: RealBlocks }> => {
    const known = view.known ?? null, prices = homePrices(id, known), rates = loanRates(id, known), incomes = homesAndIncomes(id, known), loans = loansAgreed(id, known), types = loanTypes(id, known)
    const average = averagePrice(id, known), commercial = commercialPrices(id, known), investment = countryLine('public_investment', id, known), taxes = countryLine('property_taxes', id, known), countries = comparedCountries(PROPERTY_MEASURES, known), regions = countryRegions(id, known), homes = homeCosts(id, known)
    const money = moneyIn(view), firms = countryCompaniesIn(id, known, money, PROPERTY_SECTOR).then((came) => mapAnswer(came, propertyOf)), full = `${withViewParam(carryViewParams(instrumentHref('country', slug, 'companies'), { get: (param) => view[param as ViewParam] ?? null }), 'sector', PROPERTY_SECTOR)}#list`
    const at = { name, page: instrumentHref('country', slug, 'property') }, after = { ...at, first: prices }
    const [pricesHere, ratesHere, incomesHere, loansHere, typesHere, averageHere] = await Promise.all([inHand(prices), inHand(rates), inHand(incomes), inHand(loans), inHand(types), inHand(average)])
    const [commercialHere, investmentHere, taxesHere, countriesHere, regionsHere, firmsHere, homesHere] = await Promise.all([inHand(commercial), inHand(investment), inHand(taxes), inHand(countries), inHand(regions), inHand(firms), inHand(homes)])
    return {
      real: {
        prices: { whole: () => <HomePricesChapter {...at} prices={pricesHere ?? prices} /> },
        rates: { blocks: { 'Loan rates': () => <LoanRatesBlock {...after} rates={ratesHere ?? rates} /> } },
        incomes: { blocks: { 'Prices and incomes': () => <HomesAndIncomesBlock {...after} incomes={incomesHere ?? incomes} /> } },
        average: { blocks: { 'Average price': (waiting) => <AveragePriceBlock {...after} id={id} average={averageHere ?? average} waiting={waiting} /> } },
        types: { blocks: { 'Loan types': (waiting) => <LoanTypesBlock {...after} id={id} types={typesHere ?? types} waiting={waiting} /> } },
        loans: { blocks: { 'New home loans': () => <LoansAgreedBlock {...after} loans={loansHere ?? loans} /> } },
        regions: { whole: (_, waiting) => <RegionsChapter {...after} id={id} known={known} regions={regionsHere ?? regions} waiting={waiting} /> },
        commercial: { blocks: { 'Offices, shops and industry': (waiting) => <CommercialPricesBlock {...after} prices={commercialHere ?? commercial} waiting={waiting} /> } },
        investment: { blocks: { 'Public investment': (waiting) => <CountryLineBlock {...after} figure="public_investment" line={investmentHere ?? investment} waiting={waiting} /> } },
        taxes: { blocks: { 'Property taxes': (waiting) => <CountryLineBlock {...after} figure="property_taxes" line={taxesHere ?? taxes} waiting={waiting} /> } },
        others: { whole: (_, waiting) => <OtherCountriesChapter {...after} id={id} tab="property" measures={PROPERTY_MEASURES} compared={countriesHere ?? countries} waiting={waiting} /> },
        companies: { blocks: { 'Property companies': () => <PropertyCompaniesBlock {...after} id={id} full={full} companies={firms} here={firmsHere} /> } },
        buying: { whole: (_, waiting) => <BuyingChapter {...after} costs={homesHere ?? homes} waiting={waiting} /> },
        letting: { whole: (_, waiting) => <LettingChapter {...after} costs={homesHere ?? homes} waiting={waiting} /> },
      },
    }
  }
  /** Where no source covers the country, the tab says it once and lists the others. Until that is known only the first block has its place, so what stands never moves. */
  const costOfLiving = async (view: TabView) => {
    const known = view.known ?? null, level = countryLine('price_level', id, known), { homes, companies: firms } = electricityOf(id, known), gas = countryLine('gas_homes', id, known), countries = comparedCountries(COST_MEASURES, known)
    const at = { name, page: instrumentHref('country', slug, 'cost-of-living') }, after = { ...at, first: level }, has = hasAny([level, homes, firms, gas])
    const others = async (unplaced?: true): Promise<RealBlocks> => { const here = await inHand(countries); return { others: { whole: (_, waiting) => <OtherCountriesChapter {...after} id={id} tab="cost-of-living" measures={COST_MEASURES} compared={here ?? countries} waiting={waiting} unplaced={unplaced} /> } } }
    const drawn = async () => {
      if (!(await has)) return <BeingBuiltTab tab={COST_OF_LIVING_ELSEWHERE} name={name} real={await others(true)} />
      const [levelHere, homesHere, firmsHere, gasHere] = await Promise.all([inHand(level), inHand(homes), inHand(firms), inHand(gas)])
      return (
        <BeingBuiltTab tab={COSTS} name={name} real={{
          level: { blocks: { 'Price level': (waiting) => <CountryLineBlock {...at} {...LEVEL} line={levelHere ?? level} waiting={waiting} /> } },
          electricity: { blocks: {
            Homes: (waiting) => <CountryLineBlock {...after} title="Homes" figure="electricity_homes" line={homesHere ?? homes} waiting={waiting} />,
            Companies: (waiting) => <CountryLineBlock {...after} title="Companies" figure="electricity_companies" line={firmsHere ?? firms} waiting={waiting} />,
          } },
          gas: { blocks: { 'Gas for homes': (waiting) => <CountryLineBlock {...after} figure="gas_homes" line={gasHere ?? gas} waiting={waiting} /> } },
          ...(await others()),
        }} />
      )
    }
    if ((await inHand(has)) !== null) return drawn()
    const Late = drawn
    return <Suspense fallback={<BeingBuiltTab tab={{ lead: COSTS.lead, chapters: [] }} name={name} real={{ level: { blocks: { 'Price level': () => <CountryLineRoom {...LEVEL} /> } } }} />}><Late /></Suspense>
  }
  /** `gone`: the chapters that are known to have nothing. */
  const shown = (tab: BuiltTab, gone: readonly string[]) => { const all = tab !== OVERVIEW || !without ? tab : withoutChapters(tab, OF_ECONOMY); return withoutChapters(all === tab || !study?.opens ? all : marketFirst(all), gone) }
  return {
    identity: { kind: 'country', name, code: null, line: study?.line || INSTRUMENT_KINDS.country.label, value: study?.value ?? null, change: study?.change ?? null, follows: counted ?? choice, late },
    says: (view) => { if (counted) { const option = viewValue(counted, view.currency); return { option, study: marketIn(option) } } const { asked, answer } = from(view); return { option: asked, study: answer } },
    // Here as the page is laid out, the money is in the band from the start. One that comes after finds its place kept.
    ...(market?.state === 'ready' && codes ? { choices: choicesOf(market, codes) } : {
      choices: { overview: [choice] },
      later: Promise.all([own, coinMoney()]).then(([came, offered]) => choicesOf(came, offered)),
      awaited: { overview: [moneyOf('USD', null)] },
    }),
    tabs: Object.fromEntries(Object.entries(BEING_BUILT.country).map(([key, tab]) => [key, async (view: TabView) => key === 'cost-of-living' ? costOfLiving(view) : key === 'property' ? <HomeChoices key={id}><BeingBuiltTab tab={tab} name={name} {...await property(view)} /></HomeChoices> : <BeingBuiltTab tab={tab} name={name} {...(key === 'overview' ? await overview(view) : key === 'calendar' ? await calendar(view) : key === 'companies' ? await companies(view) : {})} />])),
    ...(bare ? { mark: <BeingBuiltBadge />, description: `${name}: none of the sources has a figure of its economy.` } : {}),
  }
}

const source: InstrumentSource = { kind: 'country', find }
export default source
