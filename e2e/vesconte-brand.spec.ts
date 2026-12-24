import { readFileSync } from 'node:fs'
import { expect, test, type Locator } from '@playwright/test'

async function expectMark(link: Locator, format: 'logo' | 'simbolo', theme: 'light' | 'dark') {
  await expect(link).toHaveAccessibleName(/^Vesconte( home)?$/)
  await expect(link).toHaveAttribute('href', '/')
  const mark = link.locator('[data-vesconte-mark]')
  await expect(mark).toBeVisible()
  await expect(mark).toHaveCSS('background-image', new RegExp(`vesconte-${format}-${theme}\\.svg`))
  await mark.evaluate(async (element) => {
    const image = new Image()
    image.src = getComputedStyle(element).backgroundImage.split('"')[1]
    await image.decode()
  })
}

test('the header keeps the name when it fits and follows a manual theme change', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto('/faq')
  await page.evaluate(() => document.fonts.ready)
  const brand = page.locator('.site-header__brand')
  const footer = page.locator('.site-footer').getByRole('link', { name: 'Vesconte' })
  await expectMark(footer, 'logo', 'dark')
  await expectMark(brand, 'logo', 'dark')

  await page.evaluate(() => { document.documentElement.dataset.theme = 'light' })
  await expectMark(footer, 'logo', 'light')
  for (const width of [1440, 820, 768, 480, 390, 320, 280]) {
    await page.setViewportSize({ width, height: 844 })
    await expectMark(brand, width >= 480 ? 'logo' : 'simbolo', 'light')
    const bounds = await brand.evaluate((link) => {
      const next = document.querySelector<HTMLElement>('[data-header-search]')!
      const cluster = document.querySelector<HTMLElement>('.site-header__cluster')!
      const left = (next.offsetWidth ? next : cluster).getBoundingClientRect().left
      return { gap: left - link.getBoundingClientRect().right, edge: innerWidth - cluster.getBoundingClientRect().right }
    })
    expect(bounds.gap).toBeGreaterThanOrEqual(0)
    expect(bounds.edge).toBeGreaterThanOrEqual(0)
  }
})

test('the phone homepage gives the idle search space to the name', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  const brand = page.locator('.site-header__brand')
  await expectMark(brand, 'logo', 'light')
  await expect(page.locator('html')).toHaveClass(/hero-reveal-ready/)
  await page.mouse.wheel(0, 500)
  await expect(page.locator('html')).toHaveClass(/chrome-scrolled/)
  await expectMark(brand, 'simbolo', 'light')
  await expect(page.getByRole('button', { name: 'Search by name or code' })).toHaveCSS('opacity', '1')
})

test('account pages show the name and the mobile company bar uses the symbol as its graph node', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/sign-in')
  await expectMark(page.locator('.auth-page__brand'), 'logo', 'dark')
  await page.goto('/stocks/QAS')
  const brand = page.locator('[data-ticker-chrome="ready"] [data-ticker-brand]')
  for (const width of [320, 390, 472, 640, 767]) {
    await page.setViewportSize({ width, height: width < 472 ? 844 : 360 })
    await expectMark(brand, 'simbolo', 'dark')
    const anchor = page.locator('[data-ticker-chrome="ready"] [data-selected-ticker-anchor]')
    await expect(anchor).toHaveCSS('border-top-width', '0px')
    await expect(anchor.locator('[data-vesconte-mark]')).toBeVisible()
    const node = await anchor.boundingBox()
    expect(await brand.locator('[data-vesconte-mark]').boundingBox()).toEqual(node)
    expect(node!.width).toBeLessThan(30)
    const target = await brand.boundingBox()
    expect(target!.y).toBeGreaterThanOrEqual(0)
    expect(Math.min(target!.width, target!.height)).toBeGreaterThanOrEqual(40)
    await expect(page.locator('[data-ticker-price]')).toBeInViewport()
    await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeInViewport()
  }

  await brand.click()
  await expect(page).toHaveURL('/')
})

test('the mobile network follows the theme and keeps the home link hidden during arrival', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 640, height: 360 })
  await page.goto('/stocks/QAS')
  const band = page.locator('[data-ticker-chrome="ready"]')
  const link = band.getByRole('link', { name: 'Vesconte home' })
  await expect(link).toBeVisible()
  const paper = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  const name = band.locator('[data-ticker-name]')
  const quote = band.locator('[data-ticker-price]').locator('..')
  await expect(name).toHaveCSS('background-color', await paper())
  await expect(quote).toHaveCSS('background-color', await paper())

  const network = page.locator('[data-ticker-universe]')
  const pixels = () => network.evaluate((node: HTMLCanvasElement) => node.toDataURL())
  // At rest every mobile network pixel is blue or slate. The active tab
  // still uses gold in the dark theme (FV-87).
  await expect(band.locator('[data-ticker-navigation] [data-ready="true"]')).toHaveCSS('background-color', 'rgb(201, 154, 72)')
  const links = await network.evaluate((node: HTMLCanvasElement) => {
    const { data } = node.getContext('2d')!.getImageData(0, 0, node.width, node.height)
    let blue = false
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 32) continue
      const difference = data[i + 2] - data[i]
      if (difference < -50) return 'gold'
      if (difference > 80) blue = true
    }
    return blue ? 'blue' : 'missing'
  })
  expect(links).toBe('blue')
  const dark = await pixels()
  await page.evaluate(() => { document.documentElement.dataset.theme = 'light' })
  await expectMark(link, 'simbolo', 'light')
  await expect(name).toHaveCSS('background-color', await paper())
  await expect.poll(async () => (await pixels()) !== dark).toBe(true)

  await page.evaluate(() => { document.documentElement.dataset.universeOrb = '' })
  await expect(band.locator('[data-ticker-brand]')).toBeHidden()
  await page.evaluate(() => { delete document.documentElement.dataset.universeOrb })
  await expect(link).toBeVisible()
})

test('without motion the mobile network is drawn again when the band changes size', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  // This company's band arrives after the network is drawn around the loading one.
  await page.goto('/stocks/QAWAIT', { waitUntil: 'commit' })
  await expect(page.locator('[data-ticker-chrome="loading"]')).toBeVisible()
  await expect(page.locator('[data-ticker-chrome="ready"]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const network = page.locator('[data-ticker-universe]')
  const pixels = () => network.evaluate((node: HTMLCanvasElement) => node.toDataURL())
  const pastTheBand = () => network.evaluate((node) => Math.abs(
    node.getBoundingClientRect().bottom - document.querySelector('[data-ticker-chrome="ready"]')!.getBoundingClientRect().bottom))
  await expect.poll(pastTheBand).toBeLessThan(1)
  // A name long enough for a second line moves the ring.
  await page.locator('[data-ticker-chrome="ready"] [data-ticker-name]').evaluate((name) => {
    name.textContent = 'Qa Late Summary and Northern Semiconductor Manufacturing'
  })
  await expect.poll(pastTheBand).toBeLessThan(1)
  const drawn = await pixels()
  // A resize always draws it from where the ring is.
  await page.evaluate(() => window.dispatchEvent(new Event('resize')))
  expect(await pixels()).toBe(drawn)
})

test('dark artwork has no pale fringe above the blue arc', async ({ page }) => {
  await page.goto('/faq')
  for (const format of ['logo', 'simbolo']) {
    const samples = await page.evaluate(async (variant) => {
      const image = new Image()
      image.src = `/vesconte/vesconte-${variant}-dark.svg`
      await image.decode()
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d')!
      return [30, 140].map((size) => {
        canvas.width = variant === 'logo' ? Math.round(size * 2477 / 528) : size
        canvas.height = size
        context.fillStyle = '#0F1620'
        context.fillRect(0, 0, canvas.width, size)
        context.drawImage(image, 0, 0, canvas.width, size)
        // The middle of the top arc contains only blue and the page background.
        const pixels = context.getImageData(Math.floor(size * 0.45), 0, Math.ceil(size * 0.1), Math.ceil(size * 0.1))
        return Math.max(...pixels.data.filter((_, i) => i % 4 === 1))
      })
    }, format)
    // The highest green channel in either colour is 0x43 from #1B437B.
    expect(samples).toEqual([0x43, 0x43])
  }
})

// Straight-alpha RGBA frames of a 32-bit BMP icon, top row first.
function icoFrames(file: string) {
  const ico = readFileSync(file)
  return Array.from({ length: ico.readUInt16LE(4) }, (_, i) => {
    const entry = 6 + i * 16
    const size = ico[entry]
    const bitmap = ico.readUInt32LE(entry + 12)
    expect([ico.readUInt32LE(bitmap), ico.readUInt16LE(bitmap + 14)]).toEqual([40, 32])
    const pixels: number[] = []
    for (let y = size - 1; y >= 0; y -= 1) {
      for (let x = 0; x < size; x += 1) {
        const at = bitmap + 40 + (y * size + x) * 4
        pixels.push(ico[at + 2], ico[at + 1], ico[at], ico[at + 3])
      }
    }
    return { size, pixels }
  })
}

// How far the rim strays from plain brand blue once painted on a tab, in
// colour levels. Only the arc without cutouts counts (10 to 205 degrees,
// clockwise from the right).
function rimExcess({ size, pixels }: { size: number; pixels: number[] }, tab: number[]) {
  const blue = [0x1b, 0x43, 0x7b]
  let excess = 0
  for (let i = 0; i < pixels.length; i += 4) {
    const x = ((i / 4) % size) + 0.5 - size / 2
    const y = Math.floor(i / 4 / size) + 0.5 - size / 2
    const angle = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360
    if (angle < 10 || angle > 205 || Math.hypot(x, y) < size / 2 - 2) continue
    const alpha = pixels[i + 3] / 255
    blue.forEach((channel, c) => {
      const painted = pixels[i + c] * alpha + tab[c] * (1 - alpha)
      const expected = channel * alpha + tab[c] * (1 - alpha)
      excess = Math.max(excess, Math.abs(painted - expected))
    })
  }
  return excess
}

test('the tab icon has no pale rim on dark or light tabs', async ({ page }) => {
  await page.goto('/faq')
  const href = await page.locator('link[rel="icon"][type="image/svg+xml"]').getAttribute('href')
  const vector = await page.evaluate(async (src) => {
    const image = new Image()
    image.src = src
    await image.decode()
    return [16, 32, 48].map((size) => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      const context = canvas.getContext('2d')!
      context.drawImage(image, 0, 0, size, size)
      return { size, pixels: Array.from(context.getImageData(0, 0, size, size).data) }
    })
  }, href!)
  const bitmap = icoFrames('app/favicon.ico')
  expect(bitmap.map(({ size }) => size)).toEqual([16, 32, 48])

  for (const [source, frames] of Object.entries({ svg: vector, ico: bitmap })) {
    for (const frame of frames) {
      for (const tab of [[0x0f, 0x16, 0x20], [0xff, 0xff, 0xff]]) {
        expect(rimExcess(frame, tab), `${source} ${frame.size}px on ${tab}`).toBeLessThanOrEqual(2)
      }
      // The V is still cut out in white.
      expect(frame.pixels.some((value, i) => i % 4 === 0 && value > 0xf0 && frame.pixels[i + 3] === 255)).toBe(true)
    }
  }
})
