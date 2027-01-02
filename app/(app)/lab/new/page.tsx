import { redirect } from 'next/navigation'
import Problem from '@/components/model-lab/Problem'
import AskPage from '@/components/model-lab/question/ask/AskPage'
import { load } from '@/lib/model-lab/context'
import { OWN_START } from '@/lib/model-lab/draft-link'
import { labHref } from '@/lib/model-lab/ia'
import { coinsOf, questionContext } from '@/lib/model-lab/question/server'
import type { AskBody } from '@/lib/model-lab/question/types'
import { isUuid } from '@/lib/model-lab/validate'
import { surfaceMetadata } from '@/lib/surface-access'

export const dynamic = 'force-dynamic'
type Search = Record<string, string | string[] | undefined>
const one = (value: string | string[] | undefined) => (typeof value === 'string' && value ? value : null)

export async function generateMetadata() {
  return surfaceMetadata('/lab/new', { title: 'Ask' })
}

/** Where the address says that the question begins: a starter, or a run to try again. The question itself stays in the tab (`draft.ts`). */
function beginning(query: Search): AskBody | null {
  const start = one(query.start)
  if (start && /^[a-z_]{1,64}$/.test(start)) return { question: null, from: { starter: start }, dropped: [], typed: null, moves: [{ do: 'starter', starter: start }] }
  const from = one(query.from)
  const version = Number(one(query.version) ?? 1)
  if (from && isUuid(from) && Number.isInteger(version) && version > 0) return { question: null, from: { test_id: from, version }, dropped: [], typed: null, moves: [] }
  return null
}

/** The form for money was at this address: what only that form reads goes to its own address, a prepared test too. */
function formAddress(query: Search): string | null {
  if (query.from !== 'link' && ![...OWN_START, 'step'].some((name) => query[name] !== undefined)) return null
  return `/lab/new/money?${new URLSearchParams(Object.entries(query).flatMap(([name, value]) => [value].flat().flatMap((one) => (one === undefined ? [] : [[name, one]]))))}`
}

/** `/lab/new`: one page to ask about anything the Lab has. The server writes the question; the page sends a change and draws what comes back. */
export default async function NewQuestionPage({ searchParams }: { searchParams: Promise<Search> }) {
  const query = await searchParams
  const form = formAddress(query)
  if (form) redirect(form)
  const { api, viewer } = await questionContext()
  const start = await load(() => api.start())
  if (!start.ok) return <Problem error={start.error} back={{ href: labHref.home(), label: 'Model Lab' }} />
  const first = beginning(query)
  return <AskPage key={JSON.stringify(first)} start={start.data} first={first} coins={coinsOf(viewer)} data={start.data.data.to} />
}
