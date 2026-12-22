'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { RankingCompany } from '@/lib/ranking-company'
import type { CompanyRead } from './CompanyCard'

/** Cards read on this visit, by symbol: one request per company, whatever the reader opens again. */
export function useCompanies() {
  const [reads, setReads] = useState<Readonly<Record<string, CompanyRead>>>({})
  const asked = useRef(new Set<string>())
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const read = useCallback(async (symbol: string): Promise<CompanyRead | null> => {
    if (asked.current.has(symbol)) return null
    asked.current.add(symbol)
    const keep = (value: CompanyRead) => {
      if (alive.current) setReads((current) => ({ ...current, [symbol]: value }))
      return value
    }
    keep({ status: 'loading' })
    try {
      const response = await fetch(`/api/stocks/${encodeURIComponent(symbol)}/card`)
      if (!response.ok) throw new Error(String(response.status))
      return keep({ status: 'ok', company: (await response.json()) as RankingCompany })
    } catch {
      asked.current.delete(symbol)
      return keep({ status: 'failed' })
    }
  }, [])

  return { reads, read }
}
