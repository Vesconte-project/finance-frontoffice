'use client'

import { createContext, useContext, type ReactNode } from 'react'
import BeingBuilt, { BeingBuiltCell, BeingBuiltHead } from '@/components/ui/BeingBuilt'
import { isServed, servedLinkOf, type ServedLink, type ServedPayload } from '@/lib/model-lab/board-elements'

/*
 * The one place the New thesis composer may draw "Being built" (ENG-890 U5). A slot names what
 * serves it (a board element's registered link, or a link of its own for a cell) and draws its
 * content when that link is in the served payload; only when it is absent does it stand in place
 * as Being built, at the size the placeholder names. tests/model-lab-board-slot.test.mjs fails when
 * a served link is drawn as Being built; tests/model-lab-board-elements.test.ts fails when
 * anything else in the composer draws it.
 */

const ServedContext = createContext<ServedPayload | null>(null)

/** The composer's served payload (`lib/model-lab/composer-served.ts`), for every slot below it. */
export function ServedProvider({ value, children }: { value: ServedPayload; children: ReactNode }) {
  return <ServedContext.Provider value={value}>{children}</ServedContext.Provider>
}

/** How the slot stands while its link is not served, at the element's final size. */
export type SlotPlaceholder =
  | Readonly<{ kind: 'chart' | 'block' | 'inline'; label: string; text: string; height?: number }>
  | Readonly<{ kind: 'cell'; subject: string; width?: number; height?: number; className?: string }>
  | Readonly<{ kind: 'head'; text: string }>

type BoardSlotProps = {
  /** The board element it is (`board-elements.ts`): its registered link decides, and the placeholder carries its id. */
  element?: string
  /** A part's own link (a cell, a column head), when it is not a registered element. */
  link?: ServedLink
  /** The served payload; the composer's (`ServedProvider`) when left out. */
  payload?: ServedPayload
  placeholder: SlotPlaceholder
  /** The served content, drawn only once the link is served. */
  children: () => ReactNode
}

export default function BoardSlot({ element, link, payload, placeholder, children }: BoardSlotProps) {
  const shared = useContext(ServedContext)
  const served = payload ?? shared
  const resolved = link ?? (element ? servedLinkOf(element) : null)
  if (!resolved) throw new Error(`BoardSlot: no served link for ${element ?? 'this slot'}`)
  if (!served) throw new Error('BoardSlot: no served payload')
  if (isServed(resolved, served)) return <>{children()}</>
  switch (placeholder.kind) {
    case 'cell':
      return <BeingBuiltCell subject={placeholder.subject} width={placeholder.width} height={placeholder.height} className={placeholder.className} element={element} />
    case 'head':
      return <BeingBuiltHead element={element}>{placeholder.text}</BeingBuiltHead>
    default:
      return (
        <BeingBuilt size={placeholder.kind} height={placeholder.height} label={placeholder.label} element={element}>
          {placeholder.text}
        </BeingBuilt>
      )
  }
}
