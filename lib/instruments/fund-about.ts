import type { StockResearchData } from '../stock-research'
import { descriptionSourceLabel } from '../research-provenance'
import { formatFullDay } from '../format-date'
import { figureIdentity } from '../finance'

/** A figure of a fund as its source names it. Null: it has none now, and `reason` says why when that is known. */
export type FundFigure = { key: string; label: string; value: string | null; reason: string | null }
export type FundFact = { label: string; value: string }

/** What is said of a fund besides its list and its prices. Each part is empty when its source has nothing. */
export type FundAbout = {
  description: string | null
  /** Who wrote it, and when it was read: "Source: Yahoo · retrieved Dec 3, 2026". */
  source: string | null
  facts: FundFact[]
  portfolio: FundFigure[]
  exposure: FundFigure[]
  distributions: FundFigure[]
  risk: FundFigure[]
  /** The largest holdings and the sectors of the same source, for a fund whose whole list is not held. */
  holdings: { key: string; name: string; weight: number | null }[]
  sectors: { name: string; weight: number | null }[]
}

export const NOTHING_SAID: FundAbout = { description: null, source: null, facts: [], portfolio: [], exposure: [], distributions: [], risk: [], holdings: [], sectors: [] }

const LARGEST = 10

/** `line` is what the search list calls it ("ETF"), `exchange` the name of where it trades. */
export function fundAboutOf(data: StockResearchData, line: string | null, exchange: string | null): FundAbout {
  const figures = (theme: string) => (data.themes.find(({ key }) => key === theme)?.metrics ?? []).map(({ key, label, value, reason }): FundFigure => ({ key, label, value, reason }))
  const { aboutSource, aboutSourceName, aboutFetchedAt, holdings, sectorWeights } = data.fundamentals
  const source = descriptionSourceLabel(aboutSource, aboutSourceName), day = formatFullDay(aboutFetchedAt)
  const reported = new Set(data.profileFacts.map(({ label }) => label.trim().toLowerCase()))
  // What the source says of its moves is in no group of figures: it stands with the risk.
  const grouped = new Set(data.themes.flatMap(({ metrics }) => metrics.map(({ key }) => figureIdentity(key))))
  const moves = data.fundamentals.risk.filter(({ label, value }) => value && !grouped.has(figureIdentity(label))).map(({ label, value }): FundFigure => ({ key: label, label, value, reason: null }))
  // Said once: these stand under the facts.
  const portfolio = figures('portfolio'), under = new Set(portfolio.map(({ key }) => figureIdentity(key)))
  return {
    description: data.description,
    source: data.description && source ? `Source: ${source}${day ? ` · retrieved ${day}` : ''}` : null,
    facts: [
      ...(line && !reported.has('type') && !reported.has('asset type') ? [{ label: 'Type', value: line }] : []),
      ...(exchange && !reported.has('exchange') ? [{ label: 'Exchange', value: exchange }] : []),
      ...[...data.profileFacts, ...data.identifiers].filter(({ label }) => !under.has(figureIdentity(label))).map(({ label, value }) => ({ label, value })),
    ],
    portfolio, exposure: figures('exposure'), distributions: figures('distributions'), risk: [...figures('risk'), ...moves],
    holdings: holdings.slice(0, LARGEST).map(({ symbol, name, weightPercent }) => ({ key: `${symbol}-${name}`, name: [symbol, name].filter(Boolean).join(' · '), weight: weightPercent })),
    sectors: sectorWeights.slice(0, LARGEST).map(({ sector, weightPercent }) => ({ name: sector, weight: weightPercent })),
  }
}
