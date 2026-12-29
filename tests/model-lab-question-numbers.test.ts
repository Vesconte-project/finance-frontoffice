import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { lineThrough, scaleFor, scaleWords, spokenOf } from '../components/model-lab/question/drawings/places'
import { placeOnStrip } from '../components/model-lab/question/numbers/strip'
import { otherTechnical, technicalLines } from '../components/model-lab/question/parts/technical-lines'
import { example } from '../lib/model-lab/fixtures/question-source'
import { TECHNICAL, readAnswer, readDrawing } from '../lib/model-lab/question/read'
import type { Answer } from '../lib/model-lab/question/types'
import { TECHNICAL_WORDS, fiveNumbers } from '../lib/model-lab/question/words'

/* The parts that draw the numbers of an answer: the strip of the range, the technical numbers and the places of a drawing. */

const FOLDER = join(process.cwd(), 'lib', 'model-lab', 'fixtures', 'question')
const answers = readdirSync(FOLDER).filter((name) => /^answer\..*\.json$/.test(name) && name !== 'answer.deleted.json').map((name) => name.slice(0, -5))
const answer = (name: string) => readAnswer(example(name), name)
const drawing = (name: string) => readDrawing(example(name), name)
const withTechnical = (name: string) => { const a = answer(name); return a.technical ? (a as Answer & { technical: NonNullable<Answer['technical']> }) : null }

test('the strip has zero in its middle, holds both ends, and has the result between them', () => {
  let strips = 0
  for (const name of answers) {
    const a = answer(name)
    for (const statement of a.trust?.statements ?? []) for (const { strip } of fiveNumbers(statement, a).numbers) {
      if (!strip) continue
      strips += 1
      const [low, at, high] = [strip.low, strip.at, strip.high].map((value) => placeOnStrip(value, strip.end))
      assert.ok(low > 0 && low < at && at < high && high < 100, `${name}: ${low}, ${at}, ${high}`)
      assert.equal(placeOnStrip(0, strip.end), 50)
    }
  }
  assert.ok(strips >= 6)
  assert.equal(placeOnStrip(3, 1), 100)
})

test('every technical number that is served is drawn once, and nothing that is not served', () => {
  let seen = 0
  for (const name of answers) {
    const a = withTechnical(name)
    if (!a) continue
    seen += 1
    const lines = technicalLines(a).flatMap((group) => group.lines), keys = lines.flatMap((line) => line.keys)
    // `within` has a line for each of its distances.
    assert.deepEqual([...new Set(keys)].sort(), Object.keys(a.technical).sort(), name)
    assert.equal(keys.filter((key) => key !== 'within').length, new Set(keys.filter((key) => key !== 'within')).size, name)
    for (const line of lines) {
      assert.ok(line.name && line.says && line.values.length, `${name} ${line.keys[0]}`)
      const none = line.keys.every((key) => a.technical[key] === null)
      if (none) assert.ok(line.values.every((value) => typeof value !== 'string'), `${name} ${line.keys[0]}: a missing number is a mark`)
      for (const value of line.values) if (typeof value === 'string') assert.doesNotMatch(value, /null|undefined|NaN/)
    }
  }
  assert.ok(seen >= 8)
})

test('the names of other kinds of answer complete the list', () => {
  for (const type of ['link', 'after', 'number', 'yes_no'] as const) {
    const own = Object.keys(TECHNICAL).filter((key) => TECHNICAL_WORDS[key as keyof typeof TECHNICAL].of.includes(type))
    assert.deepEqual([...own, ...otherTechnical(type)].sort(), Object.keys(TECHNICAL).sort())
  }
})

test('the lines of the approved picture', () => {
  const lines = technicalLines(withTechnical('answer.number')!).flatMap((group) => group.lines)
  const of = (name: string) => lines.find((line) => line.name === name)?.values
  assert.deepEqual([of('MAE'), of('RMSE'), of('Out-of-sample R²'), of('Mean error')], [['0.390'], ['0.498'], ['−0.16'], ['+0.019']])
  assert.deepEqual([of('Mincer-Zarnowitz'), of('95% interval'), of('Ridge regression')], [['start −0.04', 'slope −0.32'], ['−0.063 to +0.013'], ['alpha 1']])
  assert.deepEqual([of('Hit rate'), of('Within 0.5 points'), of('Largest miss'), of('Overlap'), of('Training window')], [['162 of 332'], ['231 of 332'], ['1.982', 'Jul 2022'], ['3 months'], ['10 years +']])
  const counting = technicalLines(withTechnical('answer.link.counting-tries')!).find(({ group }) => group === 'luck')!.lines
  assert.ok(counting.every(({ values }) => typeof values[0] === 'object' && values[0].missing === 'Counting'))
})

test('what it said stands at the day it is of, and never inside the months kept apart', () => {
  const number = drawing('drawing.number'), kept = drawing('drawing.number.months-kept-apart')
  assert.ok(number.kind === 'forecast' && kept.kind === 'forecast' && kept.apart_from)
  const of = spokenOf(number, 'month')
  assert.equal(of('2022-11-30'), number.now!.until)
  assert.equal(of('1995-01-31'), number.level!.day[3])
  const ofKept = spokenOf(kept, 'month')
  assert.ok(kept.said.on.every((on) => ofKept(on) < kept.apart_from!))
})

test('the scale holds every value on round steps, and only its highest line has the unit', () => {
  assert.deepEqual(scaleFor([0.55, 4.1], 6), [0, 1, 2, 3, 4, 5])
  assert.deepEqual(scaleFor([-6.97, 6.46], 6), [-7.5, -5, -2.5, 0, 2.5, 5, 7.5])
  assert.deepEqual(scaleFor([1810, 1990], 6), [1800, 1850, 1900, 1950, 2000])
  assert.deepEqual(scaleWords([0, 1, 2], 'percent').map((tick) => tick.word), ['0', '1', '2%'])
  for (const one of [[3, 3], [0, 0], [-2, -1]]) assert.ok(scaleFor(one, 6)[0] <= one[0] && scaleFor(one, 6).at(-1)! >= one[1])
})

test('the line through the dots is the size that the answer says', () => {
  const pairs = drawing('drawing.link'), shown = answer('answer.link').shown
  assert.ok(pairs.kind === 'pairs' && shown && 'size' in shown && shown.size)
  assert.ok(Math.abs(lineThrough(pairs.a, pairs.b)!.slope * shown.size.when - shown.size.moves) < 0.001)
  assert.equal(lineThrough([1, 1], [2, 3]), null)
})
