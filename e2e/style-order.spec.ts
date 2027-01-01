import { expect, test } from '@playwright/test'
import { streamed } from './fixtures/streaming'

/**
 * The bundler decides which style file of a page comes last, and it changes its mind when a file moves. So two files may not
 * give one element two values of a property with equal weight: the look would change with no change to any style.
 *
 * It reads what a page has when it opens, and every width, hover and focus of it, since a rule is read without its condition.
 * Of what opens with a press it reads only the two below, and a pair that no page here puts on one element is not found.
 */
const PAGES = [
  '/', '/faq', '/pricing', '/companies', '/calendar', '/markets/network', '/picks/weekly', '/picks/long-term', '/alerts', '/lab', '/lab/new', '/qa/account/house', '/qa/watchlist?list=many',
  '/stocks/QAS', '/stocks/QAS/fundamentals', '/stocks/QAS/events', '/stocks/QAS/relationships', '/stocks/QAFLC', '/stocks/QAFLC/holdings', '/indices/qa-followed', '/crypto/qa-bit',
  '/currencies/qa-mark', '/commodities/qa-gas?grade=front_europe', '/countries', '/countries/qa-north', '/countries/qa-north/companies', '/countries/united-states/property',
  '/yields/qa-land', '/credit/qa-bonds', '/central-banks/qa-reserve', '/economy/qa-prices', '/qa/instruments/charts-b',
]

for (const path of PAGES) {
  test(`no style of ${path} depends on which file comes last`, async ({ page }) => {
    await page.goto(path)
    await streamed(page)
    await page.waitForLoadState('networkidle')
    expect(await page.evaluate(ties)).toEqual([])
  })
}

for (const [what, path, open] of [
  ['the menu of a company on a phone', '/stocks/QAS', 'button[aria-label="Menu"]'],
  ['the choices of a chart on a phone', '/commodities/qa-gas?grade=front_europe', 'main [aria-haspopup="dialog"], header [aria-haspopup="dialog"]'],
] as const) {
  test(`no style of ${what} depends on which file comes last`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(path)
    await streamed(page)
    await page.waitForLoadState('networkidle')
    await page.locator(open).filter({ visible: true }).first().click()
    await expect(page.locator('dialog[open]')).toBeVisible()
    expect(await page.evaluate(ties)).toEqual([])
  })
}

test('two files that give one element two values with equal weight are found, and a heavier rule is not', async ({ page }) => {
  await page.setContent(`<style>.aaaaaa_a { color: red; border-top: 1px solid var(--x) } @media print { .aaaaaa_a:hover { width: 1px } }</style>
    <style>.bbbbbb_b { color: blue } :where(.bbbbbb_b) { border-top: 0 } button:where(.bbbbbb_b):hover { width: 2px }</style><button class="aaaaaa_a bbbbbb_b"></button>`)
  expect(await page.evaluate(ties)).toEqual(['color: .aaaaaa_a = .bbbbbb_b'])
  await page.setContent('<style>.aaaaaa_a:hover { border-top: 1px solid var(--x) }</style><style>.bbbbbb_b:focus-visible { border-top: 0 }</style><p class="aaaaaa_a bbbbbb_b"></p>')
  expect(await page.evaluate(ties)).toEqual(['border-top-width, border-top-style, border-top-color: .aaaaaa_a:hover = .bbbbbb_b:focus-visible'])
})

/** Runs in the page: each pair of rules from two files that meet on an element, weigh the same and set one property to two values. */
function ties(): string[] {
  type Rule = { style: CSSStyleDeclaration; set: Set<string>; owner: string; selector: string; layer: string; weight: string; part: string; text: string }
  const list = (text: string) => {
    const parts: string[] = []
    let depth = 0, part = ''
    for (const letter of text) {
      if ('(['.includes(letter)) depth += 1
      if (')]'.includes(letter)) depth -= 1
      if (letter === ',' && !depth) { parts.push(part.trim()); part = '' } else part += letter
    }
    return [...parts, part.trim()]
  }
  // Ids, then classes, attributes and states, then names of elements.
  const weigh = (selector: string): number[] => {
    const sum = [0, 0, 0], add = (at: number) => () => { sum[at] += 1; return '' }
    let text = selector.replace(/::[\w-]+(\([^)]*\))?/g, add(2))
    for (let found = /:(where|is|not|has)\(/.exec(text); found; found = /:(where|is|not|has)\(/.exec(text)) {
      let end = found.index + found[0].length
      const start = end
      for (let depth = 1; depth; end += 1) depth += text[end] === '(' ? 1 : text[end] === ')' ? -1 : 0
      if (found[1] !== 'where') list(text.slice(start, end - 1)).map(weigh).sort((a, b) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2])[0].forEach((value, at) => { sum[at] += value })
      text = text.slice(0, found.index) + text.slice(end)
    }
    text = text.replace(/\[[^\]]*\]/g, add(1)).replace(/:[\w-]+(\([^)]*\))?/g, add(1)).replace(/\.(\\.|[\w-])+/g, add(1)).replace(/#[\w-]+/g, add(0))
    sum[2] += (text.match(/[a-z][\w-]*/gi) ?? []).length
    return sum
  }
  const met = new Map<Element, Rule[]>()
  const read = (rules: CSSRuleList, layer: string) => {
    for (const rule of rules) {
      if (rule instanceof CSSStyleRule && rule.style.length && !rule.selectorText.includes('&')) for (const selector of list(rule.selectorText)) {
        const part = /::[\w-]+/.exec(selector)?.[0] ?? ''
        // Whoever can be hovered, pressed or given the focus is read as if it were.
        let bare = selector.replace(/::[\w-]+(\([^)]*\))?/g, '').replace(/:(hover|focus-visible|focus-within|focus|active|visited|disabled|enabled|checked|open|popover-open)(?![\w-])/g, '').replace(/:(is|not|where|has)\(\s*\)/g, '').trim()
        if (!bare || /[>+~]$/.test(bare)) bare += '*'
        let elements: NodeListOf<Element>
        try { elements = document.querySelectorAll(bare) } catch { continue }
        // The names of a module begin with the mark of its file.
        const owner = /\.(_?[\w-]{6})_(?=[a-z])/i.exec(selector)?.[1] ?? 'globals.css'
        const one = { style: rule.style, set: new Set(rule.style), owner, selector, layer, weight: weigh(selector).join(), part, text: rule.style.cssText }
        for (const element of elements) met.set(element, [...(met.get(element) ?? []), one])
      }
      if ('cssRules' in rule && !(rule instanceof CSSStyleRule) && !(rule instanceof CSSKeyframesRule)) read(rule.cssRules as CSSRuleList, rule instanceof CSSLayerBlockRule ? `${layer}.${rule.name}` : layer)
    }
  }
  for (const sheet of document.styleSheets) try { read(sheet.cssRules, '') } catch { /* A sheet of another address. */ }
  // A property of a shorthand that holds a variable has no value of its own to read, so the whole shorthand is read.
  const value = (rule: Rule, name: string) => rule.style.getPropertyValue(name) || ([...rule.text.matchAll(/(?:^|; )([\w-]+): ([^;]*)/g)].findLast(([, whole]) => name.startsWith(whole))?.[2] ?? rule.text)
  const found = new Set<string>()
  for (const rules of met.values()) rules.forEach((one, at) => {
    for (const other of rules.slice(at + 1)) {
      if (one.owner === other.owner || one.weight !== other.weight || one.layer !== other.layer || one.part !== other.part) continue
      const names = [...one.set].filter((name) => other.set.has(name) && one.style.getPropertyPriority(name) === other.style.getPropertyPriority(name) && value(one, name) !== value(other, name))
      if (names.length) found.add(`${names.join(', ')}: ${one.selector} = ${other.selector}`)
    }
  })
  return [...found]
}
