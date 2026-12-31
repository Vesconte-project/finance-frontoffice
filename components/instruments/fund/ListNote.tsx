import Link from 'next/link'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { FundList, FundMap, SeenThrough } from '@/lib/instruments/fund'
import styles from './ListNote.module.css'

const share = (value: number) => formatInstrumentValue(value, { kind: 'percent', part: true })

/** The contracts a list leaves out, and how much of the fund they stand for. */
const contractsNote = ({ count, share: part }: NonNullable<FundList['contracts']>) =>
  `Not shown: ${count.toLocaleString('en-US')} ${count === 1 ? 'contract' : 'contracts'}, ${part === null ? `${count === 1 ? 'size' : 'total size'} unknown` : `${share(part)} of the fund`}.`

/** From this part of the fund on, what stands apart has its weight said. In percent. */
const SAID_FROM = 0.1
/** What a fund that an index is seen through owns and the filing does not call a share, with its contracts. */
function apartNote({ contracts, through }: FundList): string | null {
  const others = through?.others, said = [
    others ? `${others.count.toLocaleString('en-US')} ${others.count === 1 ? 'holding' : 'holdings'} the filing does not call ${others.count === 1 ? 'a share' : 'shares'}${others.share >= SAID_FROM ? ` (${share(others.share)} of the fund)` : ''}` : null,
    contracts ? `${contracts.count.toLocaleString('en-US')} ${contracts.count === 1 ? 'contract' : 'contracts'}${contracts.share !== null && contracts.share >= SAID_FROM ? ` (${share(contracts.share)} of the fund)` : contracts.share === null ? ' (size unknown)' : ''}` : null,
  ].filter(Boolean)
  return said.length ? `Not shown: ${said.join(' and ')}.` : null
}

/** The fund by its code, to its page. */
export const FundLink = ({ code, href }: { code: string; href: string }) => <Link prefetch={false} href={href} className={styles.fund}>{code}</Link>

/** Whose list a block of an index is drawn from, and its day, beside the block's title. With `days` the block has more days than that one: it is the `latest`, or the last that could be drawn (`to`). */
export function HeldBy({ list: { date, old, through }, days }: { list: FundList; days?: 'latest' | 'to' }) {
  if (!through) return null
  const { code, href } = through
  return <>Held by {href ? <FundLink code={code} href={href} /> : code}{days === 'latest' ? ', latest list ' : days ? ', lists to ' : ' on '}<time dateTime={date}>{formatInstrumentDate(date)}</time>{old ? ', more than 12 months ago' : null}</>
}

/** In place of the drawing of a list whose filing calls no line a share. */
export const Unsaid = ({ date }: { date: string }) => <p className={styles.unsaid}>The filing of <time dateTime={date}>{formatInstrumentDate(date)}</time> does not say which lines are shares.</p>

/** The days a block goes without, for its note. */
export const leftOut = (days: readonly string[]) => `Left out, as the filing does not say which lines are shares: ${days.map((day) => formatInstrumentDate(day)).join('; ')}.`

/** Said once on each tab of an index. */
export const NotOfficial = ({ code, name }: SeenThrough) => <>{code} is {name ? `the ${name}, ` : ''}a fund that follows this index. This is not the official list of the index. </>

/**
 * The day a list of holdings describes, with the filing it comes from, and what it leaves out when that
 * matters. For the foot of every block drawn from it. On the page of an index the day stands at the head (`HeldBy`).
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
  const { date, source, url, old, contracts: left, through } = list, filing = url ? <a href={url} target="_blank" rel="noreferrer">{source}</a> : source
  return (
    <>
      {through
        ? <>From {filing}{through.published ? <>, public since <time dateTime={through.published}>{formatInstrumentDate(through.published)}</time></> : null}.</>
        : <>{old ? 'No newer list than' : 'As of'} <time dateTime={date}>{formatInstrumentDate(date)}</time>, from {filing}.</>}
      {countries ? ' Countries are those in the filing, not always where a company does business.' : null}
      {issuer ? ` Bond issuer: ${issuer}.` : null}
      {smaller ? ` ${smaller.toLocaleString('en-US')} smaller ${smaller === 1 ? 'issuer is' : 'issuers are'} drawn with the others.` : null}
      {owed ? ` Not drawn: what the fund owes, ${share(owed)} of its size.` : null}
      {through ? (contracts && apartNote(list) ? ` ${apartNote(list)}` : null) : contracts && left ? ` ${contractsNote(left)}` : null}
    </>
  )
}
