import { expect, test, type Page, type TestInfo } from './fixtures/test'

test.use({ hasTouch: true })

async function overflow(page: Page) {
  const size = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }))
  expect(size.scroll).toBeLessThanOrEqual(size.width + 1)
}
async function capture(page: Page, info: TestInfo, name: string) {
  await page.screenshot({path:info.outputPath(`${name}.png`),fullPage:true})
}

test('reported amounts keep their proportions across layout and unit changes', async ({page}, info) => {
  await page.goto('/stocks/QAS/financials')
  const ratios = { costOfSales: .56, operatingCosts: .14, taxes: .06, netIncome: .24 }
  for (const width of [320, 390, 768, 1366, 1536, 1920]) {
    await page.setViewportSize({width, height:900})
    for (const unit of ['Amount', '% of sales']) {
      await page.getByRole('radiogroup', {name:'Show amounts or share of sales'}).getByRole('radio', {name:unit, exact:true}).click()
      const wide = page.locator('[data-flow-variant="wide"]')
      if (await wide.isVisible()) {
        for (const selected of ['netIncome', 'costOfSales']) {
          await wide.locator(`[data-flow-node="${selected}"]`).click()
          await expect(wide.locator(`[data-flow-node="${selected}"]`)).toHaveAttribute('aria-pressed', 'true')
          // Playwright's boundingBox includes the selected node's non-scaling
          // stroke. Compare SVG fill geometry, measured together in one frame,
          // so the 3px interaction outline cannot change a financial ratio.
          const measured = await wide.locator('svg').evaluate(svg => {
            const shapes = Array.from(svg.querySelectorAll<SVGRectElement>('[data-flow-shape]'))
            const heights = Object.fromEntries(shapes.map(shape => [shape.dataset.flowShape!, shape.getBBox().height]))
            return Object.fromEntries(Object.entries(heights).map(([id, height]) => [id, height / heights.sales]))
          })
          for (const [id, expected] of Object.entries(ratios)) {
            expect(measured[id], `${id}, ${width}px, ${unit}, selected ${selected}`).toBeCloseTo(expected, 5)
          }
        }
      } else {
        const narrow = page.locator('[data-flow-variant="narrow"]')
        for (const [id, expected] of Object.entries(ratios)) {
          const ratio = await narrow.locator(`[data-flow-amount="${id}"]`).evaluate(bar =>
            bar.getBoundingClientRect().width / bar.parentElement!.getBoundingClientRect().width)
          expect(ratio).toBeCloseTo(expected, 2)
        }
        await expect(narrow.locator('[data-flow-column="children"] [data-flow-amount]')).toHaveCount(0)
      }
      await overflow(page)
    }
    if ([390,1366,1920].includes(width)) await capture(page, info, `financials-proportions-${width}`)
  }
})

test('wide cost and tax ribbons stay separate from continuing result bands', async ({page}, info) => {
  await page.setViewportSize({width:1440, height:900})
  for (const [ticker, year] of [['QAS', '2025'], ['QAM', '2023'], ['QAM', '2024']]) {
    await page.goto(`/stocks/${ticker}/financials`)
    if (ticker === 'QAS') {
      // All ten reported years are available, so this surface uses a select.
      await page.getByRole('combobox', {name:'Fiscal year', exact:true}).selectOption(year)
    } else {
      await page.getByRole('radiogroup', {name:'Fiscal year'}).getByRole('radio', {name:year, exact:true}).click()
    }
    const wide = page.locator('[data-flow-variant="wide"]')
    await expect(wide).toBeVisible()
    const overlaps = await wide.locator('svg').evaluate(svg => {
      const bounds = (from: string, to: string, t: number) => {
        const path = svg.querySelector(`[data-flow-link="${from}-${to}"]`)
        if (!path) throw new Error(`Missing ribbon ${from}-${to}`)
        const n = path.getAttribute('d')!.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/g)!.map(Number)
        const ease = t * t * (3 - 2 * t)
        return [n[1] + (n[7] - n[1]) * ease, n[15] + (n[9] - n[15]) * ease]
      }
      return [
        ['sales', 'costOfSales', 'grossProfit'],
        ['grossProfit', 'operatingCosts', 'operatingIncome'],
        ['operatingIncome', 'taxes', 'netIncome'],
      ].map(([from, branch, continuation]) => ({
        label: `${from}: ${branch} / ${continuation}`,
        overlap: Math.max(...Array.from({length:65}, (_, step) =>
          bounds(from, branch, step / 64)[1] - bounds(from, continuation, step / 64)[0])),
      }))
    })
    for (const result of overlaps) expect(result.overlap, `${ticker} ${year}: ${result.label}`).toBeLessThanOrEqual(1e-6)
    await overflow(page)
    await capture(page, info, `financials-no-overlap-${ticker}-${year}`)
  }
})

test('reported costs and supplied percent/growth values work at desktop and mobile sizes', async ({page},info)=>{
  const errors:string[]=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.setViewportSize({width:1440,height:900})
  await page.goto('/stocks/QAS/financials')
  const wide=page.locator('[data-flow-variant="wide"]')
  await expect(wide).toBeVisible()
  await expect(wide.locator('[data-flow-node="costOfSales"]')).toContainText('$')
  await expect(wide.locator('[data-flow-node="taxes"]')).toContainText('Income tax')
  await expect(page.getByRole('heading',{name:'Biggest changes',exact:true})).toBeVisible()
  const units=page.getByRole('radiogroup',{name:'Show amounts or share of sales'})
  await units.getByRole('radio',{name:'% of sales',exact:true}).click()
  await expect(wide.locator('[data-flow-node="costOfSales"]')).toContainText('56%')
  await expect(wide.locator('[data-flow-node="netIncome"]')).toContainText('24%')
  await overflow(page)
  await capture(page,info,'financials-desktop')
  await page.setViewportSize({width:390,height:844})
  const narrow=page.locator('[data-flow-variant="narrow"]')
  await expect(narrow).toBeVisible()
  await expect(narrow.locator('[data-flow-node="operatingCosts"]')).toContainText('14%')
  await narrow.locator('[data-flow-node="operatingCosts"]').tap()
  await expect(page.locator('[data-flow-card="operatingCosts"]')).toBeVisible()
  await overflow(page)
  await capture(page,info,'financials-mobile')
  await page.emulateMedia({reducedMotion:'reduce'})
  await units.getByRole('radio',{name:'Amount',exact:true}).focus()
  await page.keyboard.press('Space')
  await expect(narrow.locator('[data-flow-node="operatingCosts"]')).toContainText('$')
  expect(errors).toEqual([])
})

test('annual growth and margin charts use supplied ratios; unavailable companies keep Being built',async({page},info)=>{
  await page.setViewportSize({width:1440,height:900})
  await page.goto('/stocks/QAS/fundamentals')
  // Growth has its own block under Revenue's chart (quarterly-view-spec.md, section 4).
  await expect(page.locator('#revenue [data-block="growth"]').getByRole('figure',{name:/^Revenue growth on the year before/})).toBeVisible()
  await expect(page.getByRole('figure',{name:'Annual operating margin'})).toBeVisible()
  await expect(page.locator('#cash-and-debt')).toContainText('$42B')
  await overflow(page)
  await capture(page,info,'fundamentals-desktop')
  await page.setViewportSize({width:390,height:844})
  await overflow(page)
  await capture(page,info,'fundamentals-mobile')
  await page.goto('/stocks/QAM/fundamentals')
  await expect(page.locator('#cash-and-debt')).toContainText('€')
  await page.goto('/stocks/QAM')
  await expect(page.locator('[data-fundamental-card="net-cash"]')).toContainText('€')
  await expect(page.locator('[data-fundamental-card="net-cash"]')).not.toContainText('$')
  await page.goto('/stocks/QAL/financials')
  await expect(page.locator('#sales-flow [data-being-built-badge]')).toHaveCount(2)
  await expect(page.locator('[data-sales-flow]')).toHaveCount(0)
  await overflow(page)
})

test('a multiple shows its value of now, or why it has none beside its past chart',async({page},info)=>{
  await page.setViewportSize({width:1440,height:900})
  await page.goto('/stocks/QAS/valuation')
  await expect(page.locator('[data-multiple="pfcf"]')).toContainText('30×')
  await expect(page.locator('[data-multiple="ev-ebitda"]')).toContainText('20×')
  await page.locator('[data-multiple="pfcf"]').click()
  await expect(page.locator('#multiples')).toContainText('30×')
  await overflow(page)
  await capture(page,info,'valuation-desktop')
  await page.setViewportSize({width:390,height:844})
  await overflow(page)
  await capture(page,info,'valuation-mobile')
  await page.goto('/stocks/QAM/valuation')
  const chapter=page.locator('#multiples')
  for (const [key,name,reason] of [['pfcf','P/FCF','Our source gives no figure now'],['ps','P/S','No figure from our source for a month']] as const) {
    const row=page.locator(`[data-multiple="${key}"]`)
    await expect(row).toContainText('Not available now')
    await expect(row).toContainText(reason)
    await expect(row).not.toContainText('×')
    await row.click()
    const lead=chapter.locator('[data-summary-unavailable]')
    await expect(lead).toContainText(`${name} today`)
    await expect(lead).toContainText(reason)
    // The past stays. Its last value stands with its own day where nothing covers it, whether it is the lowest or the highest.
    const chart=chapter.getByRole('figure',{name:/the last known value under it/})
    const last=chart.getByText(/^\d+(\.\d+)?× · [A-Z][a-z]{2} \d+, \d{4}$/).filter({visible:true}).last()
    for (const width of [320,390,1440]) {
      await page.setViewportSize({width,height:900})
      expect(await last.evaluate(said=>{
        const own=said.getBoundingClientRect()
        return [...said.closest('figure')!.querySelectorAll('svg, [data-chart-label]')].filter(part=>part!==said).flatMap(part=>{
          const {left,right,top,bottom,width}=part.getBoundingClientRect()
          return width>0&&left<own.right&&own.left<right&&top<own.bottom&&own.top<bottom?[part.textContent||part.tagName]:[]
        })
      }),`${name} at ${width}px`).toEqual([])
      await overflow(page)
      if (width!==320) await capture(page,info,`valuation-${key}-without-a-value-${width}`)
    }
  }
})

test('a fund that paid nothing in the last year says so, and a figure without a value says why',async({page},info)=>{
  await page.goto('/funds/QAFUND/income')
  const terms=page.locator('#distributions').filter({visible:true})
  await expect(terms.getByText('No dividend in the last year',{exact:true})).toHaveCount(2)
  await expect(terms).toContainText('Our source gives no figure now')
  for (const width of [320,390,1440]) {
    await page.setViewportSize({width,height:900})
    await overflow(page)
    if (width!==320) await capture(page,info,`fund-without-dividends-${width}`)
  }
})

test('a fund writes each figure by its unit, and no number is cut in two lines',async({page},info)=>{
  await page.goto('/funds/QAYIELD/income')
  const figures=page.locator('#distributions').filter({visible:true}).locator('dl > div')
  for (const width of [320,390,820,1440]) {
    await page.setViewportSize({width,height:900})
    await expect(figures).toHaveText(['Dividend Rate$1.04','Dividend Yield12.00%','Payout Ratio250.00%','Trailing Annual Dividend Rate$1.04'])
    const lines=await figures.locator('dd').evaluateAll(all=>all.map(one=>{const range=document.createRange();range.selectNodeContents(one);return new Set(Array.from(range.getClientRects(),line=>Math.round(line.top))).size}))
    expect(lines,`lines of each figure at ${width} px`).toEqual([1,1,1,1])
    await overflow(page)
    if (width!==320) await capture(page,info,`fund-with-dividends-${width}`)
  }
})


test('financial routes fit the viewport matrix and enlarged text', async ({page},info)=>{
  for (const route of ['financials','fundamentals','valuation']) {
    await page.goto(`/stocks/QAS/${route}`)
    for (const width of [320,390,480,768,820,1024,1366,1440,1536,1920]) {
      await page.setViewportSize({width,height:900})
      await overflow(page)
      if ([320,768,1366,1920].includes(width)) await capture(page,info,`${route}-${width}`)
    }
    await page.setViewportSize({width:1366,height:900})
    await page.evaluate(()=>{document.documentElement.style.fontSize='200%'})
    await overflow(page)
    await page.evaluate(()=>{document.documentElement.style.fontSize=''})
  }
})

test('items inside operating income and the interest received and paid are named, never summed', async ({page}, info) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.setViewportSize({width: 1440, height: 900})
  await page.goto('/stocks/QAM/financials')
  const wide = page.locator('[data-flow-variant="wide"]')
  await wide.locator('[data-flow-node="operatingIncome"]').click()
  const card = page.locator('[data-flow-card="operatingIncome"]').locator('xpath=ancestor::*[@data-chapter-card][1]')
  await expect(card).toContainText('$5.3B')
  const inside = card.locator('[data-operating-inside]')
  await expect(inside.locator('[data-detail-line]')).toHaveCount(2)
  await expect(inside.locator('[data-detail-line="shareBasedPayExpense"]')).toContainText('$400M')
  await expect(inside.locator('[data-detail-line="restructuringCharges"]')).toContainText('$120M')
  await expect(inside).toContainText('not added back or taken off')
  await wide.locator('[data-flow-node="taxes"]').click()
  await page.getByRole('button', {name: 'View interest and income tax'}).click()
  const interest = page.locator('[data-statement-detail="taxesParts"]')
  await expect(interest.locator('[data-detail-line="investmentInterestIncome"]')).toContainText('$90M')
  await expect(interest.locator('[data-detail-line="interestPaid"] [data-detail-value]')).toHaveText('$-60M')
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({width, height: 900})
    await overflow(page)
    await capture(page, info, `financials-components-${width}`)
  }
  await page.getByRole('radiogroup', {name: 'Fiscal year'}).getByRole('radio', {name: '2022', exact: true}).click()
  await wide.locator('[data-flow-node="operatingIncome"]').click()
  await expect(card).toContainText('Operating income for FY2022 is being added.')
  await expect(inside).toHaveCount(0)
  expect(errors).toEqual([])
})
