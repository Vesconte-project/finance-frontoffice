import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { FundList, FundMap } from '@/lib/instruments/fund'

const share = (value: number) => formatInstrumentValue(value, { kind: 'percent', part: true })

/** The contracts a list leaves out, and how much of the fund they stand for, or for how many of them the filing gives no size. */
function contractsNote({ count, exchange, share: part, unsized, currency }: NonNullable<FundList['contracts']>): string {
  const many = (value: number) => `${value.toLocaleString('en-US')} ${value === 1 ? 'contract' : 'contracts'}`
  const what = exchange === count ? `${many(count)} to exchange currencies` : `${many(count)}${exchange ? `, ${exchange.toLocaleString('en-US')} of them to exchange currencies` : ''}`
  const size = part !== null ? `Their size is ${share(part)} of the fund.` : `The filing gives no size${currency ? ` in ${currency}` : ''} for ${unsized === count ? (count === 1 ? 'it' : 'them') : unsized.toLocaleString('en-US')}.`
  return `Not shown: ${what}. ${count === 1 ? size.replace('Their', 'Its') : size}`
}

/**
 * The day a list of holdings describes, with the filing it comes from, and what it leaves out when that
 * matters. For the foot of every block drawn from it.
 */
export default function ListNote({ list, contracts = false, issuer, countries = false, owed = null, smaller = 0 }: {
  list: FundList
  /** Who issued every bond of it, where the names leave it out. */
  issuer?: string
  /** Say the contracts here: once on a tab. */
  contracts?: boolean
  /** The block stands by country, with no other word that says whose countries they are. */
  countries?: boolean
  owed?: FundMap['owed']
  smaller?: FundMap['smaller']
}) {
  const { date, source, url, old, contracts: left } = list
  return (
    <>
      {old ? 'No newer list than' : 'As of'} <time dateTime={date}>{formatInstrumentDate(date)}</time>, from {url ? <a href={url} target="_blank" rel="noreferrer">{source}</a> : source}.
      {countries ? ' Countries are those in the filing, not always where a company does business.' : null}
      {issuer ? ` Bond issuer: ${issuer}.` : null}
      {smaller ? ` ${smaller.toLocaleString('en-US')} smaller ${smaller === 1 ? 'issuer is' : 'issuers are'} drawn with the others.` : null}
      {owed ? ` Not drawn: what the fund owes, ${share(owed)} of its size.` : null}
      {contracts && left ? ` ${contractsNote(left)}` : null}
    </>
  )
}
