import type { AlertItem, AlertTone, ThesisSummary } from '../contract'
import { fixtureId, rng } from './random'
import { daysAgoIso } from './world'

/**
 * Synthetic alerts for design review and browser QA. Nothing here is market data.
 *
 * A thesis's alerts are drawn from the fixture world itself, so an alert never contradicts
 * the page it opens: they name what moved in its re-tests, never a check count. A panel's
 * alerts come from the one made-up panel below; the site has no page for a panel.
 *
 * - `some`: about ten alerts over two weeks, the default.
 * - `many`: two months of a busy inbox. The panel fires up to its weekly limit, with
 *   its quiet days between alerts about one stock, and the watched theses are
 *   re-tested every week.
 */
export type AlertsScenario = 'some' | 'many'

type Draft = Omit<AlertItem, 'read'>

type Sources = Readonly<{
  theses: readonly (ThesisSummary & { name: string })[]
  /** Variants of the latest set of tests on the first thesis that stayed ahead after costs. */
  aheadOf27: number
}>

/** The panel the panel alerts name: how many of its models must agree, its limits, and the stocks that moved today. */
const PANEL = {
  id: fixtureId('panel:core'),
  name: 'Core panel',
  models: 4,
  agreementNeeded: 3,
  holdDays: 2,
  quietDays: 3,
  weeklyCap: 3,
  assets: ['AAPL', 'MSFT', 'NVDA', 'COST', 'V', 'LLY'],
  movedToday: [{ ticker: 'AAPL', before: 1, after: 3 }, { ticker: 'NVDA', before: 3, after: 2 }, { ticker: 'COST', before: 1, after: 2 }],
} as const

const state = (flag: boolean) => (flag ? 'flagged' : 'not flagged')

function panelMove(key: string, ticker: string, before: number, after: number, days: number, hour: number): Draft {
  const n = PANEL.models
  const nowFlag = after >= PANEL.agreementNeeded
  const wasFlag = before >= PANEL.agreementNeeded
  const tone: AlertTone = nowFlag && !wasFlag ? 'ok' : !nowFlag && wasFlag ? 'warn' : after > before ? 'ok' : 'warn'
  return {
    id: fixtureId(`alert:p:${PANEL.id}:${key}`),
    kind: 'panel',
    source: PANEL.name,
    sourceId: PANEL.id,
    tone,
    at: daysAgoIso(days, hour),
    title: nowFlag === wasFlag ? `${ticker} is still ${state(nowFlag)}, but agreement moved` : `${ticker} went from ${state(wasFlag)} to ${state(nowFlag)}`,
    why: `${after} of ${n} models now flag it, against ${before} the day before.`,
    rule: `Agreement needed: ${PANEL.agreementNeeded} of ${n}, held ${PANEL.holdDays} days`,
    before: { count: before, of: n },
    after: { count: after, of: n },
  }
}

function panelConditions(key: string, label: string, days: number, hour: number, covered: boolean): Draft {
  const n = PANEL.models
  return {
    id: fixtureId(`alert:p:${PANEL.id}:cond:${key}`),
    kind: 'panel',
    source: PANEL.name,
    sourceId: PANEL.id,
    tone: covered ? 'ok' : 'bad',
    at: daysAgoIso(days, hour),
    title: covered ? `Conditions changed: ${label}` : `Conditions nobody covers: ${label}`,
    why: covered ? `Two of the ${n} models have a good record on days like this.` : `None of the ${n} models has a good record on days like this.`,
    rule: 'Alert: conditions change, held 2 days',
    before: null,
    after: null,
  }
}

function checksMove(t: Sources['theses'][number], key: string, before: number, after: number, days: number, hour: number, cadence: string): Draft {
  const weaker = after < before
  return {
    id: fixtureId(`alert:t:${t.id}:${key}`),
    kind: 'thesis',
    source: t.name,
    sourceId: t.id,
    tone: weaker ? 'warn' : 'ok',
    at: daysAgoIso(days, hour),
    // A thesis alert names what moved, never a count of checks (checks are not built; IA 3.3).
    title: weaker ? 'Behind the benchmark in the latest re-test' : 'Ahead of the benchmark again',
    why: weaker ? 'The last three months were weaker than the full period.' : 'Ahead again with the newest prices, after costs.',
    rule: `${cadence} re-test`,
    before: null,
    after: null,
  }
}

function retest(t: Sources['theses'][number], key: string, variants: number, ahead: number, days: number, hour: number, cadence: string): Draft {
  return {
    id: fixtureId(`alert:t:${t.id}:retest:${key}`),
    kind: 'thesis',
    source: t.name,
    sourceId: t.id,
    tone: ahead * 2 >= variants ? 'ok' : 'warn',
    at: daysAgoIso(days, hour),
    title: `Re-test finished on ${variants} variants`,
    why: `${ahead} of ${variants} stayed ahead after costs.`,
    rule: `${cadence} re-test`,
    before: null,
    after: null,
  }
}

function behind(t: Sources['theses'][number], key: string, days: number, hour: number): Draft {
  return {
    id: fixtureId(`alert:t:${t.id}:behind:${key}`),
    kind: 'thesis',
    source: t.name,
    sourceId: t.id,
    tone: 'bad',
    at: daysAgoIso(days, hour),
    title: 'Still behind the benchmark after costs',
    why: 'Nothing changed since the last test. Re-tests pause until you edit the idea.',
    rule: 'Monthly re-test',
    before: null,
    after: null,
  }
}

/** A thesis's checks, walked back from today's count one re-test at a time. */
function checksChain(t: Sources['theses'][number], seed: number, steps: number): number[] {
  const r = rng(seed)
  const chain = [t.checksHolding]
  for (let i = 1; i <= steps; i++) {
    const current = chain[i - 1]
    const move = r() < 0.5 ? 1 : -1
    chain.push(Math.max(0, Math.min(t.checksTotal, current + (current + move < 0 || current + move > t.checksTotal ? -move : move))))
  }
  return chain
}

function some({ theses, aheadOf27 }: Sources): Draft[] {
  const items: Draft[] = []
  const [winners, quiet, cheap] = theses
  PANEL.movedToday.slice(0, 2).forEach((row, i) => {
    items.push(panelMove(`today:${row.ticker}`, row.ticker, row.before, row.after, 0, 7 - i))
  })
  items.push(panelConditions('highvol', 'high volatility', 0, 6, true))
  const [a, b] = PANEL.assets
  items.push(panelMove(`d8:${a}`, a, 4, 3, 8, 8))
  items.push(panelMove(`d12:${b}`, b, 3, 1, 12, 7))
  if (quiet) items.push(checksMove(quiet, 'd1', Math.min(quiet.checksTotal, quiet.checksHolding + 1), quiet.checksHolding, 1, 18, 'Monthly'))
  if (winners) {
    items.push(retest(winners, 'd2', 27, aheadOf27, 2, 9, 'Monthly'))
    items.push(checksMove(winners, 'd9', Math.max(0, winners.checksHolding - 1), winners.checksHolding, 9, 18, 'Monthly'))
  }
  if (cheap) items.push(behind(cheap, 'd3', 3, 10))
  return items
}

function many({ theses, aheadOf27 }: Sources): Draft[] {
  const items: Draft[] = []
  const DAYS = 60
  const r = rng(9031)
  const n = PANEL.models
  const placed: number[] = []
  // At most the weekly limit in any seven days.
  const fits = (days: number) => {
    for (let start = days - 6; start <= days; start++) {
      if (placed.filter((d) => d >= start && d <= start + 6).length >= PANEL.weeklyCap) return false
    }
    return true
  }
  PANEL.movedToday.slice(0, PANEL.weeklyCap).forEach((row, i) => {
    placed.push(0)
    items.push(panelMove(`today:${row.ticker}`, row.ticker, row.before, row.after, 0, 7 - i))
  })
  // A quiet spell after an alert about the same stock.
  const lastAbout = new Map<string, number>()
  for (let days = 1; days < DAYS; days++) {
    const busy = (days >= 8 && days <= 20) || (days >= 35 && days <= 41)
    if (r() > (busy ? 0.75 : 0.3) || !fits(days)) continue
    if (r() < 0.18) {
      placed.push(days)
      items.push(panelConditions(`d${days}`, r() < 0.5 ? 'falling market' : 'high volatility', days, 6, r() < 0.6))
      continue
    }
    const ticker = PANEL.assets[Math.floor(r() * PANEL.assets.length)]
    const last = lastAbout.get(ticker)
    if (last !== undefined && days - last <= PANEL.quietDays) continue
    lastAbout.set(ticker, days)
    placed.push(days)
    const before = Math.floor(r() * (n + 1))
    let after = Math.max(0, Math.min(n, before + (r() < 0.5 ? -1 : 1) * (1 + Math.floor(r() * 2))))
    if (after === before) after = before === n ? n - 1 : before + 1
    items.push(panelMove(`d${days}:${ticker}`, ticker, before, after, days, 7 + Math.floor(r() * 3)))
  }
  theses.forEach((t, index) => {
    // The first two theses re-test weekly, the rest monthly (the platform serves no schedule yet).
    const weekly = index < 2
    const cadence = weekly ? 'Weekly' : 'Monthly'
    const every = weekly ? 7 : 30
    const runs = Math.floor(DAYS / every)
    const chain = checksChain(t, 4400 + index * 17, runs)
    for (let i = 0; i < runs; i++) {
      const days = 1 + index + i * every
      if (days >= DAYS) break
      const after = chain[i]
      const before = chain[i + 1]
      if (after !== before) items.push(checksMove(t, `m${i}`, before, after, days, 18, cadence))
      else if (after === 0) items.push(behind(t, `m${i}`, days, 10))
      else items.push(retest(t, `m${i}`, 27, Math.max(0, aheadOf27 - i), days, 9, cadence))
    }
  })
  return items
}

/** Newest first; the newest `unread` are unread unless the reader marked them. */
export function fixtureAlerts(scenario: AlertsScenario, sources: Sources, read: ReadonlySet<string>): AlertItem[] {
  const drafts = scenario === 'many' ? many(sources) : some(sources)
  const unread = scenario === 'many' ? 9 : 5
  const seen = new Set<string>()
  return drafts
    .filter((d) => (seen.has(d.id) ? false : (seen.add(d.id), true)))
    .sort((a, b) => b.at.localeCompare(a.at))
    .map((item, i) => ({ ...item, read: read.has(item.id) || i >= unread }))
}
