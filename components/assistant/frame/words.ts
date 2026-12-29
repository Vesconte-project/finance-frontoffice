import type { Counted } from '../../../lib/assistant/counted'

/*
 * The words the answer reader knows, in the languages readers write in. Each constant is the
 * source of a case-insensitive, Unicode regular expression.
 */

const any = (...words: string[]) => `(?:${words.join('|')})`
const word = (...words: string[]) => String.raw`(?<![\p{L}\p{N}])${any(...words)}(?![\p{L}\p{N}])`

const SCALE = [
  String.raw`(?:m|b|tr|quadr)il(?:li(?:on|ard)|l[oó]n|h[oõã]|i[aoãõ]|[jy][ao])\p{L}*`,
  'hundreds?', 'thousands?', 'dozens?', 'mil', 'mille', 'mila', 'milliers?', 'tausend', 'duizend', 'hundert', 'honderd', 'lakh', 'crore',
  'mn', 'mln', 'mld', 'mrd', 'mds?', 'mio', 'mm', 'bn', 'bln', 'bio', 'tn', 'trn', 'tsd',
  String.raw`мил\p{L}*`, 'млн', 'млрд', String.raw`тыс\p{L}*`, String.raw`مليون\p{L}*`, String.raw`مليار\p{L}*`, 'ألف', 'लाख', 'करोड़',
]
const PERCENT = [
  String.raw`p(?:er|or|our|ro)\s*ci?ent[oa]?`, String.raw`(?:per|por|pro|pour)[cz]ent\p{L}*`, 'pct', 'pp', 'pb', 'bps?', String.raw`basis\s*p\p{L}+`,
  'pontos', 'puntos', 'punti', 'punten', String.raw`процент\p{L}*`, 'بالمئة', 'المئة',
]
const TIMES = ['x', 'times', 'fold', 'vezes', 'veces', 'fois', 'mal', 'volte', 'keer']
const CURRENCY = [
  String.raw`d[oó]ll?ar\p{L}*`, 'euros?', 'cents?', 'centavos', 'c[eêé]ntimos', 'centimes', 'pence', 'pounds?', 'libras?', String.raw`sterlin\p{L}*`, 'pfund',
  'yens?', 'yuans?', 'renminbi', 'francs?', 'francos?', 'franken', 'franchi', 'reais', 'rupees?', 'rupias?', String.raw`kron\p{L}+`, 'kr',
  'usd', 'eur', 'gbp', 'jpy', 'cny', 'rmb', 'chf', 'cad', 'aud', 'hkd', 'inr', 'krw', 'brl', 'mxn', 'sek', 'nok', 'dkk', 'sgd', 'twd',
]
const UNSPACED = any(
  '[%‰٪]', String.raw`\p{Sc}`, '[×÷]', '[十百千万萬亿億兆만억조천배倍]', '[元円圆圓원]', '美元', '[欧歐日港]元', '英[镑鎊]', '人民[币幣]',
  'ドル', 'ユーロ', 'ポンド', '달러', '유로', 'パーセント', '퍼센트', 'ポイント',
)

/** A currency, a scale, a percent or a multiplier. */
export const AMOUNT = any(word(...SCALE, ...PERCENT, ...TIMES, ...CURRENCY), UNSPACED)
/** The same after a value, where a single letter is enough. */
export const AMOUNT_AFTER = any(word('[kmbt]', String.raw`points?(?!\s+(?:to|at|out)\b)`), AMOUNT)
/** What may stand between a value and its scale. */
export const LINK = word('in', 'of', 'us', 'em', 'en', 'de', 'di', 'في')
export const NEGATIVE = any(word(String.raw`negativ\p{L}*`, String.raw`négati\p{L}*`), '[负負]', 'マイナス', '마이너스')
export const MINUS = any(word('minus', 'min', String.raw`(?<!(?:pelo|al|ao|lo|ou|o) )menos`, '(?<!(?:au|du|ou) )moins', 'meno'), NEGATIVE)

const SPELLED_ONE = ['an?', 'one', 'uma?', 'una?', 'uno', 'une', 'eine?r?', 'een', 'half an?', 'meio', 'medio', 'один', 'одну']
/** From two to ten: ordinary words where they count things, as in `two classes of shares`. */
const FEW = [
  'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'dois', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez',
  'tres', 'cuatro', 'siete', 'ocho', 'nueve', 'diez', 'deux', 'trois', 'quatre', 'cinq', 'huit', 'dix', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'zehn',
  'tre', 'quattro', 'cinque', 'sette', 'dieci', 'twee', 'drie', 'vijf', 'zes', 'zeven', 'negen', 'tien', String.raw`(?:дв[ае]|три|четыр|пят|шест|сем|восем|девят|десят)(?:ь|е|и)?`,
]
/** The same, but another word too: a number only before what it counts. */
const FEW_TOO = ['sept', 'neuf', 'neun', 'otto', 'sei', 'due', 'dos(?= (?:años|días|mil|cientos))']
/** Above ten, and none: a number wherever it stands, but for the last twelve months. */
const MANY = [
  'zero', 'eleven', 'twelve(?! months)', '(?<!(?:last|past|trailing|the) )twelve', '(?:thir|four|fif|six|seven|eigh|nine)teen', String.raw`(?:twen|thir|for|fif|six|seven|eigh|nine)ty`, 'dozen', 'hundred', 'thousand',
  'onze', 'doze', 'treze', '(?:qua|ca)torze', 'quinze', 'dez[ae]s?se(?:is|te)', 'dezoito', 'deza?nove', 'dezenove', 'vinte', 'trinta', 'quarenta', 'cin[qc]uenta', 'se(?:s?s|t)enta', 'oitenta', 'noventa', 'cem', 'cento', String.raw`\p{L}{3,}[cz]ent[oa]s`,
  'doce', 'trece', 'quince', String.raw`dieci(?:séis|siete|ocho|nueve)`, String.raw`veint(?:e|i\p{L}+)`, 'treinta', 'cuarenta', 'ochenta', 'cien', 'ciento', 'quinientos',
  'douze', 'treize', 'vingts?', 'trente', '(?:quar|cinqu|soix)ante', 'zwölf', String.raw`\p{L}{3,}zehn`, String.raw`\p{L}*(?:zwan|drei|vier|fünf|sech|sieb|acht|neun)(?:zig|ßig)`, String.raw`\p{L}+hundert`,
  '(?:un|do|tre|quattor|quin|se)dici', 'dicias?sette', 'dici(?:otto|annove)', 'venti', '(?:tren|quaran|cinquan|sessan|settan|ottan|novan)ta',
  'twaalf', '(?:der|veer|vijf|zes|zeven|ach|negen)tien', String.raw`\p{L}*(?:twin|der|veer|vijf|zes|zeven|tach|negen)tig`, String.raw`\p{L}+(?:надцат|дцат|десят)\p{L}*`, 'сорок',
]
const SPELLED_NUMBER = [...FEW, ...FEW_TOO, ...MANY, 'several', 'dozens', 'mil', 'cents?', 'mille', String.raw`\p{L}*(?:hundert|tausend|cento|honderd|duizend)`, 'сто']
const SCALE_WORD = [String.raw`(?:m|b|tr|quadr)il(?:li(?:on|ard)|l[oó]n|h[oõã]|i[aoãõ]|[jy][ao])\p{L}*`, 'hundred', 'thousand', 'tausend', 'duizend', 'mila', 'mille', 'mil', String.raw`(?:миллион|миллиард|тысяч)\p{L}*`]
const PERCENT_WORD = ['per ?cent', 'percentage points?', 'por cento', 'por ciento', 'pour ?cent', 'per cento', 'prozent', 'procent', String.raw`prozentpunkte\p{L}*`, 'pontos percentuais', 'puntos porcentuales', String.raw`процент\p{L}*`]
const TIMES_WORD = String.raw`(?:times|fold|vezes|veces|fois|mal|volte|keer)(?!\s+(?:an?|per|each|every|por|al?|ao|par|im|pro|all)(?!\p{L}))`
const TIME_WORD = [
  'days?', 'sessions?', 'weeks?', 'months?', 'quarters?', 'years?', 'decades?', 'd[ií]as?', 'semanas?', 'm[eê]s(?:es)?', 'a[nñ]os?', 'trimestres?', 'jours?', 'semaines?', 'mois', 'ans', 'années?',
  'tagen?', 'wochen?', 'monaten?', 'quartalen?', 'jahren?', 'giorn[oi]', 'settiman[ae]', 'mes[ei]', 'anni', 'dagen', 'weken', 'maanden', 'jaar', 'jaren', String.raw`(?:дн|недел|месяц|год)\p{L}*`, 'лет',
]
const GAP = String.raw`[\s-]+(?:(?:and|or|to|of|e|y|et|und|en|ou|o|de|di|a|half)[\s-]+)*`
/** After a part such as `a third`, what makes it one of an amount. */
const OF_IT = String.raw`(?=\s*(?:$|\p{P}|(?:of|higher|lower|more|less|larger|smaller|bigger|above|below|than|to|from|as|since|over|now|last|this|in)(?!\p{L})))`
/**
 * A number, a part or a change of size written in words, such as `thirty percent`, `sixty days`, `a third higher`
 * or `tripled`. Small numbers that count things (`three things`, `four times a year`) are ordinary words.
 */
export const IN_WORDS = any(
  word(...MANY),
  word(String.raw`${any(...SPELLED_NUMBER)}(?:${GAP}${any(...SPELLED_NUMBER)})*${GAP}${any(...SCALE_WORD, ...PERCENT_WORD, ...CURRENCY, TIMES_WORD)}`),
  word(String.raw`${any(...SPELLED_ONE)}${GAP}${any(...SCALE_WORD, ...PERCENT_WORD)}`, String.raw`one[\s-]${any(...CURRENCY)}`),
  word(String.raw`(?<!\bin\s)(?:tens|hundreds|thousands|millions|billions|trillions)\s+of\s+${any(...SCALE_WORD, ...CURRENCY)}`),
  // A length of time, or how many stocks and tests.
  word(String.raw`${any(...FEW, ...FEW_TOO)}[\s-]+(?:(?:trading|full|whole|straight|more)[\s-]+)?${any(...TIME_WORD, 'stocks', 'tests', 'testes', 'pruebas')}`, String.raw`one (?:(?:trading|full|whole) )?(?:day|week|month|quarter|year)(?! (?:earlier|later|before|after|ago))`),
  // A small number that says how much: nothing follows it that it counts.
  String.raw`(?<!(?<!\p{L})(?:the|these|those|both|all|os|as|los|las|les|des|die|der|i|le|de) )${word(...FEW)}(?=\s*(?:$|[.,;:!?)]))`,
  word(String.raw`${any('one', ...FEW)} (?:and an? (?:half|third|quarter)|point \p{L}+)`),
  // A part of a whole.
  String.raw`(?<!(?<!\p{L})(?:first|second|latter|former|last|other|early|late|each|this|that|\uE000)[\s-])${word('half')}(?![\s-]years?(?!\p{L}))`,
  word(String.raw`(?:an?|one)[\s-](?:third|fourth|(?:fif|six|seven|eigh|nin|ten)th)`) + OF_IT,
  word(String.raw`${any(...FEW)}[\s-](?:third|fourth|(?:fif|six|seven|eigh|nin|ten)th)s`, String.raw`(?:by|to|about|nearly|almost|roughly|over|under) an? quarter`, 'an? quarter (?:higher|lower|more|less|larger|smaller|of (?:its|the|all|sales|revenue))'),
  word(
    '(?:um|un) (?:ter[cç]io|terço|tiers|terzo)', 'metade', 'mitad', 'moitié', 'hälfte', 'metà', 'helft', String.raw`(?:ein|zwei|drei)\s?(?:drittel|viertel)\p{L}*`, '(?:een|twee) derde', String.raw`половин\p{L}*`, 'треть',
    '(?:por|em|en|de|di|um) (?:um|un|ein) (?:quarto|cuarto|quart|viertel)(?! trimestre)',
  ),
  // A multiple, or a change by one.
  word(
    String.raw`(?!(?:mani|un|en|scaf|blind|bill)fold(?!\p{L}))\p{L}+fold`, String.raw`(?:double|triple|quadruple)(?![\s-](?:check|net|count|tax|class|trouble|entry)\p{L}*)`, String.raw`(?:twice|thrice)(?=\s+(?!(?:an?|per|each|every|in)(?!\p{L}))\p{L})`,
    'doubl(?:ed|es|ing)', 'tripl(?:ed|es|ing)', 'quadrupl(?:ed|es|ing)', 'halv(?:ed|ing)',
    'dobr(?:o|ou|aram|ado)', '(?:du|tri|quadru)plic(?:ou|aram|ado|ó|aron)', 'dobl(?:e|ó|aron|ado)', 'triplo', String.raw`(?:doublé|triplé|quadruplé)e?s?`, String.raw`(?:verdoppel|verdreifach|vervierfach|halbier)t\p{L}*`, String.raw`(?:doppelt|dreifach|vierfach)\p{L}*`,
    String.raw`(?:raddoppi|triplic|quadruplic|dimezz)at[oaei]`, 'doppio', '(?:verdubbel|verdrievoudig|gehalveer)de?n?', 'dubbele?', String.raw`(?:удво|утро)ил\p{L}*`, 'вдвое', 'втрое',
  ),
  '翻[倍番]', '倍增', '百分之', '分之', '分の[一二三四五六七八九]', '一半', '半分', '절반', '[두세네] 배', '[一二三四五六七八九两兩][一二三四五六七八九十百千]*(?:成|倍|[万萬亿億兆])', String.raw`(?<!\p{L})[일이삼사오육칠팔구십백천]+\s?(?:억|조|퍼센트)`,
)

/** Each month by its number, by its names. */
export const MONTHS = [
  ['january', 'janeiro', 'enero', 'janvier', 'januar', 'januari', 'gennaio', 'jan'],
  ['february', 'fevereiro', 'febrero', 'février', 'februar', 'februari', 'febbraio', 'feb'],
  ['march', 'março', 'marzo', 'mars', 'märz', 'maart', 'mar'],
  ['april', 'abril', 'avril', 'aprile', 'apr'],
  ['may', 'maio', 'mayo', 'mai', 'maggio', 'mei'],
  ['june', 'junho', 'junio', 'juin', 'juni', 'giugno', 'jun'],
  ['july', 'julho', 'julio', 'juillet', 'juli', 'luglio', 'jul'],
  ['august', 'agosto', 'août', 'augustus', 'aug'],
  ['september', 'setembro', 'septiembre', 'septembre', 'settembre', 'sept?'],
  ['october', 'outubro', 'octubre', 'octobre', 'oktober', 'ottobre', 'oct'],
  ['november', 'novembro', 'noviembre', 'novembre', 'nov'],
  ['december', 'dezembro', 'diciembre', 'décembre', 'dezember', 'dicembre', 'dec'],
].map((names) => String.raw`${word(...names)}\.?`)

export const QUARTER = any('trimestre', 'quarter', 'quartal', 'kwartaal')
export const OF = any('of', 'de', 'del', 'do', 'di', "d'", 'des')

/** Words that make the year after them a period, whatever follows. */
export const YEAR_NAME = any(
  word('fiscal', 'year', 'calendar', 'since', 'during', 'ano', 'exercício', 'desde', 'durante', 'año', 'ejercicio', 'année', 'exercice', 'depuis', 'pendant',
    'jahr', 'geschäftsjahr', 'seit', 'während', 'anno', 'esercizio', 'dal', 'jaar', 'boekjaar', 'sinds', 'عام', 'سنة'),
  ...MONTHS,
)
export const YEAR_SIGN = any('年', '년', String.raw`год\p{L}*`, String.raw`г\.`)
export const IN = word('in', 'em', 'en', 'im', 'nel', 'no', 'в', 'في')
/** Words between two years. */
const JOIN = word('and', 'or', 'to', 'vs', 'e', 'ou', 'a', 'para', 'y', 'o', 'et', 'à', 'und', 'oder', 'bis', 'en', 'tot')
export const AND = any('[-–—/,&]', JOIN)
/** Words that may lead to a year; the year must then end there. */
export const BEFORE_YEAR = word(
  'in', 'for', 'from', 'between', 'until', 'till', '(?<!(?:more|less|fewer) )than', 'against', 'vs', 'versus', 'and', 'or', 'the', 'late', 'early', 'mid',
  '(?:compared|relative|close|similar) (?:to|with)', '(?:end|start|beginning|half|quarter|rest|part|months|that|those|levels?|results?) of',
  'entre', 'zwischen', 'tussen', 'tra', 'em', '(?<!(?:mais|menos|más|plus|moins|più|meno) )d[eio]', 'para', 'por', 'com', 'contra', 'até', 'ou', 'e', 'o', 'a',
  'en', 'del', 'hasta', 'con', 'el', 'y', 'fin', 'pour', 'avec', 'contre', 'et', 'à',
  'im', 'für', 'von', 'gegenüber', 'bis', '(?<!(?:mehr|weniger) )als', 'und', 'nel', 'il', 'per', 'van', 'voor', 'tot', '(?<!(?:meer|minder) )dan', 'в',
)
/** Words that may follow a year. */
export const AFTER_YEAR = word(
  'and', 'or', 'but', 'to', 'was', 'were', 'is', 'are', 'has', 'had', 'as', 'at', 'on', 'than', 'versus', 'vs', 'while', 'when', 'because', 'after', 'before',
  'it', 'its', 'that', 'which', 'the', 'a', 'an', 'in', 'for', 'from', 'by', 'with', 'annual', 'results?', 'levels?', 'filing', 'report',
  'e', 'ou', 'mas', 'foi', 'foram', 'era', 'é', 'está', 'com', 'para', 'por', 'porque', 'que', 'o', 'os', 'as', 'um', 'uma', 'se', 'ao', 'à', 'do', 'da', 'de', 'em', 'no', 'na', 'subiu', 'caiu',
  'y', 'pero', 'fue', 'fueron', 'es', 'el', 'la', 'los', 'las', 'un', 'una', 'con', 'del', 'al', 'en', 'et', 'mais', 'était', 'est', 'le', 'les', 'du', 'des', 'avec', 'pour', 'par', 'au', 'une',
  'und', 'oder', 'aber', 'war', 'waren', 'ist', 'sind', 'lag', 'der', 'die', 'das', 'den', 'ein', 'eine', 'mit', 'für', 'auf', 'im', 'bei', 'als',
  'ma', 'il', 'lo', 'gli', 'i', 'per', 'di', 'della', 'maar', 'zijn', 'het', 'een', 'met', 'voor', 'op', 'van',
)

/** Short forms whose full stop does not end a sentence, such as `Inc.`, `vs.` and `U.S.`. */
export const SHORT_FORM = any(
  word('inc', 'corp', 'cos?', 'ltd', 'plc', 'llc', 'vs', 'approx', 'mr', 'mrs', 'ms', 'dr', 'st', 'jr', 'sr', 'cf', 'ca', 'etc', 'est', 'incl', 'excl', 'fig', 'art', 'vol', 'sra?', 'bzw', 'inkl', 'zzgl', 'evtl', 'env', 'ej', 'ex', 'mio', 'mrd', 'mld', 'mln', 'tsd', 'núm', 'aprox', 'dept', 'ee', 'uu'),
  String.raw`(?<![\p{L}\p{N}-])\p{L}`,
) + String.raw`\.`

/** One count, or several joined by words, commas or a hyphen, such as `5, 10 or 20`. A comma without a space is a decimal. */
export const COUNTS = String.raw`\d{1,4}(?:(?:\s*,\s+(?:${JOIN}\s+)?|\s*[-–]\s*|\s+${JOIN}\s+)\d{1,4})*`
const ending = (...words: string[]) => String.raw`${any(...words)}(?![\p{L}\p{N}])`
/** What stands right after a count, by what it counts. */
export const COUNTED: Record<Counted, string> = {
  days: any(ending(String.raw`(?:trading[\s-])?(?:days?|sessions?)`, 'd[ií]as?', 'jours?', 'tage?n?', 'giorn[oi]', 'dag(?:en)?', 'день', 'дн(?:я|ей)', 'يوم', 'أيام'), '(?:个|個)?(?:交易)?[日天]', '(?:거래)?일'),
  months: any(ending('months?', 'm[eê]s(?:es)?', 'mois', 'monate?n?', 'mes[ei]', 'maand(?:en)?', String.raw`месяц\p{L}*`, 'شهر', 'أشهر'), '(?:个|個|か|ヶ|カ)月', '개월'),
  years: any(ending('years?', 'anos?', 'años?', 'ans?', 'années?', 'jahre?n?', 'ann[oi]', 'jaar', 'jaren', 'год[а]?', 'лет', 'سنة', 'سنوات'), '年', '년'),
  stocks: any(ending('stocks?', 'compan(?:y|ies)', 'a[cç](?:ão|ões)', 'empresas?', 'acci(?:ón|ones)', 'actions?', 'aktien?', 'azion[ei]', 'aande(?:el|len)', String.raw`акци\p{L}*`), '(?:只|隻)?股票', '銘柄', '종목'),
  tests: any(ending('tests?', 'testes?', 'pruebas?', 'essais?', 'prov[ae]', String.raw`тест\p{L}*`), '(?:个|個|次)?[测測][试試]', '(?:件の)?テスト', '(?:개의\\s)?테스트'),
}
