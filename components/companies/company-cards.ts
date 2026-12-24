import { useEffect, useState } from 'react'
import type { RankingCompany } from '@/lib/ranking-company'
import { retryAfterMs } from '@/lib/retry-policy'

export type CompanyCards = ReturnType<typeof createCompanyCards>
export type CardRead = { status: 'loading' } | { status: 'ready'; company: RankingCompany } | { status: 'failed' }

const LOADING: CardRead = { status: 'loading' }
const FAILED: CardRead = { status: 'failed' }

/**
 * The price and the year of the companies opened on this visit: one request for each. A reader
 * with no account has a number of them an hour; over it nothing more is asked until the answer
 * said it can be, and the card keeps its figures.
 */
export function createCompanyCards() {
  const reads = new Map<string, Promise<CardRead>>()
  const ready = new Map<string, CardRead>()
  let refusedUntil = 0

  async function ask(symbol: string): Promise<CardRead> {
    if (Date.now() < refusedUntil) return FAILED
    try {
      const response = await fetch(`/api/stocks/${encodeURIComponent(symbol)}/card`)
      if (response.status === 429) refusedUntil = Date.now() + (retryAfterMs(response.headers.get('retry-after')) ?? 0)
      if (!response.ok) return FAILED
      return { status: 'ready', company: (await response.json()) as RankingCompany }
    } catch {
      return FAILED
    }
  }

  return {
    known: (symbol: string): CardRead => ready.get(symbol) ?? LOADING,
    read(symbol: string): Promise<CardRead> {
      const running = reads.get(symbol)
      if (running) return running
      const read = ask(symbol).then((answer) => {
        if (answer.status === 'ready') ready.set(symbol, answer)
        // The next time the company is opened it is asked again.
        else reads.delete(symbol)
        return answer
      })
      reads.set(symbol, read)
      return read
    },
  }
}

export function useCompanyCard(cards: CompanyCards, symbol: string): CardRead {
  const [read, setRead] = useState(() => cards.known(symbol))
  useEffect(() => {
    let here = true
    void cards.read(symbol).then((answer) => {
      if (here) setRead(answer)
    })
    return () => {
      here = false
    }
  }, [cards, symbol])
  return read
}
