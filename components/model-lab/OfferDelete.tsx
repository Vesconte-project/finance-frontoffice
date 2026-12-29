import { Suspense, type ComponentProps } from 'react'
import { readLabRemovals } from '@/lib/model-lab/context'
import DeleteAction from './DeleteAction'

type Props = ComponentProps<typeof DeleteAction>

/** The delete action, for what the backend says it deletes now. A read that fails draws none. */
export default function OfferDelete(props: Props) {
  return <Suspense fallback={null}><Offered {...props} /></Suspense>
}

async function Offered(props: Props) {
  const read = await readLabRemovals()
  return read.ok && read.data.deletable.includes(props.kind) ? <DeleteAction {...props} /> : null
}
