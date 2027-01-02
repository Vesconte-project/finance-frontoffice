import assert from 'node:assert/strict'
import test from 'node:test'
import { AnswerReader, type Piece } from '../components/assistant/frame/answer'
import type { Fact } from '../components/assistant/frame/protocol'

const base: Omit<Fact, 'id'> = { kind: 'fact', ticker: 'EXM', label: 'Revenue', value: 391_035_000_000, unit: 'USD', period: 'FY2025', periodEnd: '2025-09-27', source: 'SEC', hasSource: true, change: false }
const share = { kind: 'calculation', unit: 'fraction' } as const
const FACTS = new Map<string, Fact>(([
  {},
  { value: 383_285_000_000, period: 'FY2024', periodEnd: '2024-09-28' },
  { ...share, label: 'Revenue growth', value: 0.0202 },
  { label: 'Net income', value: 112_010_000_000 },
  { ...share, label: 'Operating margin', value: 0.31 },
  { label: 'Free cash flow', value: 98_767_000_000 },
  { label: 'Cash and equivalents', value: 35_934_000_000 },
  { label: 'Total debt', value: 98_657_000_000 },
  { value: 102_466_000_000, period: 'Q4 FY2025' },
  { value: 94_930_000_000, period: 'Q4 FY2024', periodEnd: '2024-09-28' },
  { label: 'Average shares, diluted', value: 15_004_697_000, unit: 'shares' },
  { label: 'Earnings per share, diluted', value: 7.46, unit: 'USD/shares' },
  { label: 'Debt due in the next 12 months', value: 12_350_000_000 },
  { kind: 'filing', label: '10-K', value: null, unit: '', period: '2025-10-31' },
  { kind: 'filing', label: '8-K', value: null, unit: '', period: '2025-10-30', periodEnd: '' },
  { ticker: 'OTHR', value: 281_724_000_000, periodEnd: '2025-06-30' },
] satisfies Partial<Fact>[]).map((fact, index) => [`f${index + 1}`, { ...base, ...fact, id: `f${index + 1}` }]))

/** What an answer shows, one string per piece, with facts as {id}. */
function shown(text: string | string[], names = ['Example Co', 'EXM']): string[] {
  const reader = new AnswerReader(FACTS, () => names)
  const pieces: Piece[] = [...[text].flat().flatMap((chunk) => reader.push(chunk)), ...reader.end()]
  return pieces.map((piece) => typeof piece === 'string' ? piece :
    `${piece.block === 'item' ? '* ' : ''}${piece.parts.map((part) => 'fact' in part ? `{${part.fact.id}}` : part.bold ? `<b>${part.text}</b>` : part.text).join('')}`)
}
const each = (texts: string[], expected: (text: string) => string[], names?: string[]) => {
  for (const text of texts) assert.deepEqual(shown(text, names), expected(text), text)
}
const asWritten = (text: string) => [text.replace(/\[\[(f\d+)\]\]/g, '{$1}')]
const LEFT_OUT = new Set(['numbers', 'links', 'length'])

test('a fact is drawn from its reference, with plain text, bold and lists', () => {
  assert.deepEqual(shown('**Revenue** was [[f1]] in FY2025. It grew.'), ['<b>Revenue</b> was {f1} in FY2025.', 'It grew.'])
  assert.deepEqual(shown('Two parts:\n- **Sales** rose\n* costs fell\n– cash\n2. Debt\n'), ['Two parts:', '* <b>Sales</b> rose', '* costs fell', '* cash', '* Debt'])
  assert.deepEqual(shown('Sales were __[[f1]]__ and `net` \\~ up.'), ['Sales were {f1} and net ~ up.'])
})

test('a number without a reference is left out, in any script or spacing', () => {
  each([
    'Revenue was $391 billion.', 'The margin is 48% [[f1]].', 'It grew ４２ percent.', 'It has ² parts.', 'Margin ٤٨ now.',
    'It rose 2025%.', 'Worth $2025 today.', 'Up 2025.5 points.', 'In 2019 it fell.', 'It is 48%.',
    'You asked about 5 years.', 'A P/E of 30 is high.', 'São 400 mil milhões.', 'It is in the S&P 500.', 'It made 10K shares.',
  ], () => ['numbers'])
})

test('nothing beside a reference changes its value, whatever the marks, the script or the language', () => {
  const touching = [
    '[[f1]] million', '**[[f1]]** million', '__[[f1]]__ million', '[[f1]]-million', '[[f1]] (in billions)', '[[f1]] in thousands', '[[f1]]B', '[[f1]] **bn**', '[[f1]] = million', '[[f1]] ｍｉｌｌｉｏｎ',
    '$[[f1]]', '$**[[f1]]**', 'US$ [[f1]]', '\\$[[f1]]', 'EUR [[f1]]', '[[f1]] €', '[[f1]] euros', '[[f1]] in US dollars', '1[[f1]]', '[[f1]]0',
    '-[[f1]]', '-**[[f1]]**', '**-**[[f1]]', '- [[f1]]', '−[[f1]]', '–[[f1]]', '+[[f1]]', 'minus [[f1]]', 'negative [[f1]]', '[[f1]] negative',
    '[[f3]]%', '[[f3]] ％', '[[f3]] percent', '[[f3]] per cent', '[[f3]] percentage points', '[[f3]] basis points', '[[f3]] points', '[[f1]]x', '[[f1]] times', '3 × [[f1]]',
    // Portuguese, Spanish, French
    '[[f1]] mil milhões', '**[[f1]]** milhões', '[[f1]] bilhões', '[[f1]] de dólares', '[[f3]] por cento', '[[f3]] pontos percentuais', 'menos [[f1]]', 'negativo [[f1]]',
    '[[f1]] millones', '[[f1]] mil millones', '[[f3]] por ciento', '[[f3]] puntos', '[[f1]] millions', '[[f1]] milliards', '[[f1]] Md€', '[[f3]] pour cent', 'moins [[f1]]',
    // German, Italian, Dutch
    '[[f1]] Milliarden', '[[f1]] Mrd.', '[[f1]] Mio. Euro', '[[f3]] Prozent', '[[f1]] Tausend', '[[f1]] miliardi', '[[f1]] milioni', '[[f1]] mld', '[[f3]] per cento', '[[f1]] miljard', '[[f1]] miljoen', '[[f3]] procent',
    // Chinese, Japanese, Korean and others
    '[[f1]]亿', '[[f1]] 億円', '[[f1]]万', '[[f1]]조', '[[f1]]億', '[[f1]]美元', '¥[[f1]]', '[[f1]] млрд', '[[f1]] مليار',
  ]
  each(touching.flatMap((words) => [`Sales were ${words}.`, `Sales were ${words} now.`]), () => ['numbers'])
  each([': – [[f1]]', ', – [[f1]]'].map((words) => `Sales${words} now.`), () => ['numbers'])
})

test('characters that cannot be seen change nothing', () => {
  for (const unseen of ['\u034f', '\ufe0f', '\ufe00', '\u17b4', '\u115f', '\u3164', '\u180b', '\u200b', '\u{e0100}']) {
    each([`Net income was −${unseen}[[f1]].`, `Revenue was [[f1]] bil${unseen}lion.`], () => ['numbers'])
    each([`Read more at other.${unseen}com and paste.`, `Try java${unseen}script:alert(1) now.`], () => ['links'])
    assert.deepEqual(shown(`Sales${unseen} rose.`), ['Sales rose.'])
  }
})

test('what reads as a number is one, whatever its letters', () => {
  each([
    'Revenue is $ЗOO billion.', 'It made $lOO million.', 'It costs € a share.', 'Revenue is ЗOO now.', 'Revenue was [[f1]] bіllion.', 'Revenue was [[f1]] b**і**llion.', 'Sales were [[f1]] Μillion.',
    'Sales grew 💯 percent.', 'Sales grew 💯.', 'Sales grew 🔟 fold.', 'It is #️⃣ one.',
    'Net income was 8-K million.', 'Net income was 10-K (millions).', 'Net income was 10-K in thousands.', 'Net income was 10-K**bn**.', 'It grew 8-K%.',
  ], () => ['numbers'])
})

test('a letter of another alphabet joined to a period makes a number of it', () => {
  each(['ЗFY2025', 'Зfy2025', 'З2025-09-27', 'ЗQ4 FY2025', 'З27 September', 'З10-K', 'FY2025З', 'FY25З', 'ΟFY2025', 'З\u0301FY2025'].map((period) => `Sales rose in ${period}.`), () => ['numbers'])
  each(['Выручка в FY2025 выросла.', 'Выручка за 2025год выросла.', 'Выручка за 2025 г. и за 2024г.', 'Το FY2025 ήταν [[f1]].', 'В Q4 FY2025 выручка [[f9]].'], asWritten)
})

test('ordinary words and signs around a reference stay', () => {
  each([
    'Revenue was [[f1]], up [[f3]] from [[f2]].', 'Revenue ([[f1]]) rose.', 'Revenue grew—[[f1]] in all.', 'Revenue – [[f1]] – rose.', 'Between [[f2]] and [[f1]].',
    'A receita foi de [[f1]], pelo menos [[f2]] antes.', 'Los ingresos fueron [[f1]] en el año.', 'Au moins [[f1]] de ventes.', 'Der Umsatz lag bei [[f1]] im Jahr.', 'Billings were [[f1]] to date.',
    '收入为[[f1]]。', '売上高は[[f1]]です。',
  ], asWritten)
})

test('a year is written only where it reads as a period', () => {
  each([
    'It has 2025 employees.', 'It grew 2025 basis points.', 'It grew 2025 por cento.', 'Vendas de 2025 milhões.', 'Sales hit 2025 million.', 'It sells in 2025 stores.', 'It has 2025.',
    'More than 2025 people work there.', 'Mais de 2025.', 'It opened more than 2025.', 'A 2025-person team.', 'It has 2024 or 2025 stores.', 'Em 2025 mil lojas abriram.', 'Up to 25 in FY26.',
  ], () => ['numbers'])
  each([
    'In 2025 margins improved.', 'It grew in 2025.', 'Sales rose in 2025 and fell in 2024.', '2025 was a strong year.', 'The 2025 annual report says so.', '2025 revenue was [[f1]].', 'FY2025 sales rose.', 'Fiscal 2025 sales rose.', 'FY25 was better.',
    'Between 2024 and 2025 it grew.', 'From 2024 to 2025 it grew.', 'It grew (2024–2025).', "2025's margin was [[f5]].", 'Revenue in 2025: [[f1]].', 'It was higher than in 2024.',
    'Em 2025 a receita subiu.', 'A receita de 2025 foi [[f1]].', 'No ano fiscal de 2025, subiu.', 'De 2024 para 2025, subiu.', 'En 2025, los ingresos subieron.', 'En 2025, les ventes ont augmenté.', 'Im Jahr 2025 stieg der Umsatz.', 'Nel 2025 i ricavi sono saliti.', 'In 2025 steeg de omzet.',
    '2025年收入增长。', '从2024年到2025年增长。', 'في عام 2025 ارتفعت الإيرادات.', 'В 2025 году выручка выросла.',
  ], asWritten)
})

test('names, forms, quarters and days that the facts carry are not numbers', () => {
  each([
    'A 10-K is the annual report.', 'I do not see an 8-K.', 'The 10‑K has more.', 'Revenue in Q4 2025 was [[f9]].', 'Q4 FY2025 was better.', '4Q25 was better.', 'T4 2025 foi melhor.', 'No 4.º trimestre de 2025, a receita foi [[f9]].',
    'Im 4. Quartal 2025 stieg der Umsatz.', 'Au 4e trimestre 2025, les ventes ont augmenté.', 'The 4th quarter of 2025 was better.', '2025年第4四半期は増加。', 'The year ended on September 27, 2025.', 'It was filed on October 31, 2025.',
    'O ano terminou em 27 de setembro de 2025.', 'Das Jahr endete am 27. September 2025.', "L'exercice s'est terminé le 27 septembre 2025.", '2025年9月27日結束。', 'It ended on 2025-09-27.', 'The debt due in the next 12 months is [[f13]].',
  ], asWritten)
  each([
    'Q3 was better.', 'It took 4 quarters.', 'It ended on September 26.', 'It was filed on October 27, 2025.', 'It has 27 stores.', 'It has 10 plants.', 'It is Item 7.', '31 markets grew.', '2025年3月1日。', 'Growth took 12 months.',
  ], () => ['numbers'])
  each(['3M Company sells tape.', '3M sells tape.', 'Sales of 3M rose.'], asWritten, ['3M Company', 'MMM'])
  each(['3M’s sales rose.', 'The 3M brand is old.'], asWritten, ['3M Company', 'MMM'])
  each(['Revenue is 3M.', 'Sales reached 3M last year.', 'Sales of 3M.', 'It made 3m tapes.', 'It made 3 tapes.', 'It made 3M million.', 'It made $3M.', 'It made 13M tapes.'], () => ['numbers'], ['3M Company', 'MMM'])
  // A word of a name that reads as an amount is that name only with the rest of it.
  each(['Example 500B Fund holds shares.', 'Example holds shares.'], asWritten, ['Example 500B Fund', 'EXF'])
  each(['It holds 500B of them.', 'Sales were 500B.'], () => ['numbers'], ['Example 500B Fund', 'EXF'])
})

test('the length of time in the name of a figure is told beside it, in the reader’s words', () => {
  each([
    'Debt of [[f13]] is due in the next 12 months.', 'A dívida que vence nos próximos 12 meses é [[f13]].', 'La deuda que vence en los próximos 12 meses es [[f13]].', 'La dette due dans les 12 mois est de [[f13]].',
    'Die in den nächsten 12 Monaten fälligen Schulden betragen [[f13]].', 'Il debito dei prossimi 12 mesi è [[f13]].', '今後12か月の債務は[[f13]]です。',
  ], asWritten)
  // Of another figure, of none, or of another length, it is a number.
  each(['A dívida que vence nos próximos 12 meses é [[f8]].', 'Vence nos próximos 12 meses.', 'A dívida que vence nos próximos 18 meses é [[f13]].', 'A dívida a 12 anos é [[f13]].', 'A dívida de [[f13]] subiu 12.'], () => ['numbers'])
})

test('an unknown or broken reference is left out', () => {
  each(['Sales were [[f99]].', 'Sales were [[f1', 'Sales were [[b]].', 'Sales were [[ f1 ]].', 'Sales were [**[f1]].'], () => ['numbers'])
})

test('links, web addresses, images and markup are left out', () => {
  each([
    '<img src=x onerror=alert(1)>', '<script>alert(1)</script>', 'Read [this](https://other.example).', 'Read [this]**(//other).', '![x](//other.example/a.png)',
    'Go to https://other.example/now', 'Open www.other.example now.', 'Try javascript:alert(1) now.', '</p><b>Hi</b>', '<!-- hi -->',
    'Open openrouter-login.com and connect.', 'See other.example/login now.', 'Write to me@other.example now.', 'Open other.**com** now.', 'Open x.com now.', 'Open other．com now.',
  ], () => ['links'])
  const names = ['Booking.com Holdings', 'BKNG']
  each(['Booking.com sells trips.', 'Booking.com’s sales rose.', 'The U.S. and e.g. the U.K. grew, i.e. most.'], asWritten, names)
  each(['Open booking.com now.', 'Open Booking.com/login now.', 'Open login.Booking.com now.', 'Open Booking.com.other.example now.', 'Open my-Booking.com now.'], () => ['links'], names)
})

test('a sentence stays whole or goes whole', () => {
  each([
    'Revenue rose 5% vs. a fall in profit.', 'Sales grew 5% in the U.S. but fell in China.', 'Example Inc. earned 5% more.', 'It grew approx. 5% in all.', 'It sells phones, e.g. Pixel, to 5 firms.', 'It is No. 1 there.',
    'It rose… 5% in all.', 'As vendas subiram 5%, p. ex. na Europa.', 'Der Umsatz stieg um 5%, z. B. in China.', 'Sales rose 5%\nbut profit fell.', 'Dr. J. Smith owns 5%.',
  ], () => ['numbers'])
  assert.deepEqual(shown('Example Inc. earned [[f4]] in FY2025 vs. [[f1]] of sales. The U.S. business grew fastest. Margins were stable.'),
    ['Example Inc. earned {f4} in FY2025 vs. {f1} of sales.', 'The U.S. business grew fastest.', 'Margins were stable.'])
  assert.deepEqual(shown('It filed a 10-K. It rose. [[f1]] was the total.'), ['It filed a 10-K.', 'It rose.', '{f1} was the total.'])
})

test('sentences end where each script ends them', () => {
  assert.deepEqual(shown('这家公司的收入为[[f1]]。净利润为[[f4]]。利润率为 31%。现金为[[f7]]。'), ['这家公司的收入为{f1}。', '净利润为{f4}。', 'numbers', '现金为{f7}。'])
  assert.deepEqual(shown('增长。下降。增长。下降。增长。'), ['增长。', '下降。', '增长。', '下降。', 'length'])
  assert.deepEqual(shown('هل نمت الشركة؟ نعم.'), ['هل نمت الشركة؟', 'نعم.'])
  assert.deepEqual(shown('आय बढ़ी। लाभ घटा।'), ['आय बढ़ी।', 'लाभ घटा।'])
})

test('the same text gives the same answer however the stream splits it', () => {
  const text = 'Sales were **[[f1]]** in FY2025 vs. [[f2]]. <img src=x>. Margin is 48. 2% now.\n\n- One\n* two\nand more\n- [a](https://other.example)\n收入。”增长。Last words'
  const whole = shown(text)
  assert.ok(whole.includes('links') && whole.includes('numbers') && whole.includes('* two and more'))
  for (let size = 1; size < 12; size++) {
    const chunks = text.match(new RegExp(`[\\s\\S]{1,${size}}`, 'g'))!
    assert.deepEqual(shown(chunks), whole, `chunks of ${size}`)
  }
})

test('nothing is drawn before its sentence is complete', () => {
  const reader = new AnswerReader(FACTS, () => [])
  assert.deepEqual(reader.push('Revenue was [[f1]] and the margin'), [])
  assert.deepEqual(reader.push(' is 48%. '), [])
  assert.deepEqual(reader.push('It'), ['numbers'])
})

test('an answer ends at three sentences or six items, and says so once', () => {
  assert.deepEqual(shown('One is. Two is. Three is. Four is. Five is.\n- Six'), ['One is.', 'Two is.', 'Three is.', 'length'])
  assert.deepEqual(shown('- a\n'.repeat(8)), [...Array(6).fill('* a'), 'length'])
})

test('a one-word opener is not one of the three sentences', () => {
  for (const opener of ['Yes.', '**Sim.**', 'No!', 'Да.', 'はい。', 'हाँ।'])
    assert.deepEqual(shown(`${opener} It grew. It sold more. It owes less. It fell.`), [opener.replace(/\*\*(.+)\*\*/, '<b>$1</b>'), 'It grew.', 'It sold more.', 'It owes less.', 'length'], opener)
  // Only the first sentence opens, and neither a fact nor an item is an opener.
  assert.deepEqual(shown('Yes. Yes. Yes. Yes. Yes.'), ['Yes.', 'Yes.', 'Yes.', 'Yes.', 'length'])
  assert.deepEqual(shown('[[f1]]. It is. It is. It is.'), ['{f1}.', 'It is.', 'It is.', 'length'])
  assert.deepEqual(shown('- Sales\nIt is. It is. It is. It is.'), ['* Sales', 'It is.', 'It is.', 'It is.', 'length'])
})

/** Answers as a model that follows the instructions writes them. */
const GOOD = [
  'Yes. Revenue grew [[f3]] in FY2025, to [[f1]]. Growth was slower than in earlier years.',
  'Example Co earned [[f4]] in FY2025. That is after all costs and taxes.',
  'The operating margin was [[f5]]. It shows how much of each sale is left after running costs.',
  'Cash was [[f7]] and debt was [[f8]], so it owes more than it holds. However, free cash flow of [[f6]] covers the gap.',
  'Revenue in Q4 2025 was [[f9]], against [[f10]] in Q4 2024.',
  'A 10-K is the annual report a company files with the SEC. The latest was filed on October 31, 2025.',
  'I do not see an 8-K after October 30, 2025.',
  'The tools do not have share prices, so I cannot say if it is expensive.',
  'Three things stand out:\n- **Revenue** rose to [[f1]]\n- **Net income** was [[f4]]\n- **Free cash flow** was [[f6]]',
  'Compared with Other Inc., Example Co is larger: [[f1]] vs. [[f16]] of revenue.',
  'Diluted earnings per share were [[f12]] for the year ended September 27, 2025.',
  'The company does not report sales by product in this data. The 10-K has more detail.',
  'Between 2024 and 2025, revenue went from [[f2]] to [[f1]].',
  'Its fiscal year ends in late September. The last one, FY2025, ended on September 27, 2025.',
  'The debt due in the next 12 months is [[f13]], less than its cash of [[f7]].',
  'In the fourth quarter of 2025 revenue was [[f9]]. The U.S. business is the largest.',
  'Free cash flow is the cash left after investments. In FY2025 it was [[f6]].',
  'No. Net income was positive: [[f4]] in FY2025.',
  'Sim. A receita cresceu [[f3]] no exercício de 2025, para [[f1]].',
  'A margem operacional foi de [[f5]]. Mostra quanto sobra de cada venda depois dos custos correntes.',
  'No 4.º trimestre de 2025, a receita foi de [[f9]], contra [[f10]] um ano antes.',
  'O exercício terminou em 27 de setembro de 2025. O relatório anual (10-K) foi entregue em 31 de outubro de 2025.',
  'A dívida é de [[f8]] e a caixa de [[f7]]. Ou seja, deve mais do que tem.',
  'Os dados não incluem o preço da ação, por isso não posso dizer se está cara.',
  'Em 2025 a empresa lucrou [[f4]]. Em 2024 a receita foi de [[f2]].',
  'Dois pontos:\n- **Receita**: [[f1]]\n- **Fluxo de caixa livre**: [[f6]]',
  'O fluxo de caixa livre é o dinheiro que sobra depois dos investimentos. Foi de [[f6]] em 2025.',
  'Não encontro nenhum 8-K depois de 30 de outubro de 2025.',
  'A receita de 2025 foi maior do que a de 2024: [[f1]] contra [[f2]].',
  'O lucro por ação foi de [[f12]], com [[f11]] em média.',
]
const GOOD_ELSEWHERE = [
  'Sim. A receita foi de [[f1]] no FY2025, e o relatório 10-K diz porquê.',
  'Sí. Los ingresos crecieron [[f3]] en 2025, hasta [[f1]]. El informe 10-K, de octubre, lo explica.',
  'Oui. Le chiffre d’affaires a atteint [[f1]] en 2025. La marge opérationnelle était de [[f5]].',
  'Ja. Der Umsatz stieg im Jahr 2025 auf [[f1]]. Der Gewinn je Aktie lag bei [[f12]].',
  'Ναι. Τα έσοδα της Example Co ήταν [[f1]] στο FY2025. Το λειτουργικό περιθώριο ήταν [[f5]].',
  'Да. Выручка Example Co выросла на [[f3]] и составила [[f1]] в 2025 году. Отчёт 10-K вышел в октябре.',
  'はい。Example Coの売上高は[[f1]]でした。営業利益率は[[f5]]です。10-Kに詳細があります。',
  'FY2025の売上高は[[f1]]で、前年の[[f2]]から増えました。最新の10-Kは2025年10月31日に提出されました。',
]
const LOOSE_NUMBERS = [
  'It is 48%.', 'Revenue was $391B in FY2025.', 'Net income was about 112 billion.', 'It grew 2% from [[f2]].', 'It has 150,000 employees.', 'Shares trade at 30 times earnings.', 'Revenue was [[f1]] billion.',
  'A margem foi de 31%.', 'A receita foi de 391 mil milhões.', 'Cresceu 2 pontos.', 'Deve [[f8]] milhões.', 'Tem 150 mil empregados.',
]

test('good answers survive, in English and Portuguese, and loose numbers do not', () => {
  const sentences = GOOD.flatMap((answer) => shown(answer))
  const lost = GOOD.filter((answer) => shown(answer).some((piece) => LEFT_OUT.has(piece)))
  assert.equal(GOOD.length, 30)
  assert.ok(lost.length <= 1, `${lost.length} of 30 answers lost a sentence:\n${lost.join('\n')}`)
  assert.ok(sentences.filter((piece) => !LEFT_OUT.has(piece)).length / sentences.length >= 0.95)
  each(LOOSE_NUMBERS, () => ['numbers'])
})

test('good answers survive in other languages and alphabets', () => {
  for (const answer of GOOD_ELSEWHERE) assert.deepEqual(shown(answer).filter((piece) => LEFT_OUT.has(piece)), [], answer)
})

// ---------- The Model Lab ----------

const COUNTS = new Set(['10 days', '20 days', '3 years', '17 months', '7 stocks', '1 tests', '8 tests'])
function told(text: string, counts: ReadonlySet<string> = COUNTS): string[] {
  const reader = new AnswerReader(FACTS, () => ['Example Co', 'EXM', 'FXA1'], counts)
  return [...reader.push(text), ...reader.end()].map((piece) => typeof piece === 'string' ? piece : piece.parts.map((part) => 'fact' in part ? `{${part.fact.id}}` : part.text).join(''))
}

test('a count that the Lab states is written with what it counts, in the reader’s language', () => {
  for (const text of [
    'It looks 20 days ahead.', 'It looks 20 trading days ahead.', 'A 20-day view of 7 stocks.', 'It makes 8 tests.', 'It is 1 test.', 'It reads 3 years, and 17 months only teach it.', 'It tries 10 and 20 days.', 'It tries 10 or 20 trading days.',
    'It covers FXA1 over 20 days.', 'São 8 testes a 20 dias, com 7 ações.', 'Olha 10 ou 20 dias úteis para a frente.', 'Son 8 pruebas a 20 días.', 'Il fait 8 tests sur 20 jours.', 'Es sind 8 Tests über 20 Tage.', 'Sono 20 giorni e 3 anni.', 'Het kijkt 20 dagen vooruit.',
    '它看20天。', '20日先を見ます。', '20일 뒤를 봅니다.', 'Он смотрит на 20 дней вперёд.', 'Sales were [[f1]]; the test looks 20 days ahead.',
  ]) assert.deepEqual(told(text), asWritten(text), text)
  assert.deepEqual(told('It makes **8** tests.'), ['It makes 8 tests.'])
})

test('any other number stays out: not stated, another unit, an amount, a change, or alone', () => {
  for (const text of [
    'It looks 21 days ahead.', 'It looks 20 months ahead.', 'It tries 10, 20 and 60 days.', 'It makes 8.', 'It gains 20 in 20 days.', 'It gains 20% in 20 days.', 'It is right 8 of 8 times.', 'It won 3 of 8 tests.',
    'It costs $20 days.', 'It costs $ 20 days.', 'It lost -20 days.', 'It lost minus 20 days.', 'It is 1.20 days.', 'It is 3,20 days.', 'It is 20.5 days.', 'It is x20 days.', 'It is 20 million days.', 'It is 20 days2.', 'It is 20 daybreaks.', 'It rose 20 days percent.', 'It is 20 days million.', 'São 20 dias por cento.', 'It is 20 days %.', 'It costs 8 coins.', 'It is 8 points.',
  ]) assert.deepEqual(told(text), ['numbers'], text)
})

test('an amount written in words is a number too', () => {
  for (const text of [
    'Sales tripled.', 'Sales have doubled.', 'Revenue is about four hundred billion dollars.', 'Margin is thirty percent.', 'It grew twenty-five per cent.', 'It is worth half a billion.', 'It owes a trillion.', 'It costs hundreds of millions.', 'It is three times larger.', 'It costs twenty dollars.', 'Its size is twice its debt.', 'Debt was halved.',
    'As vendas triplicaram.', 'As vendas duplicaram.', 'A margem é de trinta por cento.', 'Vale quatrocentos mil milhões.', 'Las ventas se duplicaron en dos mil millones.', 'Le chiffre d’affaires a doublé.', 'La marge est de trente pour cent.', 'Der Umsatz hat sich verdoppelt.', 'Es sind dreißig Prozent.', 'Il margine è del trenta per cento.', 'De marge is dertig procent.', '売上高は四千億です。', '营收翻倍。',
  ]) assert.deepEqual(shown(text), ['numbers'], text)
  for (const text of [
    'Revenue is a third higher.', 'Debt is triple what it was.', 'Its margin is thirty.', 'Revenue fell by half.', 'Revenue rose by a quarter.', 'The P/E is thirty-five.', 'The P/E is nine.', 'Profit is one and a half billion.', 'Dividend is one dollar.', 'Sales rose a hundredfold.', 'Sales rose threefold.', 'Two thirds of sales come from tape.', 'Half of its sales are abroad.',
    'It has zero debt.', 'It holds for sixty days.', 'It uses five years of prices.', 'It holds for two weeks.', 'It took one year.', 'It has fifteen plants.', 'Its debt is double its cash.', 'It pays twice what it did.',
    'A receita aumentou um terço.', 'A receita caiu para metade.', 'Tem quinze lojas.', 'Demorou três anos.', 'Los ingresos son el doble.', 'La mitad de las ventas.', 'Tardó cinco años.', 'La moitié des ventes.', 'Es dauerte drei Jahre.', 'Die Hälfte des Umsatzes.', 'Il doppio di prima.', 'De helft van de omzet.', 'Выручка выросла вдвое.', '收入增长三倍。', '一半的收入。', '売上高の三分の一。',
  ]) assert.deepEqual(shown(text), ['numbers'], text)
  for (const text of [
    'The first quarter was better.', 'In a quarter, a lot can change.', 'It is one of its two main lines.', 'First, it sells tape.', 'The third quarter was weaker.', 'It sells to a third party.', 'It fell in the first half.', 'It depends on one of them.', 'A year earlier it was lower.', 'The last twelve months were better.', 'It is on the other half of the page.',
    'The company double-checks it.', 'It unfolds over time.', 'Taxes are due.', 'It seized the chance.', 'It was once larger.', 'Tem um novo produto.', 'A média dos dias úteis.', 'Un modèle neuf.', 'Es ist einzig.', 'Das ist wichtig.', 'É importante e aumenta.', 'Стоимость растёт.',
    'Three things stand out.', 'It has two classes of shares.', 'It reports four times a year.', 'It shows a percentage of sales.', 'The figures are in millions of dollars.', 'It keeps more of every dollar it sells.', 'One of the two is larger.', 'The second half of the year is stronger.', 'It reports in millions.',
    'São duas partes.', 'Publica contas quatro vezes por ano.', 'Son dos partes.', 'Il y a deux parties.', 'Es gibt zwei Teile.', 'Sono due parti.',
  ]) assert.deepEqual(shown(text), [text], text)
  // A name keeps its words, whole or from its start.
  each(['Five Below sells toys.', 'Five Below, Inc. sells toys.'], asWritten, ['Five Below, Inc.', 'FIVE'])
  each(['It has five hundred stores.', 'Five years passed.'], () => ['numbers'], ['Five Below, Inc.', 'FIVE'])
})

test('the multiple in the name of a fund is written with the whole name alone', () => {
  const fund = ['Example Daily Semiconductor Bull 3X Shares', 'EXBL', '1.5X Example Fund', 'EXHF']
  for (const text of ['Example Daily Semiconductor Bull 3X Shares follows an index.', '1.5X Example Fund follows an index.', 'EXBL is a fund.']) assert.deepEqual(shown(text, fund), [text], text)
  for (const text of ['Its sales grew 3X last year.', 'Debt is 1.5X its cash.', 'It is 3x larger.']) assert.deepEqual(shown(text, fund), ['numbers'], text)
})

test('a count that no tool stated is not written', () => {
  for (const text of ['It looks 20 days ahead.', 'It makes 8 tests.', 'It covers 7 stocks.']) assert.deepEqual(told(text, new Set()), ['numbers'], text)
})
