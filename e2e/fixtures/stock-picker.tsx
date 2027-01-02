'use client'

import { useState } from 'react'
import StockPicker from '@/components/model-lab/StockPicker'

/** The stock picker with the list it fills, which is its page's. */
export default function StockPickerAlone({ chosen = [], max }: { chosen?: string[]; max?: number }) {
  const [value, setValue] = useState<readonly string[]>(chosen)
  return <StockPicker value={value} onChange={setValue} max={max} />
}
