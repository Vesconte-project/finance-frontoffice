/**
 * The currencies as the backend's index sends them: by alphabet, with their real names and other names, no `code` and no `rank`.
 * `MORE_CURRENCIES` are the others it knows from their countries: no page of theirs yet, and more that share a word.
 */
type Row = { id: string; kind: 'currency'; slug: string; name: string; line: string; aliases: string[] }
const rows = (list: ReadonlyArray<readonly [string, string[]]>): Row[] => list.map(([name, aliases]) => {
  const slug = name.toLowerCase().replace(/ /g, '-')
  return { id: `currency:${slug}`, kind: 'currency', slug, name, line: 'Currency', aliases }
})

export const SERVED_CURRENCIES = rows([
  ['Australian dollar', ['AUD', 'A$', 'Aussie', 'Aussie dollar', 'AUD/USD', 'AUDUSD']],
  ['Brazilian real', ['BRL', 'real', 'reais', 'R$', 'USD/BRL', 'USDBRL']],
  ['British pound', ['GBP', '£', 'pound sterling', 'sterling', 'pound', 'cable', 'GBP/USD', 'GBPUSD', 'UK pound']],
  ['Canadian dollar', ['CAD', 'C$', 'loonie', 'USD/CAD', 'USDCAD']],
  ['Chinese yuan', ['CNY', 'yuan', 'renminbi', 'RMB', 'USD/CNY', 'USDCNY', 'Chinese renminbi']],
  ['Czech koruna', ['CZK', 'koruna', 'Czech crown', 'koruna česká', 'USD/CZK', 'EUR/CZK']],
  ['Danish krone', ['DKK', 'Danish crown', 'USD/DKK', 'EUR/DKK', 'dansk krone']],
  ['Euro', ['EUR', '€', 'euro dollar', 'EUR/USD', 'EURUSD', 'single currency']],
  ['Hong Kong dollar', ['HKD', 'HK$', 'USD/HKD', 'USDHKD']],
  ['Hungarian forint', ['HUF', 'forint', 'USD/HUF', 'EUR/HUF']],
  ['Icelandic krona', ['ISK', 'Icelandic crown', 'íslensk króna', 'USD/ISK', 'EUR/ISK']],
  ['Indian rupee', ['INR', 'rupee', '₹', 'USD/INR', 'USDINR']],
  ['Indonesian rupiah', ['IDR', 'rupiah', 'USD/IDR']],
  ['Israeli shekel', ['ILS', 'shekel', 'new shekel', 'NIS', '₪', 'USD/ILS']],
  ['Japanese yen', ['JPY', '¥', 'yen', 'USD/JPY', 'USDJPY', 'dollar yen']],
  ['Malaysian ringgit', ['MYR', 'ringgit', 'USD/MYR']],
  ['Mexican peso', ['MXN', 'peso mexicano', 'USD/MXN', 'USDMXN']],
  ['New Zealand dollar', ['NZD', 'NZ$', 'kiwi', 'kiwi dollar', 'NZD/USD', 'NZDUSD']],
  ['Norwegian krone', ['NOK', 'Norwegian crown', 'USD/NOK', 'EUR/NOK', 'norsk krone']],
  ['Philippine peso', ['PHP', 'Filipino peso', '₱', 'USD/PHP']],
  ['Polish zloty', ['PLN', 'zloty', 'złoty', 'USD/PLN', 'EUR/PLN']],
  ['Romanian leu', ['RON', 'leu', 'leu românesc', 'USD/RON', 'EUR/RON']],
  ['Singapore dollar', ['SGD', 'S$', 'USD/SGD', 'USDSGD']],
  ['South African rand', ['ZAR', 'rand', 'USD/ZAR', 'USDZAR']],
  ['South Korean won', ['KRW', 'won', '₩', 'Korean won', 'USD/KRW', 'USDKRW']],
  ['Swedish krona', ['SEK', 'Swedish crown', 'USD/SEK', 'EUR/SEK', 'svensk krona']],
  ['Swiss franc', ['CHF', 'franc', 'Swissie', 'USD/CHF', 'USDCHF', 'EUR/CHF']],
  ['Taiwan dollar', ['TWD', 'New Taiwan dollar', 'NT$', 'NT dollar', 'USD/TWD']],
  ['Thai baht', ['THB', 'baht', '฿', 'USD/THB']],
  ['Turkish lira', ['TRY', 'lira', '₺', 'Türk lirası', 'USD/TRY', 'USDTRY']],
  ['US dollar', ['dollar', 'greenback', 'USD', 'US$', 'American dollar']],
])

export const MORE_CURRENCIES = rows([
  ['Albanian lek', ['ALL']], ['Algerian dinar', ['DZD']], ['Argentine peso', ['ARS']], ['Bosnian convertible mark', ['BAM']],
  ['Brunei dollar', ['BND']], ['Chilean peso', ['CLP']], ['Colombian peso', ['COP']], ['Egyptian pound', ['EGP']],
  ['Kazakhstani tenge', ['KZT']], ['Kuwaiti dinar', ['KWD']], ['Macedonian denar', ['MKD']], ['Mauritian rupee', ['MUR']],
  ['Moroccan dirham', ['MAD']], ['Nigerian naira', ['NGN']], ['Omani rial', ['OMR']], ['Pakistani rupee', ['PKR']],
  ['Peruvian sol', ['PEN']], ['Qatari riyal', ['QAR']], ['Russian rouble', ['RUB']], ['Saudi riyal', ['SAR']],
  ['Serbian dinar', ['RSD']], ['Sri Lankan rupee', ['LKR']], ['Trinidad and Tobago dollar', ['TTD']], ['UAE dirham', ['AED']],
  ['Ukrainian hryvnia', ['UAH']], ['Uruguayan peso', ['UYU']], ['Vietnamese dong', ['VND']],
])
