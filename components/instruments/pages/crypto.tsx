import { findBeingBuilt } from '@/components/instruments/BeingBuiltPage'
import SourceLines from '@/components/instruments/SourceLines'
import { CoinCompaniesBlock } from '@/components/instruments/pages/coin-companies'
import { CoinFundsBlock } from '@/components/instruments/pages/coin-funds'
import { marketPage, type DrawnTab } from '@/components/instruments/pages/market'
import { PositionsChapter } from '@/components/instruments/market/Positions'
import { LinksBlock } from '@/components/instruments/pages/correlation'
import { MovesBlock, PortfolioBlock, YearsBlock } from '@/components/instruments/pages/crypto-tabs'
import { RelatedChapter } from '@/components/instruments/pages/market-related'
import { StudyChapter } from '@/components/instruments/pages/market-tabs'
import { FallsBlock, ReturnsBlock } from '@/components/instruments/times/TimesBlocks'
import { FUNDAMENTALS_MEASURES as MEASURES } from '@/components/stocks/fundamentals/measures'
import { BEING_BUILT, isChapter, type BuiltTab } from '@/lib/instruments/being-built'
import { coinCompanies, coinFunds, coinLinks, coinMoney, coinPortfolio, coinYears, dailyMoves, findMarket, marketRelated, marketStudy, OWN_MONEY } from '@/lib/instruments/market-source'
import type { InstrumentContent, InstrumentSource } from '@/lib/instruments/page'
import { longWords } from '@/lib/instruments/positions'
import { positionsOf } from '@/lib/instruments/positions-source'
import { inHand } from '@/lib/instruments/events-source'
import { FALLS_TITLE, RETURNS_TITLE } from '@/lib/instruments/times'
import { timesOf } from '@/lib/instruments/times-source'

/** The funds stand across the page, over the companies, when either has come. Without both the two places share a row. */
const FUNDS = BEING_BUILT.crypto['funds-companies'], ACROSS: BuiltTab = isChapter(FUNDS.lead) ? FUNDS : { ...FUNDS, lead: { id: 'lead', place: 'column', panels: FUNDS.lead } }

/** A coin, in the reader's money. */
async function find(slug: string): Promise<InstrumentContent | null> {
  const found = await findMarket('crypto', slug)
  if (!found) return findBeingBuilt('crypto', slug)
  const { id } = found, codes = await coinMoney(), inMoney = (money: string | undefined) => ({ id, kind: 'crypto', money: money ?? OWN_MONEY } as const)
  return marketPage('crypto', slug, found, {
    choices: [{ param: 'currency', own: OWN_MONEY, note: 'Daily price', ...(codes ? { codes } : {}) }],
    read: ({ currency }) => marketStudy(inMoney(currency)),
    tabs: BEING_BUILT.crypto,
    overview: async ({ name, asked: { currency }, page, study }) => {
      const at = { name, page, first: study }, money = currency ?? OWN_MONEY, held = positionsOf(id), years = coinYears(id, money), links = coinLinks(id, money), portfolio = coinPortfolio(id, money), moves = dailyMoves(id), related = marketRelated(inMoney(currency)), times = timesOf('crypto', id), timesHere = await inHand(times)
      return {
        real: {
          study: { whole: (waiting) => <StudyChapter name={name} page={page} label="Price" study={study} money={money} waiting={waiting} /> },
          falls: { blocks: { [FALLS_TITLE]: (waiting) => <FallsBlock usual="coin" {...at} times={times} here={timesHere} waiting={waiting} /> } },
          returns: { blocks: { [RETURNS_TITLE]: (waiting) => <ReturnsBlock {...at} times={times} here={timesHere} waiting={waiting} /> } },
          slice: { measure: MEASURES.dividends, blocks: { 'Portfolio with {name}': (waiting) => <PortfolioBlock {...at} portfolio={portfolio} waiting={waiting} /> } },
          entry: { measure: MEASURES.revenue, blocks: { 'Returns by holding period': () => <YearsBlock {...at} years={years} /> } },
          others: { blocks: { Correlation: (waiting) => <LinksBlock {...at} of="coin" links={links} waiting={waiting} />, 'Usual daily move': () => <MovesBlock {...at} moves={moves} /> } },
          positions: { whole: () => <PositionsChapter {...at} long={longWords('crypto', id, name)} positions={held} /> },
          related: { whole: () => <RelatedChapter {...at} label="Related coins" related={related} /> },
        },
        foot: <SourceLines answers={[study, times, portfolio, years, links, moves, held, related]} />,
      }
    },
    others: {
      'funds-companies': async ({ name, id, page, asked: { currency } }): Promise<DrawnTab> => {
        // The first blocks of the tab, each as long as its list: the tab comes whole when their one answer is here, so that it moves nothing.
        const money = currency ?? OWN_MONEY, [funds, companies] = await Promise.all([coinFunds(id, money), coinCompanies(id, money)]), at = { name, page }
        return {
          ...([funds, companies].some((came) => came.state === 'ready' && came.data) ? { tab: ACROSS } : {}), foot: null,
          real: { lead: { blocks: {
            ...(funds.state === 'ready' && !funds.data ? {} : { '{name} funds': (waiting) => <CoinFundsBlock {...at} funds={funds} waiting={waiting} /> }),
            ...(companies.state === 'ready' && !companies.data ? {} : { '{name} companies': (waiting) => <CoinCompaniesBlock {...at} companies={companies} waiting={waiting} /> }),
          } } },
        }
      },
    },
  })
}

const source: InstrumentSource = { kind: 'crypto', find }
export default source
