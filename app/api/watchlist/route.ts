import { NextResponse } from 'next/server'
import { personalFailure } from '@/lib/personal-server'
import { getViewerUserId } from '@/lib/auth'
import { fromElsewhere } from '@/lib/own-page'
import { addTickerToWatchlist, removeTickerFromWatchlist } from '@/lib/watchlist'

function parseTickerFromBody(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null
  if (Object.keys(body).some(key => key !== 'ticker')) return null
  const ticker = (body as { ticker?: unknown }).ticker
  if (typeof ticker !== 'string') return null
  const normalized = ticker.trim().toUpperCase()
  return normalized || null
}

/** `madeAt` tells a list that was read before the change from one that has it: both times are the server's. */
const changed = (ticker: string) =>
  NextResponse.json({ ok: true, ticker, madeAt: new Date().toISOString() }, { headers: { 'Cache-Control': 'private, no-store' } })

const refused = () => NextResponse.json({ error: 'Request refused.' }, { status: 403, headers: { 'Cache-Control': 'private, no-store' } })

export async function POST(request: Request) {
  if (fromElsewhere(request)) return refused()
  const userId = await getViewerUserId()
  if (!userId) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: { 'Cache-Control': 'private, no-store' } })
  }

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 })
  }

  const ticker = parseTickerFromBody(payload)
  if (!ticker) {
    return NextResponse.json({ error: 'Ticker is required.' }, { status: 400 })
  }

  let result
  try {
    result = await addTickerToWatchlist(ticker)
  } catch (error) {
    return personalFailure(error)
  }
  if (!result.ok) {
    return NextResponse.json({ error: 'Failed to add ticker.' }, { status: 500 })
  }

  return changed(ticker)
}

export async function DELETE(request: Request) {
  if (fromElsewhere(request)) return refused()
  const userId = await getViewerUserId()
  if (!userId) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: { 'Cache-Control': 'private, no-store' } })
  }

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 })
  }

  const ticker = parseTickerFromBody(payload)
  if (!ticker) {
    return NextResponse.json({ error: 'Ticker is required.' }, { status: 400 })
  }

  let result
  try {
    result = await removeTickerFromWatchlist(ticker)
  } catch (error) {
    return personalFailure(error)
  }
  if (!result.ok) {
    return NextResponse.json({ error: 'Failed to remove ticker.' }, { status: 500 })
  }

  return changed(ticker)
}
