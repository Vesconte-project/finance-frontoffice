'use client'

import { Suspense, use, useState } from 'react'
import { BareSelect } from '@/components/ui/Select'

const never = new Promise<never>(() => {})
/** What makes the part wait again: React hides the list, which stays in the page, and shows it when the wait is over. */
const Waits = ({ on }: { on: boolean }) => { if (on) use(never); return null }

/** A list in a part that can be hidden and shown again, and a button that changes its value (e2e/early-choice.spec.ts). */
export default function ListInAPart() {
  const [value, setValue] = useState('a'), [waits, setWaits] = useState(false), [told, setTold] = useState<readonly string[]>([])
  return (
    <>
      <button type="button" onClick={() => setValue('c')}>Take c</button>
      <button type="button" onClick={() => setWaits(!waits)}>{waits ? 'Show' : 'Hide'}</button>
      <output>{told.join(' ')}</output>
      <Suspense fallback={<p>Waits</p>}>
        <Waits on={waits} />
        <BareSelect aria-label="Letter" value={value} onChange={(event) => { setValue(event.target.value); setTold([...told, event.target.value]) }}>
          {['a', 'b', 'c'].map((key) => <option key={key}>{key}</option>)}
        </BareSelect>
      </Suspense>
    </>
  )
}
