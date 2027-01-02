import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { example } from '../lib/model-lab/fixtures/question-source'
import { drawn, inHundred, scaleEnd, sentenceText, timesInHundred, written } from '../lib/model-lab/question/numbers'
import { finalBlocks, finalLine, luckComing } from '../lib/model-lab/question/final-words'
import * as read from '../lib/model-lab/question/read'
import * as words from '../lib/model-lab/question/words'
import type { Stop, TechnicalKey } from '../lib/model-lab/question/types'

const answer = (name: string) => read.readAnswer(example(name), name)
/** Every fixed text of the words file, without the codes that name units and groups. */
const TEXTS: string[] = (() => {
  const { TECHNICAL_WORDS, ...others } = words
  return [...Object.values(others).flatMap((v) => (typeof v === 'function' ? [] : all(v))), ...Object.values(TECHNICAL_WORDS).flatMap(({ name, says }) => [name, says])]
})()
function all(value: unknown): string[] {
  return typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(all) : []
}

test('one function rounds, once: 0.36497 is 0.36', () => {
  assert.equal(drawn(0.36497, 'points'), '0.36')
  assert.equal(drawn(0.365, 'points'), '0.37')
  assert.equal(drawn(1.005, 'points'), '1.01')
  assert.equal(drawn(-0.004, 'link', { signed: true }), '0.00')
  assert.equal(drawn(-0.083774, 'link', { signed: true }), '−0.08')
  assert.equal(drawn(0.0000001, 'link'), '0.00')
  assert.equal(drawn(15226, 'count'), '15,226')
  assert.deepEqual([written(3.3144, 'percent'), written(0.3902, 'points'), written(1.06, 'USD'), written(-2, 'USD'), written(5, 'working days')], ['3.31%', '0.39 points', '$1.06', '−$2.00', '5 working days'])
  assert.deepEqual([inHundred(0.9864), timesInHundred(0.9864), inHundred(0), inHundred(1.2), timesInHundred(1.2), inHundred(90.62)], ['under 1', 'time in 100', '0', '1', 'time in 100', '91'])
  assert.deepEqual([scaleEnd(-0.098, 0.14, 'link'), scaleEnd(-0.0632, 0.01269, 'points'), scaleEnd(-4.7, 18.08, 'points of chance')], [0.3, 0.1, 20])
})

test('no sentence of the price promises a duration', () => {
  const price = { amount: 0.9, unit: { one: 'coin', many: 'coins' } }
  assert.equal(words.priceText(price), '0.9 coins')
  const root = join(process.cwd(), 'components', 'model-lab', 'question')
  for (const file of (readdirSync(root, { recursive: true }) as string[]).filter((f) => f.endsWith('.tsx')))
    for (const line of readFileSync(join(root, file), 'utf8').split('\n')) if (/provisional|priceText\(/.test(line)) assert.doesNotMatch(line, /timeText|at_most_seconds|minute/, file)
})

test('no file of a question rounds a number by itself', () => {
  const root = join(process.cwd(), 'components', 'model-lab', 'question')
  const files = (readdirSync(root, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f))
  assert.ok(files.length > 10)
  for (const file of files) assert.doesNotMatch(readFileSync(join(root, file), 'utf8'), /\.toFixed\(|\.toLocaleString\(|\.toPrecision\(|Intl\.NumberFormat/, file)
})

test('the five numbers of the approved pictures', () => {
  const five = (name: string, statement = 0) => {
    const a = answer(name)
    const made = words.fiveNumbers(a.trust!.statements[statement], a)
    return [made.title, ...made.numbers.map((n) => ('missing' in n.value ? `[${n.value.missing}]` : [n.value.number, n.value.unit].filter(Boolean).join(' ')))]
  }
  assert.deepEqual(five('answer.link'), ['How far to trust the link, +0.02', '73 times in 100', '−0.10 to +0.14', '59 or 51 times in 100', 'a link of 0.17', '+0.01'])
  assert.deepEqual(five('answer.link.second-try'), ['How far to trust the link, +0.04', '72 times in 100', '−0.08 to +0.16', '59 or 51 times in 100', 'a link of 0.17', '+0.03'])
  assert.deepEqual(five('answer.number'), ['How far to trust it, against “no change”', '91 times in 100', '−0.06 to +0.01', '[Not measured yet]', '[Not calculated]', '0.03 further off'])
  assert.deepEqual(five('answer.yes-no'), ['How far to trust it, against the usual share', '18 times in 100', '−5 to +18', '[Not measured yet]', 'over 100 years', '4.5 closer'])
  const number = answer('answer.number')
  const says = words.fiveNumbers(number.trust!.statements[0], number).numbers.map((n) => n.says)
  assert.equal(says[0], 'A forecast that knows nothing does this well against “no change”, the hardest of 4 simple answers to beat.')
  assert.equal(says[1], 'Points closer than “no change”: from 0.06 further off to 0.01 closer, if it was the same all along. Of 100 ranges made like this, 95 are right.')
  assert.equal(says[3], 'The years it takes are counted for a gain. It missed by 0.03 points more than “no change”.')
  assert.equal(sentenceText(number.now!.says), 'That is 0.37 points below the 3.68% of the day it was said. On Dec 16, 2022 the rate was 3.48%.')
})

test('every closed code has its words, and no raw word of the engine reaches the page', () => {
  const stop = { facts: {} } as Stop
  const tables: Record<string, readonly [readonly string[], Readonly<Record<string, unknown>>]> = {
    kinds: [read.KINDS, words.KIND_WORDS], types: [read.TYPES, words.TYPE_WORDS], as: [read.ANSWERS_AS, words.AS_WORDS], roles: [read.ROLES, words.ROLE_WORDS], rows: [read.ROWS, words.ROW_WORDS], stops: [read.STOP_CODES, words.STOP_WORDS],
    refusals: [read.REFUSALS, words.REFUSAL_WORDS], failures: [read.FAILURES, words.FAILURE_WORDS], unavailable: [read.UNAVAILABLE, words.UNAVAILABLE_WORDS], count: [read.COUNT_WHY, words.COUNT_WORDS], unused: [read.UNUSED, words.UNUSED_WORDS], technical: [Object.keys(read.TECHNICAL), words.TECHNICAL_WORDS],
  }
  for (const [table, [codes, texts]] of Object.entries(tables)) assert.deepEqual(Object.keys(texts).sort(), [...codes].sort(), table)
  const written = [...TEXTS, ...Object.values(words.STOP_WORDS).map((say) => say(stop))]
  for (const text of written) assert.doesNotMatch(text, /[a-z]_[a-z]|—|\bnull\b|undefined/, text)
})

test('every technical number of an example has its name, its group and its kind of answer', () => {
  for (const name of ['answer.link', 'answer.after', 'answer.number', 'answer.yes-no']) {
    const a = answer(name)
    for (const key of Object.keys(a.technical!) as TechnicalKey[]) {
      assert.ok(words.TECHNICAL_WORDS[key].of.includes(a.type), `${name} ${key}`)
      assert.ok(words.TECHNICAL_GROUPS[words.technicalGroup(key, a.type)], `${name} ${key}`)
    }
  }
})

test('FV-153: the page gives no opinion. A doubt is a number, never a bare warning, and no word judges a result', () => {
  const judging = /\b(?:good|bad|great|poor|strong|weak|works?|proven?|proof|reliable|unreliable|careful|caution|beware|promising|significant|holds up|unclear|fails? to|cannot be trusted|recommend|should|guarantee\w*)\b/i
  const said = [...TEXTS,
    ...['answer.link', 'answer.link.second-try', 'answer.after', 'answer.number', 'answer.yes-no'].flatMap((n) => { const a = answer(n); return a.trust!.statements.flatMap((s) => all(words.fiveNumbers(s, a))) })]
  assert.ok(said.length > 200)
  for (const text of said) assert.doesNotMatch(text, judging, text)
  // Whoever sees a result sees the five, in one order; what is not there says what it is.
  for (const n of ['answer.link', 'answer.after', 'answer.number', 'answer.yes-no', 'answer.shared-by-another']) {
    const a = answer(n)
    for (const s of a.trust!.statements) {
      const { numbers } = words.fiveNumbers(s, a)
      assert.deepEqual(numbers.map((x) => x.id), ['luck', 'range', 'next', 'cases', 'one-case'])
      for (const x of numbers) assert.ok(x.says.length > 20 && ('missing' in x.value || /\d/.test(x.value.number)), `${n} ${x.id}`)
    }
  }
})

test('the final test: three results with their luck, and nothing where it has not run', () => {
  const number = answer('answer.number')
  const after = read.readFinalTest(example('final-test.after'), 'after')
  const blocks = finalBlocks(after, number.type, 'month')
  assert.deepEqual(blocks.map((b) => `${b.number} ${b.unit}`), ['0.76 points off, on average', '0.39 points off, on average', '0.24 points further off'])
  assert.equal(blocks[0].says, '“No change”: 0.51. Luck alone does as well 84 times in 100, 1 look counted. 21 months, worth about 3 separate cases.')
  assert.equal(blocks[2].says, 'Against “no change”: 0.01 further off before, 0.25 further off on these months. Luck alone gives a fall like this 9 times in 100.')
  assert.equal(finalLine(after, number.type), '0.76 points off, “no change” 0.51')
  const link = finalBlocks(read.readFinalTest(example('final-test.link.after'), 'link'), 'link', 'month')
  assert.equal(link[0].number, '+0.07')
  assert.equal(link[2].says, 'The link was +0.02 before and is +0.07 on these months.')
  assert.deepEqual(finalBlocks(read.readFinalTest(example('final-test.before'), 'before'), 'number', 'month'), [])
})

test('the final test before its luck is counted: the results stand, and the luck says that it is coming', () => {
  const counted = example('final-test.after') as unknown as Record<string, Record<string, unknown>>
  const waits = (part: Record<string, unknown>) => ({ ...part, separate: null, against: null, hardest: null, statement: null })
  const after = read.readFinalTest({ ...counted, only_apart: waits(counted.only_apart), all: waits(counted.all), change: null, counting: true }, 'after')
  const blocks = finalBlocks(after, 'number', 'month')
  assert.deepEqual(blocks.map((b) => `${b.number} ${b.unit}`), ['0.76 points off, on average', '0.39 points off, on average'])
  assert.equal(blocks[0].says, 'Its luck is not counted yet. 21 months.')
  assert.equal(finalLine(after, 'number'), '0.76 points off, on average')
  assert.equal(luckComing(after), true)
  assert.equal(luckComing(read.readFinalTest(example('final-test.after'), 'after')), false)
  const linkCounted = example('final-test.link.after') as unknown as Record<string, Record<string, unknown>>
  const link = read.readFinalTest({ ...linkCounted, only_apart: { ...linkCounted.only_apart, separate: null, luck_in_100: null, low: null, high: null }, change: null, counting: true }, 'link')
  assert.match(finalBlocks(link, 'link', 'month')[0].says, /Its luck is not counted yet\. \d+ months\.$/)
})

test('the final test of what happens after: beside the usual, and never called a link', () => {
  const link = example('final-test.link.after') as unknown as Record<string, Record<string, unknown>>
  const part = { rows: 21, first: '2020-12-31', last: '2022-08-31', separate: 3, value: 1.2, against: 0.4, unit: 'percent', luck_in_100: 30, low: -1, high: 3 }
  const after = read.readFinalTest({ ...link, only_apart: part, all: part, change: null }, 'after')
  assert.match(finalBlocks(after, 'after', 'day')[0].says, /^[^.]+: \+0\.40%\. Luck alone/)
  assert.match(finalLine(after, 'after')!, /^\+1\.20%, .* \+0\.40%$/)
})

test('money without a known currency is written with no unit, and every place that has it is read', () => {
  assert.equal(written(1234.567, null), '1,234.57')
  assert.equal(words.gainText(-3.2, null), '−3.20')
  const measures = example('measures') as unknown as { items: object[] }
  assert.ok(read.readMeasures({ ...measures, items: measures.items.map((item) => ({ ...item, unit: null })) }, 'measures').items.every((item) => item.unit === null))
  const cases = example('cases.link') as unknown as { columns: object[] }
  assert.ok(read.readCases({ ...cases, columns: cases.columns.map((column) => ({ ...column, unit: null })) }, 'cases').columns.every((column) => column.unit === null))
  const steps = read.readDrawing({ ...(example('drawing.steps') as unknown as object), unit_a: null, unit: null }, 'drawing')
  assert.ok(steps.kind === 'steps' && steps.unit === null && steps.unit_a === null)
  type Shown = { shown: { size: object }; drawing: { a: object; b: object } }
  const link = example('answer.link') as unknown as Shown
  const a = read.readAnswer({ ...link, shown: { ...link.shown, size: { ...link.shown.size, unit: null, when_unit: null } }, drawing: { ...link.drawing, a: { ...link.drawing.a, unit: null }, b: { ...link.drawing.b, unit: null } } }, 'answer')
  assert.equal(a.drawing!.a!.unit, null)
})

test('a price in any currency is read, and "after", its final test and the lists are read with none', () => {
  const measures = example('measures') as unknown as { items: object[] }
  const priced = (unit: string) => read.readMeasures({ ...measures, items: measures.items.map((item) => ({ ...item, unit })) }, 'measures').items[0].unit
  assert.equal(written(12.5, priced('THB')), '12.50 THB')
  for (const no of ['price', 'usd', 'USDT']) assert.throws(() => priced(no))
  const none = (value: unknown): unknown => Array.isArray(value) ? value.map(none) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, one]) => [key, key === 'unit' && typeof one === 'string' && !('number' in value) ? null : none(one)])) : value
  const after = read.readAnswer(none(example('answer.after')), 'after')
  assert.equal(after.shown!.unit, null)
  for (const s of after.trust!.statements) assert.ok(words.fiveNumbers(s, after).numbers.every((x) => !/null|undefined/.test(JSON.stringify([x.says, 'number' in x.value ? x.value.number : '']))))
  const several = read.readAnswer(none(example('answer.several-tries')), 'several')
  assert.doesNotMatch(words.furthestByLuckText(several.list!) ?? '', /null|undefined/)
  const test = example('final-test.after') as unknown as { change: object }
  const named = read.readFinalTest({ ...test, change: { ...test.change, unit: null } }, 'final')
  assert.equal(finalBlocks(named, 'number', 'month')[2].number, '0.24 points')
  const blocks = finalBlocks(read.readFinalTest(none(test), 'final'), 'number', 'month')
  assert.deepEqual(blocks.map((b) => b.number), ['0.76', '0.39', '0.24'])
})

test('an old row whose run is gone, and its answer, are read with what is left', () => {
  const list = example('questions') as unknown as { items: Record<string, unknown>[] }
  const rows = read.readQuestions({ ...list, items: list.items.map((row) => ({ ...row, run_id: null, data_to: null })) }, 'questions')
  assert.ok(rows.items.length > 0 && rows.items.every((row) => row.run_id === null && row.data_to === null))
  const old = example('answer.link') as unknown as Record<string, Record<string, unknown>>
  const a = read.readAnswer({ ...old, made: { definition: null, engine: null, trust: null }, data: { ...old.data, name: null, to: null } }, 'answer')
  assert.equal(a.made.engine, null)
})

test('a price is written to its last decimal, so that two prices never read the same', () => {
  const unit = { one: 'coin', many: 'coins' }
  assert.deepEqual([0.9, 1, 1.25, 1.275, 6.3].map((amount) => words.priceText({ amount, unit })), ['0.9 coins', '1 coin', '1.25 coins', '1.275 coins', '6.3 coins'])
})

test('how many tries the luck counts is written only when the server says it', () => {
  assert.deepEqual([2, 7, null].map(words.countedHead), ['Luck, both counted', 'Luck, all 7 counted', 'Luck, every try counted'])
  assert.match(words.triesNote('link', null), /and with every try counted\. Each earlier try/)
  assert.doesNotMatch(words.triesNote('link', 1), /counted/)
})

test('a line that the person compares a forecast with has its own name, everywhere the hardest answer is said', () => {
  const number = example('answer.number') as unknown as { against: { list: object[] } }
  const mine = { ...number.against.list[0], name: 'compared_line', line: 'jobless', called: 'The jobless rate' }
  const a = read.readAnswer({ ...number, against: { ...number.against, hardest: 'compared_line', hardest_line: 'jobless', list: [{ ...mine, line: 'other', called: 'Another line' }, mine, ...number.against.list] } }, 'answer')
  assert.equal(words.hardestWords(a.against!, a.type), 'The jobless rate')
  assert.match(words.fiveTitle(a.trust!.statements[0], a), /against The jobless rate$/)
  // Which one is the hardest is counted with the tries: until then none is named.
  const counting = read.readAnswer({ ...number, against: { ...number.against, hardest: null, hardest_line: null } }, 'answer')
  assert.equal(words.hardestWords(counting.against!, 'number'), 'the simple answers')
})

test('a price of several tries says its sum, and a run that may not end in time says so', () => {
  const ask = read.readAsk(example('ask.forecast.may-not-end'), 'ask')
  assert.equal(words.priceSum(ask.price!), '2 tries x 2 coins + 1 try x 10 coins')
  assert.equal(words.overText(ask.time!.over!), 'It may not end in time: about 21 minutes are expected, and the limit is 10 minutes. Expected to end in time: Ridge regression, Logistic regression.')
  assert.equal(words.overText({ expected_seconds: 1200, limit_seconds: 60, in_time: ['new_model'] }), 'It may not end in time: about 20 minutes are expected, and the limit is 1 minute.')
  assert.equal(words.priceSum(read.readAsk(example('ask.forecast'), 'ask').price!), null)
})

test('a strong link opens: how often it lasts, without the number that nobody measured', () => {
  const link = example('answer.link') as unknown as { trust: { statements: Record<string, unknown>[] } }
  const a = read.readAnswer({ ...link, trust: { ...link.trust, statements: link.trust.statements.map((one) => ({ ...one, next: { state: 'measured', held_in_100: 89, held_when_nothing_in_100: null, stretches: 3581 } })) } }, 'answer')
  const next = words.fiveNumbers(a.trust!.statements[0], a).numbers.find((one) => one.id === 'next')!
  assert.deepEqual(next.value, { number: '89', unit: 'times in 100' })
  assert.match(next.says, /kept its direction in the years after 89 times in 100\.$/)
})

test('a row that has no name of its own is a case, with its length', () => {
  assert.equal(words.rowsText(12, 'other'), '12 cases')
  assert.equal(words.rowLength({ row_length: '5 sessions' }), 'One case every 5 trading days')
  assert.equal(words.rowLength({ row_length: null }), null)
})

test('what a forecast says now: of several things, of a change alone, and hidden until the final test', () => {
  const many = read.readAnswer(example('answer.number.many-things'), 'answer')
  assert.ok(many.now && 'things' in many.now && many.now.things.length === 3 && many.now.things[2].value === null)
  const number = example('answer.number') as unknown as { now: object }
  const alone = read.readAnswer({ ...number, now: { ...number.now, value: null, level: null, low: null, high: null, until: null } }, 'answer')
  assert.ok(alone.now && 'usual' in alone.now && alone.now.change !== null && alone.now.until === null)
  assert.equal(words.eachBelow(3, 3), 'Each has its own line below.')
  assert.equal(words.eachBelow(100, 5000), 'The first 100 are below.')
  const hidden = read.readAnswer({ ...number, now: null, unavailable: { now: 'hidden_until_the_final_test' } }, 'answer')
  assert.equal(words.unavailableWord(hidden, 'now'), 'Hidden until the final test')
})

test('the difference of two answers names the side that missed less, and keeps the order of the two in every number', () => {
  const { comparedLuck, comparedRange, comparedText } = words, of = (name: string) => read.readCompared(example(name), name), names = ['First', 'Second'] as const
  const number = of('compare.number')
  assert.deepEqual(comparedText(number, names, 'month'), { says: '“First” missed by 0.02 points less than “Second”, on average.', on: 'On the 308 months that both have, Jan 1995 to Aug 2020.' })
  assert.match(comparedText({ ...number, difference: { ...number.difference!, value: 0.02, closer: 'other' } }, names, 'month')!.says, /^“Second” missed by 0\.02 points less than “First”/)
  assert.equal(comparedText({ ...number, difference: { ...number.difference!, value: 0, closer: null } }, names, 'month')!.says, 'Both forecasts missed by the same, on average.')
  assert.equal(comparedText(of('compare.link'), names, 'month')!.says, 'The link of “First” less the link of “Second” is \u22120.02.')
  assert.equal(comparedLuck(number.statement!), 'Two answers with nothing between them end this far apart, or farther, 78 times in 100. 3 tries on both are counted.')
  assert.equal(comparedRange(number.statement!, names), 'The miss of “First” less the miss of “Second”: \u22120.08 to +0.05. Of 100 ranges made like this, 90 are right.')
  assert.match(comparedRange(of('compare.link').statement!, names)!, /^The link of “First” less the link of “Second”: /)
  // Written as zero, no side is the closer one; and under 1 in 100 is never written as never.
  assert.equal(comparedText({ ...number, difference: { ...number.difference!, value: -0.001 } }, names, 'month')!.says, 'Both forecasts missed by almost the same, on average.')
  assert.match(comparedLuck({ ...number.statement!, luck: { ...number.statement!.luck!, counted_in_100: 0.03 } })!, /farther, under 1 time in 100\./)
  // Two misses in % are apart by points, and not by a part of the other.
  assert.match(comparedText({ ...number, difference: { value: -0.5, unit: 'percent', closer: 'one' } }, names, 'month')!.says, /missed by 0\.5\d? points less/)
  const error = (code: string, reason: string | null = null) => words.noDifferenceText({ code, reason })
  assert.equal(error('conflict', 'files_expired'), 'There is no difference with an answer that is not whole: files removed.')
  assert.match(error('invalid'), /several tries/)
  assert.match(error('not-found'), /somebody else, or a run of the older form/)
  for (const other of ['upstream', 'unavailable']) assert.equal(error(other), 'The difference did not load.')
  // Too few cases for luck: the difference stands by itself.
  assert.equal(comparedLuck({ ...number.statement!, luck: null }), null)
  for (const name of ['compare.counting', 'compare.no-day', 'compare.another-kind']) assert.equal(comparedText(of(name), names, 'month'), null, name)
})

test('the key of a small drawing names the lines that are drawn, also when the question is about more', () => {
  const [pairs, , after] = read.readAskStart(example('ask.empty'), 'ask').starters
  assert.deepEqual(words.drawnNames(pairs), ['Health shares', 'Coffee'])
  assert.deepEqual(words.drawnNames({ ...after, names: ['ECB deposit rate', 'Dollars for one euro'] }), ['Dollars for one euro'])
  assert.deepEqual(words.drawnNames({ ...after, names: ['ECB deposit rate', 'Dollars for one euro'], drawing: null }), ['ECB deposit rate', 'Dollars for one euro'])
})
