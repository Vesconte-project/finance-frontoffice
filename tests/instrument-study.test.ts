import assert from 'node:assert/strict'
import { test } from 'node:test'
import { marketMap } from '../lib/instruments/market-map'
import { RANKED_ROWS } from '../lib/instruments/ranked'
import { relatedGroups } from '../lib/instruments/related'
import { COMPACT_BOX, WIDE_BOX, nameFrom, orbitGeometry } from '../lib/relationship-orbit'
import type { StudyView } from '../lib/instruments/study'
import type { Connection } from '../lib/instruments/view'
import { GRADES, oilOverview, oilStudy } from '../lib/instruments/examples/commodity'
import { COUNTRY_CHOICES, countryMap, countryOverview, countryRanking, countryStudy, marketFrame, type CountryChoice } from '../lib/instruments/examples/country'
import { FED_CONNECTIONS, FED_OVERVIEW } from '../lib/instruments/examples/central-bank'
import { countryFigures } from '../lib/instruments/examples/countries'
import { OVERVIEW as CREDIT } from '../lib/instruments/examples/credit'
import { BITCOIN_CONNECTIONS, BITCOIN_OVERVIEW, COIN_CURRENCIES } from '../lib/instruments/examples/crypto'
import { euroOverview, READERS } from '../lib/instruments/examples/currency'
import { rateOf } from '../lib/instruments/examples/markets'
import { PRICE_ONLY } from '../lib/instruments/examples/derive'
import { SP500 } from '../lib/instruments/examples/index-fund'
import { LAST_DAY } from '../lib/instruments/examples/seed'
import { OVERVIEW as YIELDS } from '../lib/instruments/examples/yields'

const COUNTRIES = ['portugal', 'japan'] as const
const choicesOf = (slug: (typeof COUNTRIES)[number]): CountryChoice[] => COUNTRY_CHOICES[slug].codes.flatMap((currency) => [null, ...COUNTRY_CHOICES[slug].known].map((known) => ({ currency, beside: null, known })))
const own: CountryChoice = { currency: 'EUR', beside: null, known: null }

function check(name: string, view: StudyView, day: string) {
  assert.ok(view.next && view.next.date > day, `${name}: the next event is still to come`)
  assert.ok(view.measures.length <= 6, `${name}: at most six readings`)
  for (const mark of view.marks ?? []) assert.ok(mark.date <= day, `${name}: ${mark.label} has happened`)
  for (const { key, points, usual, place } of view.measures) {
    const now = points.at(-1)!
    assert.ok(points.length > 1 && now.date <= day, `${name} ${key} ends by the page's day`)
    assert.ok(place.low <= now.value && now.value <= place.high, `${name} ${key}: today is inside its reach`)
    assert.ok(place.low <= place.usual[0] && place.usual[0] <= place.usual[1] && place.usual[1] <= place.high, `${name} ${key}: the usual range is inside its reach`)
    // The band under the chart and the one on the row are the same.
    const last = !usual ? null : 'low' in usual ? usual : usual.points.at(-1)!
    if (last) assert.deepEqual([last.low, last.high], [...place.usual], `${name} ${key}: one usual range`)
  }
}

for (const slug of COUNTRIES) test(`${slug}: the readings of the first chapter hold in every currency and on every known day`, () => {
  for (const choice of choicesOf(slug)) check(`${slug} ${choice.currency} ${choice.known}`, countryStudy(slug, choice), choice.known ?? LAST_DAY)
  const { measures } = countryStudy(slug, { ...own, currency: COUNTRY_CHOICES[slug].own }), figures = countryFigures(slug)
  for (const key of ['priced', 'policy', 'inflation', 'growth', 'tenYear'] as const) assert.equal(measures.find((measure) => measure.key === key)!.points.at(-1)!.value, figures[key], key)
})

test('US government and corporate bonds: the readings of the first chapter hold for every maturity and grade', () => {
  for (const [term, view] of Object.entries(YIELDS.studies)) check(term, view, LAST_DAY)
  for (const [grade, view] of Object.entries(CREDIT.studies)) check(grade, view, LAST_DAY)
  assert.deepEqual([Object.keys(YIELDS.studies).length, Object.keys(CREDIT.studies).length], [4, 2])
})

test('the euro, bitcoin and the Fed: the readings hold in every currency', () => {
  for (const reader of READERS) check(`euro in ${reader}`, euroOverview(reader).study, LAST_DAY)
  for (const code of COIN_CURRENCIES) check(`bitcoin in ${code}`, BITCOIN_OVERVIEW.currencies[code].study, LAST_DAY)
  check('Federal Reserve', FED_OVERVIEW.study, LAST_DAY)
})

test('oil: the readings of the first chapter hold for both grades', () => {
  for (const grade of GRADES) check(grade, oilStudy(grade), LAST_DAY)
})

test('the index: the readings of the first chapter hold in every currency', () => {
  for (const [currency, view] of Object.entries(SP500.study)) check(`S&P 500 ${currency}`, view, LAST_DAY)
})

const PAGES: [string, readonly Connection[]][] = [
  ['Portugal', countryOverview('portugal', own).connections], ['oil', oilOverview('WTI').connections],
  ...choicesOf('japan').map((choice): [string, readonly Connection[]] => [`Japan ${choice.currency} ${choice.known ?? 'today'}`, countryOverview('japan', choice).connections]),
  ...Object.entries(YIELDS.connections).map(([term, connections]): [string, readonly Connection[]] => [`yields ${term}`, connections]), ...Object.entries(CREDIT.connections).map(([grade, connections]): [string, readonly Connection[]] => [`credit ${grade}`, connections]),
  ...['USD', 'EUR'].flatMap((currency): [string, readonly Connection[]][] => [[`S&P 500 ${currency}`, SP500.connections[currency]]]),
  ...READERS.map((reader): [string, readonly Connection[]] => [`euro in ${reader}`, euroOverview(reader).connections]), ...COIN_CURRENCIES.map((code): [string, readonly Connection[]] => [`bitcoin in ${code}`, BITCOIN_CONNECTIONS[code]]),
  ['Federal Reserve', FED_CONNECTIONS],
]
for (const [name, connections] of PAGES) {
  test(`${name}: the wheel holds one kind of thing, each once and in one sector`, () => {
    const groups = relatedGroups(connections), drawn = groups.flatMap(({ items }) => items)
    assert.equal(new Set(connections.map((item) => item.kind)).size, 1, 'a wheel never mixes kinds')
    assert.equal(drawn.length, connections.length, 'nothing is left out')
    assert.equal(new Set(drawn.map((item) => item.short ?? item.name)).size, drawn.length, 'no two share a name on the wheel')
    for (const item of drawn) assert.ok(item.basis && item.mini && item.change, `${item.name} says why it is here and what it did`)
  })
}

test('no name on a wheel covers another name or a ball, on a wide page or a phone', () => {
  for (const [name, connections] of PAGES) for (const [box, size] of [[WIDE_BOX, 0.9], [COMPACT_BOX, 0.56]] as const) {
    const groups = relatedGroups(connections), ties = groups.flatMap(({ key, items }) => items.map((item) => ({ symbol: item.short ?? item.name, zoneId: key, correlation: Math.abs(item.tie!) })))
    const { nodes } = orbitGeometry({ zoneId: '', ties, hidden: 0, zoneOrder: groups.map(({ key }) => key), scale: 'even' }, box)
    assert.equal(nodes.length, ties.length)
    for (const node of nodes) assert.equal(node.correlation, ties.find((tie) => tie.symbol === node.symbol)!.correlation, 'a trade of places changes no strength')
    // The letters alone, without the room around them.
    const names = nodes.map((node) => {
      const { side, dx, dy } = nameFrom(node, true), wide = (node.symbol.length * 6.9) / size, from = node.x + dx / size, left = side === 'start' ? from + 4 / size : side === 'end' ? from - wide - 4 / size : from - wide / 2
      return { unnamed: node.unnamed, left, right: left + wide, top: node.y + (dy - 5) / size, bottom: node.y + (dy + 5) / size }
    })
    assert.ok(names.filter(({ unnamed }) => unnamed).length <= names.length / 4, `${name}, ${box.width}: too many without a name`)
    names.forEach((one, index) => nodes.forEach((node, other) => {
      if (other === index || one.unnamed) return
      const second = names[other], away = Math.hypot(node.x - Math.max(one.left, Math.min(one.right, node.x)), node.y - Math.max(one.top, Math.min(one.bottom, node.y)))
      assert.ok(away >= node.radius * 0.7, `${name}, ${box.width}: ${nodes[index].symbol} covers the ball of ${node.symbol}`)
      assert.ok(second.unnamed || one.right <= second.left || second.right <= one.left || one.bottom <= second.top || second.bottom <= one.top, `${name}, ${box.width}: ${nodes[index].symbol} covers ${node.symbol}`)
    }))
  }
})

test('where names have no room, the closest keep theirs and none covers another', () => {
  const long = ['Dow Jones Industrial Average', 'S&P/TSX Composite', 'STOXX Europe 600', 'OMX Stockholm 30', 'SMI', 'CAC 40', 'MSCI ACWI', 'Nasdaq Composite', 'EURO STOXX 50', 'FTSE All-Share']
  const ties = long.flatMap((symbol, at) => [0.95, 0.7].map((from, half) => ({ symbol: half ? `${symbol} B` : symbol, zoneId: 'a', correlation: from - at * 0.02 })))
  const { nodes } = orbitGeometry({ zoneId: '', ties, hidden: 0, scale: 'even', name: 'S&P 500' }, COMPACT_BOX), named = nodes.filter((node) => !node.unnamed)
  assert.ok(named.length >= 8 && named.length < 20, `${named.length} have a name`)
  const rectOf = (node: (typeof nodes)[number]) => { const { side, dx, dy } = nameFrom(node, true), wide = (node.symbol.length * 7 + 9) / 0.56, x = node.x + dx / 0.56, left = side === 'start' ? x : side === 'end' ? x - wide : x - wide / 2; return { left, right: left + wide, top: node.y + (dy - 8.5) / 0.56, bottom: node.y + (dy + 8.5) / 0.56 } }
  type Rect = ReturnType<typeof rectOf>
  const meet = (one: Rect, two: Rect) => one.right > two.left && two.right > one.left && one.bottom > two.top && two.bottom > one.top
  const balls = nodes.map((node) => ({ node, rect: { left: node.x - node.radius, right: node.x + node.radius, top: node.y - node.radius, bottom: node.y + node.radius } }))
  for (const node of nodes) {
    const rect = rectOf(node), closer = named.filter((other) => other !== node && other.correlation >= node.correlation), outside = rect.left < 0 || rect.right > COMPACT_BOX.width
    const inTheWay = outside || closer.some((other) => meet(rect, rectOf(other))) || balls.some((ball) => ball.node !== node && meet(rect, ball.rect))
    if (node.unnamed) assert.ok(inTheWay || Math.hypot(node.x - COMPACT_BOX.width / 2, node.y - COMPACT_BOX.height / 2) < 120, `${node.symbol} had room`)
    else assert.ok(!inTheWay, `${node.symbol} is in the way`)
  }
})

test('what moves against the centre has its own side, after what moves with it', () => {
  const signs = relatedGroups(PAGES[1][1]).map(({ items }) => items.map((item) => Math.sign(item.tie!)))
  for (const sector of signs) assert.equal(new Set(sector).size, 1)
  const order = signs.map(([sign]) => sign)
  assert.deepEqual(order, [...order].sort((a, b) => b - a))
  assert.ok(order.includes(-1) && order.includes(1))
})

test('a connection with no measured tie or no group is left out of the wheel', () => {
  assert.deepEqual(relatedGroups([{ key: 'a', kind: 'company', name: 'A', basis: 'sells to it', group: 'Airlines' }, { key: 'b', kind: 'company', name: 'B', basis: 'sells to it', tie: 0, group: 'Airlines' }, { key: 'c', kind: 'company', name: 'C', basis: 'sells to it', tie: 0.4 }]), [])
})

type Spot = { x: number; y: number }
const sizeOf = (points: readonly Spot[]) => Math.abs(points.reduce((sum, a, index) => { const b = points[(index + 1) % points.length]; return sum + a.x * b.y - b.x * a.y }, 0)) / 2
const within = (points: readonly Spot[], x: number, y: number) => points.reduce((odd, a, index) => { const b = points[(index + 1) % points.length]; return (a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x ? !odd : odd }, false)

test('the market map divides the whole of each industry by company, and Others is what is left', () => {
  for (const slug of ['portugal', 'japan'] as const) for (const [box, named] of [[{ width: 900, height: 590 }, true], [{ width: 350, height: 350 }, false]] as const) {
    const { industries } = countryMap(slug, { ...own, currency: slug === 'japan' ? 'JPY' : 'EUR' }), map = marketMap(industries, box, named), where = `${slug} ${box.width}`
    assert.deepEqual(map.territories.map((territory) => territory.key), industries.map((industry) => industry.key))
    // On a wide page every industry is named outside the land, never on one of its companies.
    if (named) for (const territory of map.territories) assert.ok(territory.name && territory.plots.every((plot) => !plot.label?.industry.length), `${where} ${territory.key}: its name stands at its coast`)
    const whole = industries.reduce((sum, industry) => sum + industry.weight, 0), land = Math.PI * map.radius * map.radius
    for (const territory of map.territories) {
      const industry = industries.find((item) => item.key === territory.key)!, plots = territory.plots.filter((plot) => !plot.others)
      const drawn = new Set(plots.map((plot) => plot.key)), left = industry.companies.filter((company) => !drawn.has(company.key))
      assert.equal(drawn.size, plots.length, `${where} ${territory.key}: each company once`)
      for (const key of drawn) assert.ok(industry.companies.some((company) => company.key === key), `${where} ${key}: in its own industry`)
      // Nothing is lost: the plots come to the industry, and Others holds every company with none.
      const weights = new Map(industry.companies.map((company) => [company.key, company.weight])), others = territory.others
      assert.ok(Math.abs(plots.reduce((sum, plot) => sum + weights.get(plot.key)!, others?.weight ?? 0) - industry.weight) < 0.05, `${where} ${territory.key}: comes to its industry`)
      assert.equal(others?.count ?? 0, left.length + (industry.others?.count ?? 0), `${where} ${territory.key}: every other company is counted`)
      assert.deepEqual(territory.plots.map((plot) => Boolean(plot.others)), territory.plots.map((_, index) => Boolean(others) && index === territory.plots.length - 1), `${where} ${territory.key}: Others comes last, once`)
      for (const plot of territory.plots) {
        const share = (plot.others ? others!.weight : weights.get(plot.key)!) / whole, due = share * land
        // The borders take a strip along each edge, so a small plot is drawn a little under its share.
        const lost = due - sizeOf(plot.points), edge = 4 * Math.sqrt(due)
        assert.ok(lost > -0.05 * due - edge && lost < 0.05 * due + 6 * edge, `${where} ${plot.key}: its area follows its value`)
        for (const point of plot.points) assert.ok(Math.hypot(point.x - map.centre.x, point.y - map.centre.y) < map.radius + 2, `${where} ${plot.key} is on the land`)
        if (plot.label) assert.ok(within(plot.points, plot.label.x, plot.label.y), `${where} ${plot.key}: its code stands on it`)
      }
    }
    const outlines = map.territories.flatMap((territory) => territory.plots)
    for (const plot of outlines) for (const other of outlines) if (other !== plot) assert.ok(!plot.points.some((point) => within(other.points, point.x, point.y)), `${where} ${plot.key} and ${other.key} do not overlap`)
  }
})

test('the market map sizes plots by value, and names no industry on the land when its name stands outside', () => {
  const plain = (key: string, weight: number) => ({ key, name: key, weight, companies: [{ key: `${key}1`, name: 'One', weight: weight * 0.75 }, { key: `${key}2`, name: 'Two', weight: weight * 0.25 }] })
  const map = marketMap([plain('A', 60), plain('B', 40)], { width: 900, height: 590 }, true)
  for (const { name, plots } of map.territories) {
    assert.ok(name && Math.hypot(name.x - map.centre.x, name.y - map.centre.y) > map.radius)
    assert.ok(Math.abs(sizeOf(plots[0].points) / sizeOf(plots[1].points) - 3) < 0.2, 'three times the value, three times the area')
    for (const plot of plots) assert.deepEqual(plot.label?.industry, [])
  }
  assert.deepEqual(marketMap([], { width: 900, height: 590 }).territories, [])
})

test('companies too small for a plot go to Others with their change', () => {
  const change = (value: number) => ({ value, period: 'in 1 year', ...PRICE_ONLY }), small = (key: string, moved: number) => ({ key, name: key, weight: 0.05, change: change(moved) })
  const [{ others, plots }] = marketMap([{ key: 'A', name: 'A', weight: 100, companies: [{ key: 'BIG', name: 'Big', weight: 99.9 }, small('S1', 100), small('S2', 0)] }], { width: 900, height: 590 }).territories
  assert.deepEqual(plots.map((plot) => plot.key), ['BIG', 'Others'])
  assert.equal(others!.count, 2)
  assert.equal(others!.change!.value, 33.3)
})

test('the market map says what the page says elsewhere', () => {
  const members = new Map(marketFrame('portugal', 'EUR', LAST_DAY, '1Y').groups.flatMap((group) => group.members).map((member) => [member.key, member]))
  for (const industry of countryMap('portugal', own).industries) for (const company of industry.companies) {
    assert.equal(company.weight, members.get(company.key)!.weight)
    assert.equal(company.change?.value, members.get(company.key)!.change ?? undefined)
  }
  const oil = oilOverview('WTI').connections.find((item) => item.key === 'qag')!
  assert.equal(oil.change!.value, members.get('QAG')!.change)
})

test('the country ranks only companies of its own market, each with a card', () => {
  const { rows, companies } = countryRanking('portugal', 'EUR'), members = new Set(marketFrame('portugal', 'EUR', LAST_DAY, '1Y').groups.flatMap((group) => group.members.map((member) => member.key)))
  for (const [reading, list] of Object.entries(rows)) {
    assert.ok(list.length > 5, reading)
    for (const row of list) assert.ok(members.has(row.symbol) && companies[row.symbol], `${reading} ${row.symbol}`)
  }
  for (const slug of ['portugal', 'japan'] as const) for (const [reading, symbol] of Object.entries(countryRanking(slug, 'USD').first)) {
    // One of the rows shown, and never the top one (FV-96).
    const at = countryRanking(slug, 'USD').rows[reading as keyof typeof rows].findIndex((row) => row.symbol === symbol)
    assert.ok(at > 0 && at < RANKED_ROWS, `${slug} ${reading}`)
  }
})

test('a share price is the same amount in every currency', () => {
  const amount = (text: string) => Number(text.replace(/[^\d.]/g, ''))
  const yen = countryRanking('japan', 'JPY').companies, dollars = countryRanking('japan', 'USD').companies, rate = rateOf('JPY', 'USD')[LAST_DAY]
  for (const [symbol, company] of Object.entries(yen)) assert.ok(Math.abs(amount(company.price!) * rate - amount(dollars[symbol].price!)) < 0.02, `${symbol}: ${company.price} and ${dollars[symbol].price}`)
})
