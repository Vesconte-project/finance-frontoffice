import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { FundList } from '@/lib/instruments/fund'

/**
 * The day a list of holdings describes, with the filing it comes from, and what it leaves out when that
 * matters. For the foot of every block drawn from it.
 */
export default function ListNote({ list, contracts = false }: { list: FundList; /** Say the contracts here: once on a tab. */ contracts?: boolean }) {
  const { date, source, url, old, contracts: left } = list
  return (
    <>
      {old ? 'No newer list than' : 'As of'} <time dateTime={date}>{formatInstrumentDate(date)}</time>, from {url ? <a href={url} target="_blank" rel="noreferrer">{source}</a> : source}.
      {contracts && left ? ` Not shown: ${left.count.toLocaleString('en-US')} ${left.count === 1 ? 'contract' : 'contracts'} that ${left.count === 1 ? 'follows' : 'follow'} prices, ${left.share === null ? 'size not known' : `worth ${formatInstrumentValue(left.share, { kind: 'percent' })} of the fund`}.` : null}
    </>
  )
}
