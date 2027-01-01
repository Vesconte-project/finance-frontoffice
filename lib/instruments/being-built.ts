import type { PageKind } from './href'
import { CHANGES_TITLE, FALLS_TITLE, RETURNS_TITLE } from './times'

/**
 * What each kind's page will show, block by block, for an instrument whose figures are not there yet. It is the
 * drawn page of the kind (`components/instruments/examples/`) without its figures: the same tabs, blocks, order and
 * places. A drawn block that no free source has figures for is not here, so no page promises it. A kind keeps its entry
 * for as long as the search list can name an instrument of it without figures.
 */
export type BuiltPanel = {
  /** At most four words. `{name}` is the instrument's. */
  title: string
  /** What the reader will see, in one sentence of at most 20 words. */
  says: string
  /**
   * Its height in CSS px, on a phone and from a tablet up: less than half of what the drawn block has, in the
   * same proportion to the others. Every block of the page waits, so none has to keep its full size (FV-140).
   */
  height: { phone: number; wide: number }
  /** Keeps its own height beside a list many times as tall. */
  low?: true
}

export type BuiltChapter = {
  id: string
  /** Without one, its panels stand on their own titles. */
  title?: string
  /** One block takes the chapter's own title. More stand side by side, unless `place` says otherwise. */
  panels: readonly BuiltPanel[]
  /** Which of two is the wider; or all in one column. */
  place?: 'first-wide' | 'last-wide' | 'column'
  /** The card beside the chart. */
  aside?: BuiltPanel
}

export type BuiltTab = {
  /** The tab's first block: a chapter on an overview, else one panel or two. */
  lead: BuiltChapter | readonly BuiltPanel[]
  /** A card beside `lead`, at the end on a phone. */
  rail?: BuiltPanel
  /** Two chapters in one entry stand side by side. */
  chapters: readonly (BuiltChapter | readonly [BuiltChapter, BuiltChapter])[]
}

export type BeingBuiltKind = Exclude<PageKind, 'fund'>

export const isChapter = (lead: BuiltTab['lead']): lead is BuiltChapter => 'panels' in lead

/** A title with the instrument's own name in it. */
export const named = (title: string, name: string) => title.replace('{name}', name)

/** A tab without some of its chapters: what they draw will never be there for the instrument. */
export const withoutChapters = ({ chapters, ...tab }: BuiltTab, gone: readonly string[]): BuiltTab => ({
  ...tab, chapters: chapters.flatMap((entry) => { const all = [entry].flat(), left = all.filter(({ id }) => !gone.includes(id)); return left.length === all.length ? [entry] : left }),
})

/** Every block of a tab, in the order it is read. */
export function blocksOf({ lead, rail, chapters }: BuiltTab): readonly BuiltPanel[] {
  const inside = ({ panels, aside }: BuiltChapter) => (aside ? [...panels, aside] : panels)
  return [...(isChapter(lead) ? inside(lead) : lead), ...chapters.flat().flatMap(inside), ...(rail ? [rail] : [])]
}

const panel = (title: string, wide: number, phone: number, says: string): BuiltPanel => ({ title, says, height: { phone, wide } })
const chapter = (id: string, title: string, wide: number, phone: number, says: string): BuiltChapter => ({ id, title, panels: [panel(title, wide, phone, says)] })
const group = (id: string, title: string | undefined, panels: readonly BuiltPanel[], place?: BuiltChapter['place']): BuiltChapter => ({ id, title, panels, place })
/** A card beside a block, which is as tall as the block. The height is the one it has under it. */
const aside = (title: string, says: string): BuiltPanel => panel(title, 130, 130, says)
/** The first chapter of an overview, with its readings beside the chart. */
const study = (title: string, says: string, readings: string): BuiltChapter => ({ ...chapter('study', title, 280, 200, says), aside: aside('Key readings', readings) })
/** Who holds which side of its futures: one block, whatever the kind. */
const positions = (what: string): BuiltChapter => chapter('positions', 'Futures positions', 240, 200, `Who is long and who is short in US futures on ${what}, each beside its usual range.`)
/** The two that stand under the first chart, whatever the kind: what it did when shares fell, and over each period. */
const falls = (says: string, wide = 240, phone = 220): BuiltChapter => chapter('falls', FALLS_TITLE, wide, phone, says)
const beside = (what: string): BuiltChapter => falls(`Each large fall of shares, and what ${what} did from the same high to the same low.`)
const returns = (title: string, says: string): BuiltChapter => chapter('returns', title, 280, 220, says)
/** The last one, with the closest of them in a list. */
const related = (title: string, says: string, closest: string): BuiltChapter => ({ ...chapter('related', title, 260, 160, says), aside: aside('Closest', closest) })

export const BEING_BUILT: Record<BeingBuiltKind, Readonly<Record<string, BuiltTab>>> = {
  macro: {
    overview: {
      lead: study('Latest and past figures', 'The indicator over the years you choose, with its change over each period.', 'How fast it moved in recent months, beside its usual range.'),
      chapters: [
        beside('the indicator'),
        returns(CHANGES_TITLE, 'How far the indicator rose or fell in recent years, since it began and in years of high inflation.'),
        group('releases', undefined, [
          panel('Next release', 150, 130, 'The day and the hour of the next release, and the period it is about.'),
          panel('Releases', 150, 200, 'What each release said on its day, beside what is known of that period today.'),
        ]),
      ],
    },
  },
  index: {
    overview: {
      lead: study('Growth', 'How the index grew over the years you choose, and whether that counts dividends.', 'Price against profit, dividends and size, each beside its usual range.'),
      chapters: [
        falls('Every large fall of the index, how long it lasted and when the old high was reached again.', 280),
        returns(RETURNS_TITLE, 'The return of the index after inflation: in recent years, since the first one and in years of high inflation.'),
        chapter('moved', 'Return breakdown', 130, 200, 'How much of the return came from the price and how much from dividends.'),
        chapter('map', 'Fund holdings by size', 280, 200, 'The shares of a fund that follows the index, each sized by its weight in the fund.'),
        chapter('beside', 'World markets', 260, 200, 'Every index of shares, by its change over each period, apart by whether it counts dividends.'),
        chapter('due', 'Events, next four weeks', 130, 150, 'The reports and meetings due where the index is from, each on its day.'),
        chapter('moved-with', 'Correlation', 260, 200, 'How closely the index has moved with bonds, gold and the dollar, and what each did in its worst weeks.'),
        positions('the index'),
        related('Related indexes', 'Other indexes, nearer when they move more like this one.', 'The indexes that move most like this one, with the return of each.'),
      ],
    },
    members: {
      lead: [panel('Fund holdings over time', 280, 220, 'The largest shares in a fund that follows the index, on the day of each of its lists.')],
      chapters: [
        chapter('concentration', 'Fund concentration', 200, 130, 'How much of a fund that follows the index its largest shares make up, quarter by quarter.'),
        chapter('all', 'All fund holdings', 280, 220, 'Every share in a fund that follows the index, with its weight and its sector.'),
        chapter('changes', 'Fund holding changes', 220, 220, 'Which shares are in one list of a fund that follows the index and not in the next.'),
        chapter('unchanged', 'Index without changes', 200, 130, 'The index against a copy of it that kept its old members.'),
      ],
    },
  },
  country: {
    overview: {
      lead: { ...chapter('study', 'Economy', 280, 200, 'The country’s output, prices, rates and debt, one at a time, over the years you choose.'), aside: aside('Latest figures', 'The newest figure of each kind, with its period and how it is counted.') },
      chapters: [
        falls('Every large fall of the country’s main share index, how long it lasted and when it was over.', 280),
        returns(RETURNS_TITLE, 'The return of its shares after inflation: in recent years, since the first one and in years of high inflation.'),
        [
          chapter('sectors', 'Output by sector', 200, 160, 'How much of the country’s output manufacturing and services make, year by year.'),
          chapter('connected', 'Connected to', 200, 160, 'The central bank, the currency and the government bonds of the country, each with the reason.'),
        ],
        { ...chapter('stock-market', 'Stock market', 280, 200, 'What money in the country’s stock market became, dividends included, over the years you choose.'), aside: aside('Key readings', 'Price against profit, dividends, inflation and the policy rate, each at its latest.') },
        { ...chapter('market-map', 'Market map', 280, 180, 'The companies of the market, grouped by industry and sized by market value.'), aside: aside('Industries', 'Each industry’s part of the market, the largest first.') },
        chapter('sources', 'Return by source', 140, 160, 'How much of the return came from the price, from dividends and from the exchange rate.'),
        chapter('rankings', 'Company rankings', 230, 220, 'The country’s highest ranked companies, with the reasons for each place.'),
        chapter('lead', 'Main market driver', 150, 130, 'The industry or the currency that moves this market most, over the years.'),
        chapter('market-economy', 'Market and economy', 240, 170, 'Each sector’s part of the stock market beside its part of the economy.'),
        chapter('changed', 'Recent changes', 170, 160, 'The latest reports, meetings and rate changes that the country has, the newest first.'),
        related('Related countries', 'Other countries, nearer when their markets move more like this one.', 'The markets that move most like this one, with the return of each.'),
      ],
    },
    companies: {
      lead: [panel('Market by company', 280, 220, 'The largest companies as tiles inside their sector, and the others of each sector as one.')],
      chapters: [
        chapter('earned', 'Sales by region', 220, 180, 'Where in the world the largest companies of the country make their sales.'),
        [
          chapter('concentration', 'Concentration', 210, 160, 'How much of the market its largest companies make up.'),
          chapter('owners', 'Ownership', 210, 220, 'Who holds the shares of the listed companies: families, the state, funds and holders abroad.'),
        ],
        chapter('list', 'All companies', 280, 220, 'Every company with its sector, market value, dividend yield and price against profit.'),
        // Its answer can come late and take more room than its place, so nothing stands under it.
        chapter('outside', 'Foreign companies', 260, 150, 'Companies based elsewhere, by the share of their sales that each counts in this country.'),
      ],
    },
    property: {
      lead: chapter('prices', 'House prices', 280, 200, 'What homes were sold for over the years you choose, with and without inflation.'),
      chapters: [
        chapter('regions', 'Regions', 280, 220, 'Arrivals, population, incomes, unemployment and short lets of each region, on a map and over the years.'),
        [
          chapter('incomes', 'Prices and incomes', 210, 160, 'What homes cost against what people earn, year by year.'),
          chapter('rates', 'Loan rates', 210, 160, 'The interest on new home loans and on all home loans, over the years.'),
        ],
        [
          chapter('average', 'Average price', 180, 150, 'What homes in the country cost on average, over the years.'),
          chapter('payment', 'Monthly payment', 180, 150, 'What the loan on an average home costs a month, at the price and rate of each date.'),
        ],
        [
          chapter('types', 'Loan types', 210, 160, 'How much of the new home loans has a rate that is variable or fixed for up to a year.'),
          chapter('share', 'Share paid with loans', 210, 160, 'How much of the money paid for homes came from bank loans.'),
        ],
        chapter('loans', 'New home loans', 200, 160, 'How much banks lent to buy homes, quarter by quarter.'),
        [
          chapter('sold', 'Homes sold', 180, 150, 'How many homes were sold, period by period.'),
          chapter('licensed', 'Homes licensed', 180, 150, 'How many new homes were licensed.'),
        ],
        chapter('commercial', 'Offices, shops and industry', 230, 180, 'What commercial property was sold for, year by year, beside homes.'),
        [
          chapter('investment', 'Public investment', 210, 160, 'What the state spends on lasting things, year by year.'),
          chapter('taxes', 'Property taxes', 210, 160, 'What yearly taxes on land and buildings bring in.'),
        ],
        chapter('others', 'Other countries', 230, 200, 'House prices, public investment and property taxes of each country.'),
        chapter('companies', 'Property companies', 180, 150, 'The listed property companies and property funds based in the country.'),
        chapter('buying', 'Buying and renting', 280, 220, 'What an owner and a renter each have left, year by year, at the figures you choose.'),
        chapter('letting', 'Letting a home', 280, 220, 'What a home bought to let returns after costs, tax and the loan.'),
      ],
    },
    'cost-of-living': {
      lead: chapter('level', 'Price level', 280, 200, 'What the same things cost in the country and across the EU, year by year.'),
      chapters: [
        group('electricity', 'Electricity', [
          panel('Homes', 210, 160, 'What homes pay for electricity, beside the EU average.'),
          panel('Companies', 210, 160, 'What companies pay for electricity, beside the EU average.'),
        ]),
        chapter('gas', 'Gas for homes', 210, 160, 'What homes pay for gas, beside the EU average.'),
        chapter('others', 'Other countries', 230, 200, 'Prices, housing, electricity and gas of each country.'),
      ],
    },
    calendar: {
      lead: [panel('Events', 230, 220, 'The reports, meetings and rate changes that the country has, past and due, each on its day.')],
      chapters: [
        [
          chapter('moves', 'Moves on rate decisions', 260, 220, 'How far the market usually moves on the days the central bank decides its rate.'),
          chapter('past', 'Expected and published', 260, 200, 'What was expected of each past report, what was published and how the market moved.'),
        ],
        chapter('days', 'Largest daily moves', 280, 220, 'The market’s best and worst days, with what was published on each.'),
      ],
    },
  },
  currency: {
    overview: {
      lead: study('Exchange rate', 'What one unit of the currency buys in another, over the years you choose.', 'Rates, inflation and buying power, each beside its usual range.'),
      chapters: [
        beside('the currency'),
        returns(CHANGES_TITLE, 'What the currency gained or lost: in recent years, since the first one and in years of high inflation.'),
        group('against-others', 'Currency comparison', [
          panel('Change by currency', 280, 160, 'What each other currency did against this one, over the period you choose.'),
          panel('Days at each rate', 130, 150, 'How many days the currency spent at each rate, and where it stands now.'),
          panel('{name} and shares', 150, 170, 'How stock markets did in months when the currency rose and when it fell.'),
        ], 'column'),
        positions('the currency'),
        related('Related currencies', 'Other currencies, nearer when they move more like this one.', 'The currencies that move most like this one, with the change of each.'),
        chapter('your-return', 'Fund return by currency', 270, 220, 'One fund’s return for a reader in this currency and in another, year by year.'),
      ],
    },
    rates: {
      lead: [panel('Policy rates', 260, 200, 'The policy rates of two central banks, over the years you choose.')],
      chapters: [
        chapter('pays', 'Yields in both currencies', 230, 160, 'What government bonds pay in each of two currencies, and the gap between them.'),
        chapter('after-inflation', 'Policy rate after inflation', 230, 160, 'What the policy rate leaves once inflation is taken off, in both places.'),
      ],
    },
  },
  commodity: {
    overview: {
      lead: study('Price', 'The price over the years you choose, with the events that moved it.', 'Stocks, demand and the price after inflation, each beside its usual range.'),
      chapters: [
        beside('the price'),
        returns(CHANGES_TITLE, 'What the price did after inflation: in recent years, since the first one and in years of high inflation.'),
        chapter('deliveries', 'Price by delivery month', 220, 180, 'What is paid today for delivery in each month ahead, beside the same a year ago.'),
        positions('the commodity'),
        chapter('when-others-fall', '{name} and other assets', 270, 160, 'How the price did in the months when shares and bonds fell.'),
        // Their answers can come late and take more room than their places, so nothing stands under them, here and on the tab of companies.
        related('Related companies', 'Companies whose shares move with the price, nearer when the tie is stronger.', 'The companies that move most with the price, with the return of each.'),
      ],
    },
    'supply-demand': {
      lead: [panel('{name} in storage', 280, 220, 'How much is stored today, against the usual level for the time of year.')],
      chapters: [
        chapter('producers', 'Producing countries', 240, 130, 'The countries that produce the most, on a map and in a list.'),
        chapter('balance', 'Supply and use', 220, 150, 'What the world produced and used each year, and how its stocks changed.'),
        chapter('forecast', 'Demand forecasts', 240, 150, 'How forecasts for each year changed, and how close they came.'),
      ],
    },
    companies: {
      lead: [panel('{name} sellers', 280, 220, 'Companies that sell the commodity, by the share of their sales that comes from it.')],
      chapters: [
        chapter('buyers', '{name} buyers', 200, 160, 'Companies that buy the commodity, by the share of their costs that goes to it.'),
        chapter('stated-effect', '{name} sensitivity', 260, 200, 'What companies say a move of the price does to their profit.'),
        chapter('margins', 'Margins and price', 170, 220, 'Profit margins of producers and buyers, beside the price, year by year.'),
        chapter('shares-moved', 'Share price reaction', 280, 160, 'How share prices moved in months when the price moved a lot.'),
      ],
    },
    economy: {
      lead: [panel('{name} and consumer prices', 240, 220, 'What shops in the euro area charge for it, beside its price on the market.')],
      chapters: [
        [
          chapter('net-exports', 'Net exports by country', 280, 150, 'Which countries sell more than they buy, and what part of world trade that is.'),
          chapter('currencies', 'Currencies and the price', 280, 170, 'How closely each currency moves with the price.'),
        ],
        chapter('inflation', 'Contribution to inflation', 190, 140, 'How many points this group of goods added to the inflation of the euro area, month by month.'),
        chapter('rules', 'Policy decisions', 130, 130, 'The meetings and rules ahead that can change supply or demand, by day.'),
      ],
    },
  },
  crypto: {
    overview: {
      lead: study('Price', 'The price of the coin over the years you choose, with the events that moved it.', 'Swings, supply and trading, each beside its usual range.'),
      chapters: [
        beside('the coin'),
        returns(RETURNS_TITLE, 'The return of the coin after inflation: in recent years, since the first one and in years of high inflation.'),
        chapter('slice', 'Portfolio with {name}', 190, 220, 'What a small part of a portfolio in the coin did to its return and its falls.'),
        chapter('entry', 'Returns by holding period', 250, 130, 'The yearly return for every date of buying and selling.'),
        group('others', '{name} and other assets', [
          panel('Correlation', 200, 140, 'How closely the coin has moved with shares, gold and the dollar.'),
          panel('Usual daily move', 200, 150, 'How far the coin moves on a usual day, beside other assets.'),
        ], 'column'),
        positions('the coin'),
        related('Related coins', 'Other coins, nearer when they move more like this one.', 'The coins that move most like this one, with the return of each.'),
      ],
    },
    'funds-companies': {
      lead: [
        panel('{name} funds', 240, 190, 'The funds that hold the coin, with their size, cost and return.'),
        panel('{name} companies', 240, 190, 'The companies that hold the coin, with how much each has.'),
      ],
      chapters: [
        chapter('paid', 'Price of coins held', 200, 130, 'What a buyer of each company’s shares pays for the coins behind them.'),
        group('behind', 'Coins per share', [
          panel('Coins held per share', 200, 140, 'How many coins stand behind each company’s shares, year by year.'),
          panel('Change by source', 200, 130, 'Whether that changed because of coins bought or shares issued.'),
        ]),
        group('gap', undefined, [
          panel('Fund return minus {name}', 160, 130, 'How far each fund fell behind the coin it holds.'),
          panel('Price gap to holdings', 160, 140, 'How far each fund trades from the value of its coins.'),
        ]),
      ],
    },
  },
  'central-bank': {
    overview: {
      lead: study('Policy rate', 'The bank’s policy rate over the years, with each decision marked.', 'Inflation, jobs and market rates, each beside its usual range.'),
      chapters: [
        beside('the policy rate'),
        returns(CHANGES_TITLE, 'How far the policy rate rose or fell in recent years, since it began and in years of high inflation.'),
        group('decisions', 'Rate decisions', [
          { ...panel('Next meeting', 260, 130, 'The day on which the bank next decides its rate.'), low: true },
          panel('Rate moves by bank', 260, 180, 'When this bank and the others raised and cut, meeting by meeting.'),
        ], 'last-wide'),
        group('turns', 'Rate cycles', [
          panel('Policy rate', 210, 130, 'Past rounds of increases and cuts, all drawn from their first move.'),
          panel('World shares', 210, 130, 'What world shares did after the first move of each round.'),
        ]),
        related('Related central banks', 'Other central banks, nearer when their rates move more like this one’s.', 'The banks whose rates move most like this one’s, with the rate of each.'),
      ],
    },
    'rate-changes': {
      lead: [panel('Rate changes', 280, 220, 'Every change of the bank’s rate, with the rate before and after it.')],
      chapters: [],
    },
    path: {
      lead: [panel('Expected rate path', 250, 190, 'Where markets and the bank itself expect the rate to go, meeting by meeting.')],
      chapters: [
        group('before', undefined, [panel('Expected rate history', 220, 150, 'How the rate expected for one date changed as that date came closer.')]),
        group('past', 'Forecast record', [
          panel('Past paths', 260, 160, 'The paths markets expected in the past, over the rate that followed.'),
          panel('Average error', 260, 130, 'How far past paths were from the rate that followed, by how far ahead they looked.'),
        ], 'first-wide'),
        chapter('outcomes', 'Rate probabilities', 230, 220, 'How likely the dealers and investors in a survey think each level of the rate is.'),
      ],
    },
  },
  yields: {
    overview: {
      lead: study('10-year yield', 'What the 10-year bond has paid a year, over the years you choose, with the events that moved it.', 'The yield after inflation, the slope and the policy rate, each beside its usual range.'),
      chapters: [
        beside('the yield'),
        returns(CHANGES_TITLE, 'How far the yield rose or fell in recent years, since it began and in years of high inflation.'),
        group('pay', 'Yields by maturity', [
          panel('Interest by maturity', 170, 130, 'What the same money lent earns in a year, from three months to thirty years.'),
          panel('Change in yields', 170, 130, 'How far each maturity moved over the last week and month.'),
        ]),
        group('countries', 'Yields by country', [
          panel('10-year, by country', 280, 220, 'What each government pays to borrow for ten years, the highest first.'),
          panel('Gap between countries', 280, 150, 'The difference between this yield and another country’s, over the years.'),
        ]),
        group('month', 'Daily changes', [
          panel('10-year yield, daily change', 180, 130, 'How far the yield moved each day of the month.'),
          panel('Events', 180, 130, 'The reports and the changes of the policy rate in the month, each on its day.'),
        ], 'first-wide'),
        positions('the bonds'),
        related('Related government bonds', 'Other countries’ bonds, nearer when their yields move more like these.', 'The bonds that move most like these, with the change of each.'),
      ],
    },
    curve: {
      lead: [panel('Yield curve', 280, 220, 'What each maturity pays today, beside the curve of any past date.')],
      chapters: [
        chapter('field', 'Yield history', 230, 220, 'Every maturity on every date, coloured by what it paid.'),
        group('risk', 'Yield sensitivity', [
          panel('Break-even yield rise', 180, 130, 'How far yields can rise before a year’s interest is lost.'),
          panel('Bond price change', 180, 130, 'What a rise or a fall in yields does to the price of each bond.'),
        ]),
        chapter('ahead', 'Implied 1-year rates', 230, 150, 'The one-year rate that today’s yields imply for each year ahead, which is not a forecast.'),
        chapter('maturities', 'All maturities', 240, 220, 'Every maturity with its yield, its change and its place in the usual range.'),
      ],
    },
    stocks: {
      lead: [panel('Profit and bond yields', 260, 220, 'What companies earn on their share price today, beside what these bonds pay.')],
      chapters: [
        chapter('link', 'Correlation', 180, 130, 'Whether shares and bonds have moved together or apart, over the years.'),
        chapter('jumps', 'Large yield moves', 210, 160, 'How each sector’s shares did in months when yields jumped or dropped.'),
        group('paying', 'Yields above bonds', [
          panel('Companies above bonds', 240, 170, 'How many companies have a higher dividend yield than these bonds.'),
          panel('Dividend yield', 240, 180, 'The companies with a higher dividend yield than these bonds.'),
        ], 'column'),
        chapter('funds', 'Bond funds', 240, 220, 'Funds that hold these bonds, by years to repayment, with their cost and size.'),
      ],
    },
  },
  credit: {
    overview: {
      lead: study('Extra yield', 'What companies pay to borrow over what the government pays, over the years you choose.', 'Defaults, debt and lending standards, each beside its usual range.'),
      chapters: [
        beside('the extra yield'),
        returns(CHANGES_TITLE, 'How far the extra yield moved: in recent years, since the first one and in years of high inflation.'),
        group('earned', 'Extra yield history', [
          panel('Extra yield breakdown', 220, 150, 'The part of the extra yield that expected defaults explain, and the part they do not.'),
          panel('Months by extra yield', 220, 160, 'How often the extra yield was at each level, and where it stands now.'),
        ]),
        related('Related credit markets', 'Other markets for company debt, nearer when they move more like this one.', 'The markets that move most like this one, with the change of each.'),
      ],
    },
    refinancing: {
      lead: [panel('Debt maturities', 280, 220, 'How much debt US companies have to repay in each year ahead, from their own accounts.')],
      chapters: [
        group('cost', 'Refinancing cost', [
          panel('Old and new rates', 270, 200, 'The rate on the debt that ends, beside the rate a new loan would carry.'),
          panel('Added interest by company', 190, 210, 'Whose yearly interest would grow the most, as a part of profit.'),
        ], 'column'),
        group('door', 'New lending', [
          panel('New bonds', 240, 170, 'How much new debt companies sold each month, by quality.'),
          panel('Bank lending standards', 240, 160, 'Whether banks are making loans to companies harder or easier to get.'),
        ]),
      ],
    },
    companies: {
      lead: [panel('Shares and bonds', 280, 220, 'One company’s shares and the extra yield on its bonds, on the same dates.')],
      chapters: [
        chapter('paying', 'Extra yield by company', 160, 160, 'The companies that pay the most and the least to borrow.'),
        chapter('carry', 'Debt and profit', 250, 190, 'US companies by how many times profit covers the interest, with the debt of each.'),
        chapter('funds', 'Bond funds', 260, 220, 'Funds that hold company bonds, by years to repayment, with their cost and size.'),
      ],
    },
  },
}

/** What the page of one instrument will show after the blocks of its kind. A line goes once the backend in production sends its figures. */
const OWN: Readonly<Record<string, readonly BuiltChapter[]>> = {
  'macro:euro-area-unemployment': [chapter('countries', 'Unemployment rate by country', 200, 160, 'The unemployment rate of each country of the euro area, side by side in the same month.')],
}
export const ownChapters = (kind: BeingBuiltKind, slug: string): readonly BuiltChapter[] => OWN[`${kind}:${slug}`] ?? []

/** The tabs of an instrument without figures: those of its kind, and what it alone has at the end of the first one. */
export function builtTabs(kind: BeingBuiltKind, slug: string): Readonly<Record<string, BuiltTab>> {
  const { overview, ...others } = BEING_BUILT[kind], own = ownChapters(kind, slug)
  return own.length ? { overview: { ...overview, chapters: [...overview.chapters, ...own] }, ...others } : BEING_BUILT[kind]
}

/** The page of an index in points that is no price of shares: it has no return, no members and no market around it. */
export const INDEX_IN_POINTS: BuiltTab = {
  lead: chapter('study', 'Level', 280, 200, 'The level of the index over the years you choose, with its change in points.'),
  chapters: [
    beside('the level'),
    returns(CHANGES_TITLE, 'How far the level rose or fell in recent years, since it began and in years of high inflation.'),
    chapter('levels', 'Days at each level', 200, 160, 'How many days the index stood at each level, and how many were lower than the last one.'),
  ],
}

/** The tab of a country that none of its sources covers: that once, and the countries that have figures. */
export const COST_OF_LIVING_ELSEWHERE: BuiltTab = { lead: chapter('living', 'Cost of living', 150, 130, 'Today the figures cover European countries only.'), chapters: BEING_BUILT.country['cost-of-living'].chapters.slice(-1) }

/** The page of every country at once. */
export const COUNTRIES_BEING_BUILT: BuiltTab = {
  lead: [panel('Countries by market', 150, 130, 'Every country on the map, coloured by the measure you choose for its stock market.')],
  chapters: [
    chapter('two-measures', 'Measure comparison', 240, 140, 'Any two measures of each country against each other, and the way it moved.'),
    chapter('table', 'All countries', 280, 220, 'Every country in one table, by output, growth, prices, rates and debt.'),
  ],
}
