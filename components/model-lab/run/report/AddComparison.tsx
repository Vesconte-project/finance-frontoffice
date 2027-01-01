'use client'

import { useId, useRef, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import styles from '@/components/stocks/DisplayCurrencySelect.module.css'
import { withChoice } from '@/lib/model-lab/run-view'
import StockPicker from '../../StockPicker'
import { useChoose, useRunAddress } from './RunViewRegion'

/** One more fund or stock beside the run: chosen from the listings, held in the address. */
export default function AddComparison() {
  const [open, setOpen] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const address = useRunAddress()
  const choose = useChoose()
  return (
    <>
      <button ref={opener} type="button" className={buttonClass({ variant: 'secondary', size: 'sm' })} aria-haspopup="dialog" onClick={() => setOpen(true)} data-add-comparison="">Add another</button>
      <Dialog open={open} onClose={() => setOpen(false)} labelledBy={titleId} returnFocusRef={opener} className={styles.dialog}>
        <div className={styles.panel}>
          <div className={styles.head}><h2 id={titleId} className={styles.title}>Compare with</h2></div>
          {open ? (
            <StockPicker
              value={[]}
              max={1}
              label="A fund or a stock"
              emptyCopy={null}
              onChange={([symbol]) => {
                if (!symbol) return
                setOpen(false)
                choose('against', withChoice(address, { against: symbol }))
              }}
            />
          ) : null}
        </div>
      </Dialog>
    </>
  )
}
