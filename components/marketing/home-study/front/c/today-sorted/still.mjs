/*
 * Draws the picture for a page without JavaScript (Still.tsx) with flow.ts itself:
 *   node components/marketing/home-study/front/c/today-sorted/still.mjs
 * writes public/front-c-sorted-*, one file for each colour, which the styles fill with those of the page. The boxes are
 * those of TodaySorted.module.css at 1440, 980 and 390.
 */
import { writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'

registerHooks({ resolve: (name, context, next) => next(/^\.\/[a-z]+$/.test(name) ? `${name}.ts` : name, context) })
const { flow } = await import('./flow.ts')
const { ANSWERS } = await import('./answers.ts')

const SHEETS = {
  wide: { width: 856, height: 836, down: false, line: 482, ends: [132, 736], rest: 230, band: [312, 724], first: -60, brim: [0, 0] },
  980: { width: 980, height: 760, down: true, line: 490, ends: [24, 956], rest: 110, band: [-29, 1009], first: 208, brim: [186, 80] },
  390: { width: 390, height: 550, down: true, line: 195, ends: [20, 370], rest: 96, band: [-12, 402], first: 216, brim: [190, 50] },
}
/** How far from the window the squares stand: the first one and the step to the next; how wide a letter of their names is, and how high a name. */
const PLACES = { wide: [98, 126, 7.6, 16], 980: [24, 25, 9, 20], 390: [18, 20, 7.4, 16] }
/** On a wide screen these two stand in the second column (Stream.tsx, columnsOf). */
const SECOND = ['Harrowdene', 'Brindlow']
/** Each colour alone in one of the three lights, so that the strength of a grain can be read from it; the paper is none. */
const INKS = { bg: '#000000', won: '#ff0000', lost: '#00ff00', accent: '#0000ff', text: '#ffffff' }
/** Which file a colour belongs to, and its strength; the quiet lines of those that are out go with the grey grains. */
const read = (colour) => {
  if (colour === INKS.accent) return ['line', 1]
  const [red, green, blue] = colour.match(/\d+/g).map(Number)
  return green ? ['lost', green / 255] : red ? ['won', red / 255] : ['line', blue / 255]
}

const out = new URL('../../../../../../public/', import.meta.url).pathname
for (const [name, sheet] of Object.entries(SHEETS)) {
  const marks = { won: new Map(), lost: new Map(), line: new Map() }
  const add = (colour, thick, shape) => {
    if (colour === INKS.bg) return
    const [kind, light] = read(colour)
    const key = `stroke-width="${thick}" opacity="${light.toFixed(2)}"`
    marks[kind].set(key, (marks[kind].get(key) ?? '') + shape)
  }
  const pen = {
    fillRect(x, y, wide) { add(this.fillStyle, wide, `M${x} ${y + wide / 2}h${wide}`) },
    beginPath() { this.path = '' },
    moveTo(x, y) { this.path += `M${x.toFixed(1)} ${y.toFixed(1)}` },
    lineTo(x, y) { this.path += `L${x.toFixed(1)} ${y.toFixed(1)}` },
    stroke() { add(this.strokeStyle, this.lineWidth, this.path) },
  }
  const made = flow()
  made.fit({ ...sheet, dots: 1 }, INKS)
  const answers = ANSWERS.at(-1)
  const inside = answers.filter(({ is }) => is).length
  const [first, step, letter, high] = PLACES[name]
  const runners = answers.map(({ name: of, read, is, seat }) => {
    const [place, wide] = [sheet.down ? (is ? inside - 1 - seat : seat) : SECOND.includes(of) ? 1 : 0, of.length * letter]
    return { read, is, time: 1, chosen: false, end: 1 - (first + step * place) / (sheet.down ? sheet.height : sheet.width), name: [is || !sheet.down ? -10 - wide : 10, -high / 2, wide, high] }
  })
  made.draw(pen, { open: 1, gone: 0.7, shown: 1, rests: 1, line: sheet.line, runners, lit: 0 })
  for (const [kind, of] of Object.entries(marks)) {
    const paths = [...of].map(([key, shape]) => `<path ${key} d="${shape}"/>`).join('')
    writeFileSync(`${out}front-c-sorted-${kind}-${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${sheet.width} ${sheet.height}" preserveAspectRatio="none" fill="none" stroke="#000">${paths}</svg>\n`)
  }
}
