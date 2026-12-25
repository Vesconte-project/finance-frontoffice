/*
 * Lays the picture for a page without JavaScript (Still.tsx) with the grains of flow.ts itself:
 *   node components/marketing/home-study/front/c/today-sorted/still.mjs
 * writes public/front-c-sorted-*, one file for each kind of grain and one for the border, which the styles fill with the page's
 * colours. The boxes are those of TodaySorted.module.css at 1440, 980 and 390.
 */
import { writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import sharp from 'sharp'

registerHooks({ resolve: (name, context, next) => next(/^\.\/[a-z]+$/.test(name) ? `${name}.ts` : name, context) })
const { border, lay, learned, shape } = await import('./flow.ts')

const SHEETS = {
  wide: { width: 856, height: 836, down: false, line: 484, ends: [132, 736], rest: 150, band: [312, 724], first: -60, brim: [0, 0], DOTS: 1.5 },
  980: { width: 980, height: 930, down: true, line: 490, ends: [24, 956], rest: 150, band: [-29, 1009], first: 240, brim: [194, 210], DOTS: 1.5 },
  390: { width: 390, height: 570, down: true, line: 195, ends: [20, 370], rest: 96, band: [-12, 402], first: 216, brim: [190, 110], DOTS: 2.4 },
}
const out = new URL('../../../../../../public/', import.meta.url).pathname
const all = learned()
for (const [name, { DOTS, ...sheet }] of Object.entries(SHEETS)) {
  const scaled = Object.fromEntries(Object.entries(sheet).map(([key, value]) => [key, Array.isArray(value) ? value.map((one) => one * DOTS) : typeof value === 'number' ? value * DOTS : value]))
  const size = { ...scaled, width: Math.round(scaled.width), height: Math.round(scaled.height), dots: DOTS }
  const form = shape(all, size, 1)
  const marks = new Uint32Array(size.width * size.height)
  lay(marks, all, size, form, 0.7, [0, Math.round(marks.length / 60000)], [1, 2], 1)
  // No grain lies at the border, so that it is not lost among those of its own colour.
  const points = border(all, size, form)
  for (const [at, [x, y]] of points.entries()) {
    const [fromX, fromY] = points[Math.max(0, at - 1)]
    for (let part = 0; part < 1; part += 0.05) {
      const [left, top] = [x + (fromX - x) * part, y + (fromY - y) * part].map((value) => Math.round(value - 2.25 * DOTS))
      for (let down = Math.max(0, top); down < Math.min(size.height, top + 4.5 * DOTS); down++) for (let across = left; across < left + 4.5 * DOTS; across++) if (across >= 0 && across < size.width) marks[down * size.width + across] = 0
    }
  }
  const path = points.map((point) => point.map((value) => (value / DOTS).toFixed(1)).join(' ')).join('L')
  for (const [kind, of] of [['won', 1], ['lost', 2]]) {
    const pixels = new Uint32Array(marks.length)
    for (let at = 0; at < marks.length; at++) if (marks[at] === of) pixels[at] = 0xff000000
    await sharp(Buffer.from(pixels.buffer), { raw: { width: size.width, height: size.height, channels: 4 } }).png({ palette: true, colours: 2, compressionLevel: 9, effort: 10 }).toFile(`${out}front-c-sorted-${kind}-${name}.png`)
  }
  writeFileSync(`${out}front-c-sorted-line-${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${sheet.width} ${sheet.height}" preserveAspectRatio="none"><path fill="none" stroke="#000" stroke-width="2" d="M${path}"/></svg>\n`)
}
