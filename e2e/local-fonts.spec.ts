import { expect, test } from '@playwright/test'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`${colorScheme}: the four Plex faces load without Google Fonts requests`, async ({ page }, info) => {
    const googleRequests: string[] = []
    page.on('request', request => {
      if (/^https:\/\/fonts\.(?:googleapis|gstatic)\.com\//.test(request.url())) googleRequests.push(request.url())
    })
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/stocks/QAS/financials')
    const faces = await page.evaluate(async () => {
      const css = getComputedStyle(document.documentElement)
      const result = []
      for (const variable of ['--font-plex-sans', '--font-plex-mono']) {
        const family = css.getPropertyValue(variable).split(',')[0].trim()
        for (const weight of ['400', '500']) {
          const loaded = await document.fonts.load(`${weight} 16px ${family}`, 'Vesconte € ações 0123456789')
          result.push({ variable, weight, family, count: loaded.length, ready: loaded.every(face => face.status === 'loaded' && face.weight === weight) })
        }
      }
      await document.fonts.ready
      return result
    })
    expect(faces).toHaveLength(4)
    for (const face of faces) {
      expect(face.family).not.toBe('')
      expect(face.count, `${face.variable} ${face.weight}: real font face rather than fallback`).toBeGreaterThan(0)
      expect(face.ready).toBe(true)
    }
    expect(googleRequests).toEqual([])
    await page.screenshot({ path: info.outputPath(`local-plex-${colorScheme}.png`), fullPage: true })
  })
}

/** The font files a page asks for, by IBM's name: `IBMPlexSans_Regular_Latin1`, `IBMPlexSans_Medium_Pi`, or `IBMPlexMono_Regular` for a complete one. */
const nameOf = (url: string) => /(IBMPlex(?:Sans|Mono)_(?:Regular|Medium)(?:_Latin1|_Pi)?)[^/]*\.woff2/.exec(url)?.[1]

test('a page is sent the Latin files at once, and no complete one', async ({ page, request }) => {
  for (const path of ['/countries/qa-north', '/central-banks/qa-reserve', '/faq']) {
    const fetched = new Set<string>()
    page.on('request', (one) => { const name = nameOf(one.url()); if (name) fetched.add(name) })
    const answer = await page.goto(path, { waitUntil: 'load' }), sent = [...(answer!.headers().link ?? '').matchAll(/<([^>]+\.woff2)>; rel=preload/g)].map(([, url]) => url)
    expect(sent.map(nameOf).sort(), path).toEqual(['IBMPlexMono_Medium_Latin1', 'IBMPlexMono_Regular_Latin1', 'IBMPlexSans_Medium_Latin1', 'IBMPlexSans_Regular_Latin1'])
    const sizes = await Promise.all(sent.map(async (url) => (await (await request.get(url)).body()).length))
    expect(sizes.reduce((sum, size) => sum + size, 0), `${path}: bytes before the first paint`).toBeLessThan(90_000)
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    expect([...fetched].filter((name) => !/_(Latin1|Pi)$/.test(name)), `${path}: complete files`).toEqual([])
    page.removeAllListeners('request')
  }
})

test('a character that the Latin file does not have comes in the same typeface, from the smallest file that has it', async ({ page }) => {
  await page.goto('/faq')
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  const fetchedFor = async (text: string) => {
    const before = new Set(await asked())
    await page.evaluate((words) => { const line = document.createElement('p'); line.textContent = words; document.querySelector('main')!.prepend(line) }, text)
    await expect.poll(async () => (await asked()).filter((name) => !before.has(name)).length, text).toBeGreaterThan(0)
    return (await asked()).filter((name) => !before.has(name))
  }
  const asked = async () => (await page.evaluate(() => performance.getEntriesByType('resource').map(({ name }) => name))).flatMap((url) => nameOf(url) ?? [])
  expect(await fetchedFor('Open it →')).toEqual(['IBMPlexSans_Regular_Pi'])
  expect(await fetchedFor('Łódź, ₩1,000')).toEqual(['IBMPlexSans_Regular'])
})

test('a character that is in no Plex file has none fetched for it', async ({ page }) => {
  await page.goto('/faq')
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  const asked: string[] = []
  page.on('request', (one) => { if (one.url().includes('.woff2')) asked.push(one.url()) })
  await page.evaluate(() => {
    for (const family of ['--font-plex-sans', '--font-plex-mono']) {
      const line = document.createElement('p')
      Object.assign(line.style, { fontFamily: `var(${family})`, fontWeight: '400' })
      line.textContent = '⌘K ● ○ ▸ ◐ ✕ ✗ ⋮'
      document.querySelector('main')!.prepend(line)
    }
  })
  // One that a file does have, in the same typefaces and after the others: once it has come, theirs would have been asked for.
  await page.evaluate(() => { const line = document.createElement('p'); line.style.fontFamily = 'var(--font-plex-mono)'; line.textContent = '→'; document.querySelector('main')!.prepend(line) })
  await expect.poll(() => asked.length).toBeGreaterThan(0)
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  expect(asked.map(nameOf)).toEqual(['IBMPlexMono_Regular_Pi'])
})
